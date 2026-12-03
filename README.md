# PND 2026–2030 · La Patria Milagro — Mapa interactivo

Visualización de los párrafos sobre **competitividad, innovación y emprendimiento** (con el **enfoque general** fijo como mención agregada), clasificados por responsables, sector o contexto y temáticas, con acceso al párrafo original. Línea gráfica tomada de la plantilla DNP.

Sitio estático (HTML, CSS y JavaScript sin dependencias). No necesita servidor ni compilación.

## 1. Probar en su computador

Descargue todos los archivos en una misma carpeta (o descomprima el `.zip`) y abra `index.html` con doble clic.

## 2. Antes de publicar (importante)

Un sitio de GitHub Pages es **público en internet**. Publica el texto completo del extracto, el escudo y el logo del DNP. Confirme que tiene autorización para difundirlos desde una cuenta personal; si el texto es un borrador, no lo publique todavía.

Con GitHub Free, Pages requiere un repositorio público. En planes de pago el repositorio puede ser privado, pero el sitio publicado puede seguir siendo público.

## 3. Publicar en GitHub Pages

### Carga desde el navegador (solo archivos, sin carpetas)

1. Ingrese a <https://github.com> con su cuenta.
2. Botón **+** → **New repository**. Nombre sugerido: `pnd-patria-milagro`. Visibilidad **Public**. Marque **Add a README file** y cree el repositorio. Si ya lo tiene, úselo.
3. En el repositorio: **Add file** → **Upload files**.
4. En su computador, seleccione **todos los archivos** (Ctrl + A o Cmd + A) y arrástrelos a la página. Si descargó el `.zip`, descomprímalo primero y no suba el `.zip`.
5. Pulse **Commit changes**.
6. Vaya a **Settings** → **Pages**.
7. En **Build and deployment** → **Source**, elija **Deploy from a branch**.
8. En **Branch**, elija `main` y la carpeta `/ (root)`. Pulse **Save**.
9. Espere unos minutos y recargue: aparecerá la dirección `https://SU-USUARIO.github.io/pnd-patria-milagro/`

Conserve los nombres exactos de los archivos. Si su navegador renombra alguno al descargarlo (p. ej. `data (1).js`), corríjalo antes de subirlo.

### Si algo falla

| Síntoma | Solución |
|---|---|
| Error 404 | Verifique que `index.html` esté en la lista de archivos con ese nombre exacto, espere unos minutos y revise la pestaña **Actions**. |
| Página sin estilos o vacía | Falta `styles.css`, `app.js` o `data.js`, o cambió algún nombre. |
| No se ven los cambios | Recargue sin caché (Ctrl + F5 o Cmd + Shift + R). |

## 4. Cómo se navega

| Elemento | Función |
|---|---|
| Barra **Enfoque general** | Fija en la parte superior; abre los párrafos generales. |
| Tarjetas de dimensión | Filtran competitividad, innovación o emprendimiento. |
| Filtros | Texto, responsable, rol, sector, temática y tipo de párrafo. |
| **Mapa de conexiones** | Dimensión → sector → responsable → temática. |
| **Responsables** | Cuántos temas lidera, coordina o apoya cada entidad. |
| **Matriz** | Responsable × temática o sector. |
| **Temas** | Una ficha por párrafo. |
| **Texto original** | El documento en su orden, con los filtros resaltados. |
| Ficha lateral | Particularidades, párrafo original con responsables resaltados y temas relacionados. |

La dirección del navegador guarda la vista y los filtros; puede compartirla. Ejemplo: `…/#dim=innovacion&resp=minciencias&t=I13`.

## 5. Criterios de clasificación

- La **dimensión** es la sección del documento donde aparece el párrafo.
- Un **tema** es un párrafo (o grupo de párrafos continuos). Un párrafo repetido se cuenta una vez y se marca.
- **Lidera**: la entidad es sujeto de la acción o actúa "bajo el liderazgo de". **Coordina**: "en coordinación / articulación con", "junto con". **Apoya**: "con apoyo de", "con la participación de" o actores convocados.
- Si el texto no nombra un líder, no se asigna.
- Sector, temáticas, títulos y resúmenes son una **clasificación analítica** que conviene validar con el equipo técnico.

## 6. Observaciones sobre el documento fuente

| Hallazgo | Ficha |
|---|---|
| Párrafo de medición ACTI aparece 3 veces (1 en Competitividad, 2 en Innovación). | C07 |
| Párrafo de I+D+i en tecnologías digitales aparece 2 veces en Innovación. | I12 |
| Párrafo de programación plurianual en CTeI aparece 2 veces en Innovación. | I13 |
| Plan Nacional de Economía Circular aparece en Competitividad y en Innovación. | C22 |
| Un párrafo inicia a mitad de frase ("Nacional y formulará…"); no se identifica responsable. | C13 |
| Las marcas de nota `[2]` y `[3]` no tienen el texto de la nota en el archivo. | I19 |
| El Programa Nacional de Productividad Circular se describe en dos párrafos distintos. | C19, C23 |

## 7. Actualizar el contenido

- Clasificación, títulos, dirección y fecha: `codificacion.py`.
- Regenerar datos:

```bash
pip install -r requirements.txt
python build_data.py ruta/al/PND.docx
```

El script toma el texto del documento y avisa si una entidad codificada no está nombrada en su párrafo. Si cambia el inicio de un párrafo, actualice su ancla.

## 8. Archivos

| Archivo | Contenido | ¿Necesario para la página? |
|---|---|---|
| `index.html` | Página | Sí |
| `styles.css` | Estilos y fuente Inter incrustada | Sí |
| `app.js` | Lógica de navegación | Sí |
| `data.js` | Datos que lee la página | Sí |
| `logo-dnp.png`, `bandera.webp`, `favicon.png` | Imágenes de la plantilla e ícono | Sí |
| `data.json`, `temas.csv` | Datos para otros usos | No |
| `build_data.py`, `codificacion.py`, `requirements.txt` | Generador en Python | No |
| `LICENSE-Inter.txt` | Licencia de la fuente | Conservar junto a la fuente |
| `README.md` | Estas instrucciones | No |
