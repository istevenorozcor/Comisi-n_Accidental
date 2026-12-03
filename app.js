/* PND 2026–2030 · visualización interactiva (JavaScript sin dependencias). */
(function () {
  "use strict";
  const D = window.PND_DATA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const plano = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

  const DIMS = ["competitividad", "innovacion", "emprendimiento"];
  const ROLES = { lidera: "Lidera", coordina: "Coordina / articula", apoya: "Apoya / participa" };
  const SIN = "_sin";
  const REG = Object.fromEntries(D.registros.map(r => [r.id, r]));
  const TEMAS = D.registros.filter(r => !r.dimensiones.includes("general"));
  const GENERAL = D.registros.filter(r => r.dimensiones.includes("general"));
  const sigla = e => e === SIN ? "Sin líder explícito" : D.entidades[e].sigla;
  const nomDim = d => D.dimensiones[d].nombre;
  const entidadesDe = (r, rol) => rol ? r[rol] : [...new Set([...r.lidera, ...r.coordina, ...r.apoya])];

  TEMAS.forEach(r => {
    r._busca = plano([r.id, r.titulo, r.resumen, r.texto, r.instrumentos.join(" "), r.poblacion.join(" "), r.territorio.join(" "),
      D.sectores[r.sector], r.temas.map(t => D.temas[t]).join(" "),
      entidadesDe(r).map(e => D.entidades[e].sigla + " " + D.entidades[e].nombre).join(" ")].join(" "));
  });

  const VACIO = { dim: "", q: "", resp: "", rol: "", sector: "", tema: "", tipo: "" };
  const S = Object.assign({}, VACIO, { vista: "mapa", todosRoles: false, ejeMatriz: "temas", t: "" });
  const abiertos = new Set();

  /* ---------- filtros ---------- */
  function cumple(r) {
    if (S.dim && !r.dimensiones.includes(S.dim)) return false;
    if (S.sector && r.sector !== S.sector) return false;
    if (S.tema && !r.temas.includes(S.tema)) return false;
    if (S.tipo && r.tipo !== S.tipo) return false;
    if (S.resp === SIN) { if (r.lidera.length) return false; }
    else if (S.resp) { if (!entidadesDe(r, S.rol).includes(S.resp)) return false; }
    else if (S.rol && !r[S.rol].length) return false;
    if (S.q && !plano(S.q).split(/\s+/).every(p => r._busca.includes(p))) return false;
    return true;
  }
  const seleccion = () => TEMAS.filter(cumple);
  const dimsVisibles = r => S.dim ? [S.dim] : r.dimensiones;

  function opciones(sel, pares, todos) {
    sel.innerHTML = `<option value="">${todos}</option>` + pares.map(([v, n]) => `<option value="${v}">${esc(n)}</option>`).join("");
  }
  function iniciarFiltros() {
    const usadas = new Set(TEMAS.flatMap(r => entidadesDe(r)));
    const ents = [...usadas].map(e => [e, `${D.entidades[e].sigla}`]).sort((a, b) => a[1].localeCompare(b[1], "es"));
    opciones($("#f-resp"), ents.concat([[SIN, "Sin líder explícito"]]), "Todos");
    opciones($("#f-sector"), Object.entries(D.sectores), "Todos");
    opciones($("#f-tema"), Object.entries(D.temas), "Todas");
    opciones($("#f-tipo"), [...new Set(TEMAS.map(r => r.tipo))].map(t => [t, t]), "Todos");
    ["resp", "rol", "sector", "tema", "tipo"].forEach(k => $("#f-" + k).addEventListener("change", e => fijar({ [k]: e.target.value })));
    $("#f-q").addEventListener("input", e => fijar({ q: e.target.value }));
    $("#limpiar").addEventListener("click", () => fijar(VACIO));
    $("#exportar").addEventListener("click", exportar);
  }

  function fijar(cambios) {
    Object.assign(S, cambios);
    escribirHash();
    pintar();
  }

  function escribirHash() {
    const p = new URLSearchParams();
    ["vista", "dim", "q", "resp", "rol", "sector", "tema", "tipo", "t"].forEach(k => { if (S[k] && !(k === "vista" && S[k] === "mapa")) p.set(k, S[k]); });
    const h = p.toString();
    history.replaceState(null, "", h ? "#" + h : location.pathname + location.search);
  }
  function leerHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    Object.assign(S, VACIO, { vista: "mapa", t: "" });
    p.forEach((v, k) => { if (k in S) S[k] = v; });
    const ok = {
      vista: ["mapa", "responsables", "matriz", "temas", "texto"].includes(S.vista),
      dim: !S.dim || DIMS.includes(S.dim), resp: !S.resp || S.resp === SIN || S.resp in D.entidades,
      rol: !S.rol || S.rol in ROLES, sector: !S.sector || S.sector in D.sectores, tema: !S.tema || S.tema in D.temas,
      t: !S.t || S.t === "general" || S.t in REG
    };
    Object.entries(ok).forEach(([k, v]) => { if (!v) S[k] = k === "vista" ? "mapa" : ""; });
  }

  /* ---------- cabecera, dimensiones, estado ---------- */
  function contar(lista, fn) {
    const m = new Map();
    lista.forEach(r => fn(r).forEach(k => m.set(k, (m.get(k) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }
  function pintarDimensiones() {
    const cont = $("#dimensiones");
    cont.classList.toggle("hay-activa", !!S.dim);
    cont.innerHTML = DIMS.map(d => {
      const l = TEMAS.filter(r => r.dimensiones.includes(d));
      const lid = contar(l, r => r.lidera).slice(0, 3).map(([e, n]) => `${sigla(e)} (${n})`).join(" · ");
      const tem = contar(l, r => r.temas).slice(0, 2).map(([t]) => D.temas[t]).join(" · ");
      return `<button type="button" class="dim ${d}" data-dim="${d}" aria-pressed="${S.dim === d}">
        <span class="dim-cab"><span class="dim-nom">${nomDim(d)}</span><span><span class="dim-num">${l.length}</span> temas</span></span>
        <small><b>Más liderazgos</b> ${esc(lid)}</small><small><b>Más frecuente</b> ${esc(tem)}</small></button>`;
    }).join("");
  }
  function pintarEstado(lista) {
    $("#conteo").textContent = `${lista.length} de ${TEMAS.length} temas`;
    const ch = [];
    if (S.dim) ch.push(["dim", nomDim(S.dim)]);
    if (S.resp) ch.push(["resp", sigla(S.resp)]);
    if (S.rol) ch.push(["rol", ROLES[S.rol]]);
    if (S.sector) ch.push(["sector", D.sectores[S.sector]]);
    if (S.tema) ch.push(["tema", D.temas[S.tema]]);
    if (S.tipo) ch.push(["tipo", S.tipo]);
    if (S.q) ch.push(["q", `«${S.q}»`]);
    $("#chips").innerHTML = ch.map(([k, n]) => `<button type="button" class="chip" data-quitar="${k}" aria-label="Quitar filtro ${esc(n)}">${esc(n)} ✕</button>`).join("");
    ["resp", "rol", "sector", "tema", "tipo", "q"].forEach(k => { const el = $("#f-" + k); if (el.value !== S[k]) el.value = S[k]; });
    $("#exportar").disabled = !lista.length;
    $$(".vistas button").forEach(b => b.setAttribute("aria-selected", b.dataset.vista === S.vista));
  }

  const puntos = r => `<span class="puntos">${r.dimensiones.map(d => `<i class="punto ${d}" title="${nomDim(d)}"></i>`).join("")}</span>`;
  const fila = r => `<button type="button" class="fila" data-abrir="${r.id}"><span class="num">${r.id}</span><span>${puntos(r)}${esc(r.titulo)}</span></button>`;
  const vacio = () => `<div class="vacio"><p>Ningún tema cumple con los filtros.</p><button type="button" class="btn" data-limpiar>Limpiar filtros</button></div>`;
  const leyendaDims = () => `<span class="leyenda">${DIMS.map(d => `<span><i style="background:${D.dimensiones[d].color}"></i>${nomDim(d)}</span>`).join("")}</span>`;

  /* ---------- vista: mapa ---------- */
  const COLS = [
    { campo: "dim", titulo: "Dimensión", x: 8, w: 148, val: r => dimsVisibles(r), nom: nomDim, orden: DIMS },
    { campo: "sector", titulo: "Sector o contexto", x: 216, w: 272, val: r => [r.sector], nom: k => D.sectores[k] },
    { campo: "resp", titulo: "Responsable", x: 570, w: 218, val: r => {
      if (S.todosRoles) { const e = entidadesDe(r, S.rol); return e.length ? e : [SIN]; }
      return r.lidera.length ? r.lidera : [SIN];
    }, nom: sigla },
    { campo: "tema", titulo: "Temática relacionada", x: 876, w: 296, val: r => r.temas, nom: k => D.temas[k] }
  ];

  function vistaMapa(v, lista) {
    v.innerHTML = `<p class="ayuda">Pase el cursor sobre un elemento para seguir sus conexiones. Haga clic para filtrar y abra abajo el párrafo original. El grosor de cada línea indica el número de temas compartidos.</p>
      <div class="barra">${leyendaDims()}
        <span class="seg"><button type="button" data-roles="0" aria-pressed="${!S.todosRoles}">Solo quien lidera</button><button type="button" data-roles="1" aria-pressed="${S.todosRoles}">Todos los responsables</button></span></div>
      ${lista.length ? `<div class="lienzo"></div><div class="lista">${lista.map(fila).join("")}</div>` : vacio()}`;
    if (!lista.length) return;

    const cols = COLS.map(c => {
      const m = new Map();
      lista.forEach(r => c.val(r).forEach(k => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(r.id); }));
      return { c, nodos: [...m.entries()].map(([k, ids]) => ({ k, ids })) };
    });
    const FILA = 29, ALTO = 24, TOP = 40;
    const H = TOP + Math.max(8, ...cols.map(c => c.nodos.length)) * FILA + 10;
    cols.forEach((col, i) => {
      if (col.c.orden) col.nodos.sort((a, b) => col.c.orden.indexOf(a.k) - col.c.orden.indexOf(b.k));
      else if (i === 1) col.nodos.sort((a, b) => b.ids.size - a.ids.size);
      else {
        const prev = cols[i - 1].nodos;
        col.nodos.forEach(n => {
          let s = 0, w = 0;
          prev.forEach(p => { const c = [...n.ids].filter(id => p.ids.has(id)).length; s += c * p.y; w += c; });
          n.b = w ? s / w : 0;
        });
        col.nodos.sort((a, b) => a.b - b.b);
      }
      const paso = (H - TOP - 10) / col.nodos.length;
      col.nodos.forEach((n, j) => { n.y = TOP + paso * j + paso / 2; });
    });

    let enlaces = "";
    for (let i = 0; i < cols.length - 1; i++) {
      const A = cols[i], B = cols[i + 1];
      A.nodos.forEach(a => B.nodos.forEach(b => {
        DIMS.forEach((d, di) => {
          if (S.dim && d !== S.dim) return;
          if (i === 0 && a.k !== d) return;
          const ids = [...a.ids].filter(id => b.ids.has(id) && REG[id].dimensiones.includes(d));
          if (!ids.length) return;
          const x1 = A.c.x + A.c.w, x2 = B.c.x, mx = (x1 + x2) / 2, off = i === 0 ? 0 : (di - 1) * 2.2;
          enlaces += `<path class="enlace" data-ids="${ids.join(" ")}" stroke="${d === "innovacion" ? "#E0AC00" : D.dimensiones[d].color}" stroke-width="${Math.min(1 + ids.length * 1.15, 18)}" d="M${x1} ${a.y + off}C${mx} ${a.y + off},${mx} ${b.y + off},${x2} ${b.y + off}"/>`;
        });
      }));
    }
    let nodos = "";
    cols.forEach(col => {
      const max = Math.floor((col.c.w - 40) / 5.8);
      nodos += `<text class="col-tit" x="${col.c.x}" y="20">${col.c.titulo}</text>`;
      col.nodos.forEach(n => {
        const nom = col.c.nom(n.k);
        const corto = nom.length > max ? nom.slice(0, max - 1) + "…" : nom;
        const activo = S[col.c.campo] === n.k;
        const barra = col.c.campo === "dim" ? `<rect x="${col.c.x}" y="${n.y - ALTO / 2}" width="6" height="${ALTO}" rx="3" style="fill:${D.dimensiones[n.k].color};stroke:none"/>` : "";
        nodos += `<g class="nodo${activo ? " activo" : ""}" tabindex="0" role="button" data-campo="${col.c.campo}" data-valor="${n.k}" data-ids="${[...n.ids].join(" ")}" data-nom="${esc(col.c.campo === "resp" && n.k !== SIN ? D.entidades[n.k].nombre : nom)}" aria-label="${esc(nom)}: ${n.ids.size} temas">
          <rect x="${col.c.x}" y="${n.y - ALTO / 2}" width="${col.c.w}" height="${ALTO}" rx="7"/>${barra}
          <text x="${col.c.x + 12}" y="${n.y + 4}">${esc(corto)}</text>
          <text class="n" x="${col.c.x + col.c.w - 10}" y="${n.y + 4}" text-anchor="end">${n.ids.size}</text></g>`;
      });
    });
    const lienzo = $(".lienzo", v);
    lienzo.innerHTML = `<svg viewBox="0 0 1180 ${H}" aria-label="Mapa de conexiones entre dimensión, sector, responsable y temática">${enlaces}${nodos}</svg>`;

    const svg = $("svg", lienzo);
    const resaltar = g => {
      const ids = new Set(g.dataset.ids.split(" "));
      svg.classList.add("resalta");
      $$(".enlace", svg).forEach(p => p.classList.toggle("on", p.dataset.ids.split(" ").some(i => ids.has(i))));
      $$(".nodo", svg).forEach(n => {
        const mismaCol = n.dataset.campo === g.dataset.campo;
        n.classList.toggle("on", n === g || (!mismaCol && n.dataset.ids.split(" ").some(i => ids.has(i))));
      });
      $$(".lista .fila", v).forEach(f => { f.style.opacity = ids.has(f.dataset.abrir) ? 1 : .3; });
    };
    const soltar = () => { svg.classList.remove("resalta"); $$(".lista .fila", v).forEach(f => { f.style.opacity = ""; }); globo(); };
    $$(".nodo", svg).forEach(g => {
      const alternar = () => {
        const { campo, valor } = g.dataset;
        const cambios = { [campo]: S[campo] === valor ? "" : valor };
        if (campo === "resp") cambios.rol = cambios.resp && cambios.resp !== SIN && !S.todosRoles ? "lidera" : "";
        globo(); fijar(cambios);
      };
      g.addEventListener("mouseenter", () => resaltar(g));
      g.addEventListener("mousemove", e => globo(`${g.dataset.nom} · ${g.dataset.ids.split(" ").length} temas`, e));
      g.addEventListener("mouseleave", soltar);
      g.addEventListener("focus", () => resaltar(g));
      g.addEventListener("blur", soltar);
      g.addEventListener("click", alternar);
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); alternar(); } });
    });
  }

  function globo(texto, e) {
    const g = $("#globo");
    if (!texto) { g.hidden = true; return; }
    g.textContent = texto; g.hidden = false;
    g.style.left = Math.min(e.clientX + 14, innerWidth - g.offsetWidth - 8) + "px";
    g.style.top = (e.clientY + 16) + "px";
  }

  /* ---------- vista: responsables ---------- */
  function vistaResponsables(v, lista) {
    if (!lista.length) { v.innerHTML = vacio(); return; }
    const m = new Map();
    lista.forEach(r => Object.keys(ROLES).forEach(rol => r[rol].forEach(e => {
      if (!m.has(e)) m.set(e, { lidera: [], coordina: [], apoya: [] });
      m.get(e)[rol].push(r);
    })));
    const tot = x => x.lidera.length + x.coordina.length + x.apoya.length;
    const filas = [...m.entries()].filter(([e]) => !S.resp || S.resp === SIN || e === S.resp)
      .sort((a, b) => b[1].lidera.length - a[1].lidera.length || tot(b[1]) - tot(a[1]));
    const max = Math.max(1, ...filas.map(([, x]) => tot(x)));
    const sinLider = lista.filter(r => !r.lidera.length);
    v.innerHTML = `<p class="ayuda">Ordenado por número de temas que cada entidad lidera. Abra una fila para ver sus temas, sectores y temáticas.</p>
      <div class="barra"><span class="leyenda">${Object.entries(ROLES).map(([k, n]) => `<span><i class="r-${k}"></i>${n}</span>`).join("")}</span></div>
      ${filas.map(([e, x]) => {
        const todos = [...x.lidera, ...x.coordina, ...x.apoya];
        const abierto = abiertos.has(e) || S.resp === e;
        return `<details class="resp" data-ent="${e}"${abierto ? " open" : ""}><summary>
          <span class="resp-nom"><b>${esc(sigla(e))}</b><small>${esc(D.entidades[e].nombre)}</small></span>
          <span class="pila" style="width:${tot(x) / max * 100}%">${Object.keys(ROLES).map(k => x[k].length ? `<span class="r-${k}" style="flex:${x[k].length}" title="${ROLES[k]}: ${x[k].length}"></span>` : "").join("")}</span>
          <span class="resp-tot">${tot(x)}</span></summary>
          <div class="resp-det">
            <div class="etqs">${contar(todos, r => [r.sector]).map(([s, n]) => `<button type="button" class="etq" data-filtro="sector" data-valor="${s}">${esc(D.sectores[s])} · ${n}</button>`).join("")}</div>
            <div class="etqs" style="margin-top:6px">${contar(todos, r => r.temas).slice(0, 6).map(([t, n]) => `<button type="button" class="etq" data-filtro="tema" data-valor="${t}">${esc(D.temas[t])} · ${n}</button>`).join("")}</div>
            ${Object.entries(ROLES).map(([k, n]) => x[k].length ? `<h4>${n} (${x[k].length})</h4><div class="lista">${x[k].map(fila).join("")}</div>` : "").join("")}
          </div></details>`;
      }).join("")}
      ${sinLider.length && (!S.resp || S.resp === SIN) ? `<h3 class="grupo">Temas sin líder explícito en el texto (${sinLider.length})</h3><div class="lista">${sinLider.map(fila).join("")}</div>` : ""}`;
    $$("details.resp", v).forEach(d => d.addEventListener("toggle", () => d.open ? abiertos.add(d.dataset.ent) : abiertos.delete(d.dataset.ent)));
  }

  /* ---------- vista: matriz ---------- */
  function vistaMatriz(v, lista) {
    if (!lista.length) { v.innerHTML = vacio(); return; }
    const eje = S.ejeMatriz;
    const campo = eje === "temas" ? "tema" : "sector";
    const cat = eje === "temas" ? D.temas : D.sectores;
    const valores = r => eje === "temas" ? r.temas : [r.sector];
    const cols = Object.keys(cat).filter(k => lista.some(r => valores(r).includes(k)));
    const ents = new Map();
    lista.forEach(r => { const es = entidadesDe(r, S.rol); (es.length ? es : [SIN]).forEach(e => { if (!ents.has(e)) ents.set(e, []); ents.get(e).push(r); }); });
    const filas = [...ents.entries()].filter(([e]) => !S.resp || e === S.resp).sort((a, b) => b[1].length - a[1].length);
    const max = Math.max(1, ...filas.flatMap(([, l]) => cols.map(c => l.filter(r => valores(r).includes(c)).length)));
    v.innerHTML = `<p class="ayuda">Número de temas en los que participa cada responsable${S.rol ? ` (rol: ${ROLES[S.rol].toLowerCase()})` : " (cualquier rol)"}. Haga clic en una celda para ver los temas.</p>
      <div class="barra"><span class="seg"><button type="button" data-eje="temas" aria-pressed="${eje === "temas"}">Por temática</button><button type="button" data-eje="sectores" aria-pressed="${eje === "sectores"}">Por sector</button></span></div>
      <div class="tabla"><table><thead><tr><th scope="col">Responsable</th>${cols.map(c => `<th scope="col"><span>${esc(cat[c])}</span></th>`).join("")}</tr></thead>
      <tbody>${filas.map(([e, l]) => `<tr><th scope="row">${esc(sigla(e))}</th>${cols.map(c => {
        const n = l.filter(r => valores(r).includes(c)).length;
        if (!n) return "<td></td>";
        const a = .14 + .86 * n / max;
        return `<td><button type="button" data-celda="${e}" data-campo="${campo}" data-valor="${c}" style="background:rgba(45,46,90,${a.toFixed(2)});color:${a > .45 ? "#fff" : "#1F2033"}" aria-label="${esc(sigla(e))}, ${esc(cat[c])}: ${n}">${n}</button></td>`;
      }).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  /* ---------- vista: temas ---------- */
  function quien(r) {
    if (r.lidera.length) return `<b>Lidera:</b> ${r.lidera.map(sigla).join(", ")}` + (r.coordina.length ? ` · <b>Coordina:</b> ${r.coordina.map(sigla).join(", ")}` : "");
    if (r.coordina.length) return `<b>Coordina:</b> ${r.coordina.map(sigla).join(", ")}`;
    return "<i>Sin líder explícito en el texto</i>";
  }
  const tarjeta = (r, d) => `<button type="button" class="tarjeta" data-abrir="${r.id}">
    <span class="franja">${r.dimensiones.map(x => `<i class="${x}"></i>`).join("")}</span>
    <span class="tarjeta-in">
      <span class="meta"><span class="num">${r.id}</span><span>${esc(D.sectores[r.sector])} · ${r.tipo}</span>${r.apariciones.length > 1 ? `<span class="rep">×${r.apariciones.length} en el texto</span>` : ""}</span>
      <h3>${esc(r.titulo)}</h3><p>${esc(r.resumen)}</p>
      <span class="quien">${quien(r)}</span>
      <span class="etqs">${r.temas.map(t => `<span class="etq">${esc(D.temas[t])}</span>`).join("")}</span>
      <span class="ver">Ver párrafo original →</span></span></button>`;
  function vistaTemas(v, lista) {
    if (!lista.length) { v.innerHTML = vacio(); return; }
    v.innerHTML = (S.dim ? [S.dim] : DIMS).map(d => {
      const l = lista.filter(r => r.dimensiones.includes(d));
      return l.length ? `<h2 class="grupo"><i class="punto ${d}"></i>${nomDim(d)} <small>(${l.length})</small></h2><div class="tarjetas">${l.map(r => tarjeta(r, d)).join("")}</div>` : "";
    }).join("");
  }

  /* ---------- vista: texto original ---------- */
  function vistaTexto(v, lista) {
    const ids = new Set(lista.map(r => r.id));
    let sec = "";
    const html = D.documento.map((b, i) => {
      const r = REG[b.id];
      let h = "";
      if (b.seccion !== sec) { sec = b.seccion; h += `<h2 class="t-${sec}" id="sec-${sec}">${sec === "general" ? "Generales" : nomDim(sec)}</h2>`; }
      if (b.subtitulo) h += `<h3>${esc(b.subtitulo)}</h3>`;
      const fuera = sec !== "general" && (!ids.has(b.id) || (S.dim && sec !== S.dim));
      const primero = D.documento.findIndex(x => x.id === b.id) === i;
      return h + `<article class="bloque${fuera ? " fuera" : ""}" id="doc-${b.id}${primero ? "" : "-" + i}">
        <button type="button" class="num" data-abrir="${sec === "general" ? "general" : b.id}" aria-label="Abrir ficha ${b.id}">${b.id}</button>
        <div><h4>${esc(r.titulo)} ${r.apariciones.length > 1 ? `<span class="rep">párrafo repetido ×${r.apariciones.length}</span>` : ""}</h4>${b.html.map(p => `<p>${p}</p>`).join("")}</div></article>`;
    }).join("");
    v.innerHTML = `<p class="ayuda">Texto en el orden del documento fuente. Los párrafos que no cumplen los filtros aparecen atenuados. Use el número para abrir la ficha.</p>
      <div class="indice">${["general", ...DIMS].map(d => `<button type="button" class="btn" data-ir="sec-${d}">${d === "general" ? "Generales" : nomDim(d)}</button>`).join("")}</div><div class="doc">${html}</div>`;
    $$(".bloque", v).forEach(a => {
      const b = $("[data-abrir]", a).getAttribute("aria-label").split(" ").pop();
      $("div", a).querySelectorAll("p").forEach(p => marcar(p, REG[b], false));
    });
  }

  /* ---------- resaltado dentro del párrafo ---------- */
  function envolver(el, ini, fin, clase, titulo) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const tramos = []; let pos = 0, n;
    while ((n = w.nextNode())) {
      const a = Math.max(ini - pos, 0), b = Math.min(fin - pos, n.length);
      if (a < b) tramos.push([n, a, b]);
      pos += n.length;
    }
    tramos.forEach(([nodo, a, b]) => {
      if (nodo.parentElement.closest("mark")) return;
      const r = document.createRange(); r.setStart(nodo, a); r.setEnd(nodo, b);
      const m = document.createElement("mark"); m.className = clase; if (titulo) m.title = titulo;
      r.surroundContents(m);
    });
  }
  function marcar(el, r, entidades) {
    const texto = el.textContent;
    const rangos = [];
    if (entidades) Object.keys(ROLES).forEach(rol => r[rol].forEach(e => D.entidades[e].patrones.forEach(px => {
      const re = new RegExp(px, "gi"); let m;
      while ((m = re.exec(texto))) rangos.push([m.index, m.index + m[0].length, rol, `${sigla(e)}: ${ROLES[rol].toLowerCase()}`]);
    })));
    if (S.q.trim().length > 2) {
      const base = Array.from(texto, c => plano(c) || c).join("");
      plano(S.q).split(/\s+/).filter(p => p.length > 2).forEach(p => {
        for (let i = base.indexOf(p); i >= 0; i = base.indexOf(p, i + p.length)) rangos.push([i, i + p.length, "busca", ""]);
      });
    }
    rangos.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let tope = 0;
    rangos.forEach(([a, b, c, t]) => { if (a >= tope) { envolver(el, a, b, c, t); tope = b; } });
  }

  /* ---------- panel lateral ---------- */
  let regreso = null;
  function relacionados(r) {
    const mias = new Set(entidadesDe(r));
    return TEMAS.filter(o => o.id !== r.id).map(o => {
      const t = o.temas.filter(x => r.temas.includes(x));
      const e = entidadesDe(o).filter(x => mias.has(x));
      return { o, t, e, p: t.length * 2 + e.length + (o.sector === r.sector ? 3 : 0) };
    }).sort((a, b) => b.p - a.p).slice(0, 4);
  }
  const lista_ = (t, a) => a.length ? `<h4>${t}</h4><ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "";

  function abrir(id) {
    if (!S.t) regreso = document.activeElement;
    S.t = id; escribirHash(); pintarPanel(); $("#panel .cerrar").focus();
  }
  function cerrar() {
    S.t = ""; escribirHash(); pintarPanel();
    if (regreso && document.contains(regreso)) regreso.focus({ preventScroll: true });
  }
  function vecinos() {
    let l = seleccion();
    if (!l.some(r => r.id === S.t)) l = TEMAS;
    const i = l.findIndex(r => r.id === S.t);
    return { l, i };
  }
  function pintarPanel() {
    const p = $("#panel"), velo = $("#velo");
    p.hidden = velo.hidden = !S.t;
    document.body.style.overflow = S.t ? "hidden" : "";
    if (!S.t) return;
    const esGeneral = S.t === "general" || REG[S.t].dimensiones.includes("general");
    if (esGeneral) {
      p.innerHTML = `<div class="panel-cab"><button type="button" class="btn cerrar">Cerrar ✕</button></div><div class="panel-cuerpo">
        <div class="meta">Mención agregada · aplica a las tres dimensiones</div><h2 id="panel-titulo">Enfoque general</h2><div class="tricolor"></div>
        <div class="etqs">${[...new Set(GENERAL.flatMap(r => r.temas))].map(t => `<span class="etq">${esc(D.temas[t])}</span>`).join("")}</div>
        <h4>Párrafos originales</h4><div class="original">${GENERAL.flatMap(r => r.parrafos).map(x => `<p>${x}</p>`).join("")}</div></div>`;
      return;
    }
    const r = REG[S.t], { l, i } = vecinos();
    const donde = contar(r.apariciones.map(a => ({ a })), x => [x.a]).map(([d, n]) => `${nomDim(d)}${n > 1 ? ` (${n} veces)` : ""}`).join(" y ");
    p.innerHTML = `<div class="panel-cab">
        <button type="button" class="btn" data-paso="-1" ${i <= 0 ? "disabled" : ""}>← Anterior</button>
        <button type="button" class="btn" data-paso="1" ${i >= l.length - 1 ? "disabled" : ""}>Siguiente →</button>
        <span class="meta">${i + 1} de ${l.length}</span>
        <button type="button" class="btn cerrar">Cerrar ✕</button></div>
      <div class="panel-cuerpo">
        <div class="meta"><span class="num">${r.id}</span>${puntos(r)}<span>${r.dimensiones.map(nomDim).join(" + ")} · ${r.tipo}</span></div>
        <h2 id="panel-titulo">${esc(r.titulo)}</h2><div>${esc(r.resumen)}</div><div class="tricolor"></div>
        <h4>Sector o contexto</h4><div class="etqs"><button type="button" class="etq" data-filtro="sector" data-valor="${r.sector}">${esc(D.sectores[r.sector])}</button></div>
        <h4>Responsables</h4>
        ${entidadesDe(r).length ? `<dl class="roles">${Object.entries(ROLES).filter(([k]) => r[k].length).map(([k, n]) => `<dt><i class="r-${k}"></i>${n}</dt><dd>${r[k].map(e => `<button type="button" class="etq" data-filtro="resp" data-valor="${e}" title="${esc(D.entidades[e].nombre)}">${esc(sigla(e))}</button>`).join("")}</dd>`).join("")}</dl>` : "<div>El párrafo no asigna entidades responsables.</div>"}
        ${r.nota ? `<div class="nota">${esc(r.nota)}</div>` : ""}
        <h4>Temáticas relacionadas</h4><div class="etqs">${r.temas.map(t => `<button type="button" class="etq" data-filtro="tema" data-valor="${t}">${esc(D.temas[t])}</button>`).join("")}</div>
        ${lista_("Instrumentos y programas", r.instrumentos)}${lista_("Metas y cifras", r.metas)}${lista_("Población objetivo", r.poblacion)}${lista_("Territorio", r.territorio)}
        <h4>Párrafo original</h4>
        <div class="original marcas" id="original">${r.parrafos.map(x => `<p>${x}</p>`).join("")}</div>
        <div class="panel-acc">
          <label><input type="checkbox" id="ver-marcas" checked> Resaltar responsables</label>
          <button type="button" class="btn" id="copiar">Copiar párrafo</button>
          <button type="button" class="btn" data-contexto="${r.id}">Ver en el texto completo</button></div>
        <div class="meta" style="margin-top:8px">Ubicación en el documento: ${donde}.</div>
        <h4>Temas relacionados</h4><div class="lista">${relacionados(r).map(x => `<button type="button" class="fila" data-abrir="${x.o.id}"><span class="num">${x.o.id}</span><span>${puntos(x.o)}${esc(x.o.titulo)}<br><small style="color:var(--gris)">Comparte: ${esc([x.o.sector === r.sector ? "sector" : "", ...x.t.slice(0, 3).map(t => D.temas[t]), ...x.e.slice(0, 3).map(sigla)].filter(Boolean).join(" · "))}</small></span></button>`).join("")}</div>
      </div>`;
    $$("#original p").forEach(x => marcar(x, r, true));
    $("#ver-marcas").addEventListener("change", e => $("#original").classList.toggle("marcas", e.target.checked));
    $("#copiar").addEventListener("click", e => {
      const txt = $$("#original p").map(x => x.textContent).join("\n\n");
      const b = e.currentTarget;
      const fin = ok => { b.textContent = ok ? "Copiado ✓" : "Seleccione y copie el texto"; };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => fin(true), () => fin(false)); else fin(false);
    });
  }

  function exportar() {
    const sig = a => a.map(sigla).join(", ");
    const filas = [["id", "dimensiones", "titulo", "sector", "lidera", "coordina", "apoya", "tematicas", "texto_original"]]
      .concat(seleccion().map(r => [r.id, r.dimensiones.map(nomDim).join(", "), r.titulo, D.sectores[r.sector], sig(r.lidera), sig(r.coordina), sig(r.apoya), r.temas.map(t => D.temas[t]).join(", "), r.texto]));
    const csv = "﻿" + filas.map(f => f.map(c => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "pnd_temas_seleccion.csv"; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ---------- pintado y eventos ---------- */
  const VISTAS = { mapa: vistaMapa, responsables: vistaResponsables, matriz: vistaMatriz, temas: vistaTemas, texto: vistaTexto };
  function pintar() {
    const lista = seleccion();
    pintarDimensiones(); pintarEstado(lista); globo();
    VISTAS[S.vista]($("#vista"), lista);
  }
  function irA(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ block: "start" });
    return el;
  }

  document.addEventListener("click", e => {
    if (e.target.id === "velo") return cerrar();
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (b.classList.contains("cerrar")) cerrar();
    else if (d.abrir) abrir(d.abrir);
    else if (d.dim) fijar({ dim: S.dim === d.dim ? "" : d.dim });
    else if (d.vista) fijar({ vista: d.vista });
    else if (d.quitar) fijar(d.quitar === "resp" ? { resp: "", rol: "" } : { [d.quitar]: "" });
    else if (b.hasAttribute("data-limpiar")) fijar(VACIO);
    else if (d.roles) { S.todosRoles = d.roles === "1"; if (S.resp) S.rol = S.todosRoles ? "" : "lidera"; fijar({}); }
    else if (d.eje) { S.ejeMatriz = d.eje; pintar(); }
    else if (d.ir) irA(d.ir);
    else if (d.paso) { const { l, i } = vecinos(); const r = l[i + Number(d.paso)]; if (r) { S.t = r.id; escribirHash(); pintarPanel(); const n = $(`#panel [data-paso="${d.paso}"]`); (n.disabled ? $("#panel .cerrar") : n).focus(); } }
    else if (d.filtro) { S.t = ""; pintarPanel(); fijar(d.filtro === "resp" ? { resp: d.valor, rol: "" } : { [d.filtro]: d.valor }); $(".filtros").scrollIntoView({ block: "center" }); }
    else if (d.celda) { fijar({ resp: d.celda, [d.campo]: d.valor, vista: "temas" }); $(".vistas").scrollIntoView({ block: "center" }); }
    else if (d.contexto) {
      const id = d.contexto; S.t = ""; pintarPanel(); fijar(Object.assign({}, VACIO, { vista: "texto" }));
      const el = irA("doc-" + id); if (el) el.classList.add("marcado");
    }
  });
  document.addEventListener("keydown", e => {
    if (!S.t) return;
    if (e.key === "Escape") cerrar();
    else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.target.matches("input,select")) {
      const b = $(`#panel [data-paso="${e.key === "ArrowLeft" ? -1 : 1}"]`); if (b && !b.disabled) b.click();
    } else if (e.key === "Tab") {
      const f = $$("#panel button:not([disabled]), #panel input");
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener("hashchange", () => { leerHash(); pintar(); pintarPanel(); });

  const M = D.meta;
  $("#titulo").textContent = M.titulo;
  $("#lema").textContent = M.lema;
  $("#subtitulo").textContent = M.subtitulo;
  $("#direccion").textContent = M.direccion;
  $("#fecha").textContent = M.fecha;
  iniciarFiltros(); leerHash(); pintar(); pintarPanel();
})();
