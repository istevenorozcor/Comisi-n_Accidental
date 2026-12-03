# -*- coding: utf-8 -*-
"""Genera data.js, data.json y temas.csv a partir de PND.docx.

Uso:  python build_data.py ruta/al/PND.docx
El texto original se toma del documento; la clasificación, de codificacion.py.
"""
import csv
import html
import json
import re
import sys
import unicodedata
from pathlib import Path

import docx

sys.path.insert(0, str(Path(__file__).resolve().parent))
import codificacion as cod  # noqa: E402

ROOT = Path(__file__).resolve().parent
SECCIONES = {"GENERALES": "general", "COMPETITIVIDAD": "competitividad",
             "INNOVACIÓN": "innovacion", "EMPRENDIMIENTO": "emprendimiento"}


def norm(s):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", s)).strip()


def runs_of(p):
    """Fragmentos [texto, negrita, cursiva] de una línea."""
    return [[r.text, bool(r.bold), bool(r.italic)] for r in p.runs if r.text]


def to_html(runs):
    merged = []
    for t, b, i in runs:
        if merged and (merged[-1][1:] == [b, i] or not t.strip()):
            merged[-1][0] += t
        else:
            merged.append([t, b, i])
    out = []
    for t, b, i in merged:
        s = html.escape(t, quote=False)
        if i:
            s = f"<em>{s}</em>"
        if b:
            s = f"<strong>{s}</strong>"
        out.append(s)
    return re.sub(r"\s+", " ", "".join(out)).strip()


def read_lines(path):
    """Devuelve [(sección, texto, runs, subtítulo_previo)]."""
    out, sec, sub = [], None, None
    for p in docx.Document(path).paragraphs:
        t = norm(p.text)
        if not t:
            continue
        key = t.rstrip(":").upper()
        if key in SECCIONES:
            sec, sub = SECCIONES[key], None
            continue
        if re.match(r"^\d+\.\d+\.\d+ Estrategia", t):
            sub = t
            continue
        out.append((sec, t, runs_of(p), sub))
        sub = None
    return out


def split_blocks(lines):
    """Asigna cada línea a un registro siguiendo SECUENCIA y las anclas."""
    regs = {r["id"]: r for r in cod.REGISTROS}
    starts, pos = [], 0
    for sec, rid in cod.SECUENCIA:
        ancla = norm(regs[rid]["ancla"])
        for i in range(pos, len(lines)):
            if lines[i][0] == sec and lines[i][1].startswith(ancla):
                starts.append((i, sec, rid))
                pos = i + 1
                break
        else:
            raise SystemExit(f"No se encontró el ancla de {rid} en la sección {sec}: {ancla!r}")
    if starts[0][0] != 0:
        raise SystemExit("Hay texto antes de la primera ancla.")
    blocks = []
    for k, (i, sec, rid) in enumerate(starts):
        end = starts[k + 1][0] if k + 1 < len(starts) else len(lines)
        chunk = lines[i:end]
        if any(c[0] != sec for c in chunk):
            raise SystemExit(f"El bloque {rid} cruza de sección: revise las anclas.")
        # Reconstruye párrafos lógicos: una línea corta terminada en punto cierra párrafo.
        paras, cur = [], []
        for _, text, runs, _sub in chunk:
            cur.append(runs + [[" ", False, False]])
            if text.endswith(".") and len(text) < 86:
                paras.append(cur)
                cur = []
        if cur:
            paras.append(cur)
        blocks.append(dict(
            id=rid, seccion=sec, subtitulo=chunk[0][3],
            html=[to_html([r for line in para for r in line]) for para in paras],
            texto=norm(" ".join(c[1] for c in chunk)),
        ))
    return blocks


def main(path):
    lines = read_lines(path)
    blocks = split_blocks(lines)
    registros, avisos = [], []
    for base in cod.REGISTROS:
        mine = [b for b in blocks if b["id"] == base["id"]]
        if not mine:
            raise SystemExit(f"Registro sin texto: {base['id']}")
        r = {k: v for k, v in base.items() if k != "ancla"}
        r["dimensiones"] = list(dict.fromkeys(b["seccion"] for b in mine))
        r["parrafos"] = mine[0]["html"]
        r["texto"] = mine[0]["texto"]
        r["apariciones"] = [b["seccion"] for b in mine]
        for b in mine[1:]:
            if b["texto"] != mine[0]["texto"]:
                avisos.append(f"{r['id']}: las apariciones repetidas no son idénticas.")
        # Validación: cada entidad codificada debe estar nombrada en el párrafo.
        for rol in ("lidera", "coordina", "apoya"):
            for e in r[rol]:
                if not any(re.search(rx, r["texto"], re.I) for rx in cod.ENTIDADES[e][3]):
                    avisos.append(f"{r['id']}: la entidad '{e}' no aparece en el texto.")
        for t in r["temas"]:
            assert t in cod.TEMAS, (r["id"], t)
        assert r["sector"] in cod.SECTORES, (r["id"], r["sector"])
        registros.append(r)

    entidades = {k: dict(sigla=v[0], nombre=v[1], tipo=v[2], patrones=v[3]) for k, v in cod.ENTIDADES.items()}
    data = dict(
        meta=cod.META, dimensiones=cod.DIMENSIONES, sectores=cod.SECTORES, temas=cod.TEMAS,
        entidades=entidades, registros=registros,
        documento=[dict(id=b["id"], seccion=b["seccion"], subtitulo=b["subtitulo"], html=b["html"]) for b in blocks],
    )
    out = ROOT
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    (out / "data.js").write_text("window.PND_DATA=" + js + ";\n", encoding="utf-8")
    (out / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")

    sig = lambda ids: "; ".join(cod.ENTIDADES[i][0] for i in ids)
    with open(out / "temas.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["id", "dimensiones", "titulo", "sector", "tipo", "lidera", "coordina", "apoya",
                    "tematicas", "instrumentos", "metas_cifras", "poblacion", "territorio", "nota", "texto_original"])
        for r in registros:
            w.writerow([r["id"], "; ".join(cod.DIMENSIONES[d]["nombre"] for d in r["dimensiones"]), r["titulo"],
                        cod.SECTORES[r["sector"]], r["tipo"], sig(r["lidera"]), sig(r["coordina"]), sig(r["apoya"]),
                        "; ".join(cod.TEMAS[t] for t in r["temas"]), "; ".join(r["instrumentos"]), "; ".join(r["metas"]),
                        "; ".join(r["poblacion"]), "; ".join(r["territorio"]), r["nota"], r["texto"]])

    cubierto = sum(len(b["texto"]) for b in blocks)
    total = len(norm(" ".join(l[1] for l in lines)))
    print(f"Líneas: {len(lines)} | bloques: {len(blocks)} | registros únicos: {len(registros)}")
    print(f"Cobertura de texto: {cubierto + len(blocks) - 1}/{total} caracteres")
    for d in cod.DIMENSIONES:
        print(f"  {d}: {sum(d in r['dimensiones'] for r in registros)} registros únicos")
    print("Repetidos:", {r["id"]: r["apariciones"] for r in registros if len(r["apariciones"]) > 1})
    print("Avisos:", avisos or "ninguno")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
