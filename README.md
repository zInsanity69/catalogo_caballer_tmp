# La Petardería · Catálogo 2026 — "Todo el Arsenal"

Catálogo web de productos pirotécnicos con el estilo del diseño 2026 (magenta/negro/crema)
y un **panel de administración** sin base de datos. Listo para desplegar en **Vercel**.

## ¿Qué incluye?

- **Catálogo** (`index.html`): 306 productos con su **imagen real** (sacada de la ficha de
  cada producto en lapetarderia.es, no el thumbnail recortado de la categoría), filtros por
  categoría y edad, buscador, ficha de producto y carrito.
- **Panel admin** (`admin.html`): editar nombre, categoría, descripción, precio, oferta
  (precio tachado), etiqueta (TOP/OFERTA/NUEVO), edad, imagen y ficha técnica de cada
  producto; crear y borrar productos; editar textos de portada y tiendas.
- **9 packs/lotes** (Pyropack XXL, Maxi Mix Color/Trueno, Remix, Hot Box, Big Bang,
  Atlantic, Tutti Disfrutti, Tropical) ya con precios, ofertas y descripciones del
  catálogo Caballer 2026.

## Estructura

```
index.html          Catálogo
producto.html       Ficha de producto (página, ?id=)
panel-cb26.html     Panel de gestión (oculto, con login)
css/                styles.css (catálogo) · admin.css (admin)
js/                 store.js (datos) · app.js (catálogo) · admin.js (admin)
data/products.json  ← FUENTE DE DATOS del catálogo (lo edita el admin)
data/images.json    Lista de imágenes disponibles (para la galería del admin)
images/             297 imágenes de producto (optimizadas, máx 900px)
images_full/        Copia de las imágenes a resolución original (NO se despliega)
assets/             Logos
scraper/            scrape.py (descarga) · build_data.py (genera products.json)
```

## Panel de gestión (oculto + con login)

- Ruta: **`panel-cb26.html`** (no enlazada en ninguna parte del catálogo, `noindex`).
- Contraseña por defecto: **`petarderia2026`** — se cambia en `panel-cb26.html`,
  línea `window.PANEL_PASSWORD = "..."`.
- ⚠️ Es un login **del lado del cliente** (obfuscación), suficiente para que nadie entre
  escribiendo `/admin`, pero no es seguridad real. Para protección de verdad usa la
  *Password Protection* de Vercel (ajustes del proyecto) o un backend.

## Cómo funciona el panel (sin base de datos)

1. Entra en `panel-cb26.html`, pon la contraseña y edita lo que quieras. Los cambios se
   guardan **en tu navegador** (localStorage) y se previsualizan al instante en el catálogo.
2. Cuando termines, pulsa **Exportar / Publicar**: se descarga un `products.json`.
3. Reemplaza `data/products.json` por el descargado y vuelve a desplegar (o sube el cambio
   a tu repositorio de Vercel). Eso publica los cambios para todo el mundo.

> Para **añadir una imagen nueva**: copia el archivo a la carpeta `images/`, vuelve a
> generar el manifiesto (`python scraper/build_data.py` o edita `data/images.json`) y en el
> admin escribe su ruta `images/tu-archivo.jpg`.

## Desarrollo local

```bash
# servidor estático (cualquiera vale)
python -m http.server 8123
# abrir http://localhost:8123/
```

## Volver a scrapear / regenerar datos

```bash
python scraper/scrape.py        # descarga imágenes + datos -> data/products.scraped.json
python scraper/build_data.py    # fusiona con datos del PDF -> data/products.json
```

## Desplegar en Vercel

Es un sitio 100% estático. Sube la carpeta a un repo y conéctalo a Vercel, o usa la CLI:

```bash
vercel
```

`vercel.json` ya configura el cacheo de imágenes y URLs limpias. El `.vercelignore`
excluye los archivos pesados de desarrollo (PDF, `images_full/`, scraper, etc.).
