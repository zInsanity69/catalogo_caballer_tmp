#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Scraper de La Petardería (lapetarderia.es)
Usa la API REST de WordPress para sacar los 306 productos con su imagen real
(featured_media a resolucion completa, NO el thumbnail recortado de la categoria).
Descarga las imagenes a /images y genera data/products.scraped.json
"""
import urllib.request, json, os, re, html, time, sys

BASE = "https://lapetarderia.es/wp-json/wp/v2"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, "images")
DATA_DIR = os.path.join(ROOT, "data")
PLACEHOLDER = "Sticker_Icono"

os.makedirs(IMG_DIR, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)

def clean(s):
    if not s:
        return ""
    s = html.unescape(s)
    s = re.sub(r"<[^>]+>", "", s)
    return s.strip()

def slugify(s):
    s = s.lower()
    repl = {"á":"a","é":"e","í":"i","ó":"o","ú":"u","ñ":"n","ü":"u","ç":"c"}
    for a, b in repl.items():
        s = s.replace(a, b)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "producto"

def fetch_categories():
    cats = get(f"{BASE}/categoria?per_page=100")
    out = {}
    for c in cats:
        slug = c.get("slug", "")          # e.g. "133-fuentes"
        m = re.match(r"(\d+)-(.+)", slug)
        familia = m.group(1) if m else ""
        out[c["id"]] = {
            "term_id": c["id"],
            "familia": familia,
            "slug": slug,
            "nombre": clean(c.get("name", "")),
            "count": c.get("count", 0),
        }
    return out

def fetch_all_products():
    prods = []
    page = 1
    while True:
        url = f"{BASE}/producto?per_page=100&page={page}&_embed"
        try:
            d = get(url)
        except urllib.error.HTTPError as e:
            if e.code == 400:   # past last page
                break
            raise
        if not d:
            break
        prods.extend(d)
        if len(d) < 100:
            break
        page += 1
        time.sleep(0.3)
    return prods

def product_category_map(categories):
    """Para cada termino, lista de ids de producto (el campo categoria viene
    vacio en el listado general, hay que filtrar por taxonomia)."""
    mapping = {}
    for term_id, info in categories.items():
        ids = []
        page = 1
        while True:
            url = f"{BASE}/producto?categoria={term_id}&per_page=100&page={page}&_fields=id"
            try:
                d = get(url)
            except urllib.error.HTTPError as e:
                if e.code == 400:
                    break
                raise
            if not d:
                break
            ids.extend(p["id"] for p in d)
            if len(d) < 100:
                break
            page += 1
        for pid in ids:
            mapping[pid] = term_id   # un producto -> su categoria
        print(f"  categoria {info['nombre']}: {len(ids)} productos")
        time.sleep(0.2)
    return mapping

def download(url, dest):
    if os.path.exists(dest):
        return True
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=60) as r, open(dest, "wb") as f:
            f.write(r.read())
        return True
    except Exception as e:
        print(f"    ! error bajando {url}: {e}")
        return False

def main():
    print("== Categorias ==")
    categories = fetch_categories()
    print(f"  {len(categories)} categorias")

    print("== Mapa producto->categoria ==")
    cat_map = product_category_map(categories)

    print("== Productos ==")
    products = fetch_all_products()
    print(f"  {len(products)} productos")

    out = []
    placeholders = 0
    used_slugs = {}
    for p in products:
        pid = p["id"]
        title = clean(p.get("title", {}).get("rendered", ""))
        # imagen destacada (resolucion completa)
        img_url = None
        alt = ""
        try:
            media = p["_embedded"]["wp:featuredmedia"][0]
            img_url = media.get("source_url")
            alt = clean(media.get("alt_text", "")) or title
        except Exception:
            pass
        is_ph = (not img_url) or (PLACEHOLDER in img_url)
        if is_ph:
            placeholders += 1

        # slug unico para el fichero local
        base_slug = slugify(p.get("slug") or title or str(pid))
        slug = base_slug
        n = used_slugs.get(base_slug, 0)
        if n:
            slug = f"{base_slug}-{n}"
        used_slugs[base_slug] = n + 1

        local_img = ""
        if img_url and not is_ph:
            ext = os.path.splitext(img_url.split("?")[0])[1].lower() or ".jpg"
            if ext not in (".jpg", ".jpeg", ".png", ".webp", ".gif"):
                ext = ".jpg"
            fname = f"{slug}{ext}"
            if download(img_url, os.path.join(IMG_DIR, fname)):
                local_img = f"images/{fname}"

        term_id = cat_map.get(pid)
        cat_info = categories.get(term_id, {})
        out.append({
            "id": pid,
            "slug": slug,
            "nombre": title,
            "categoria_id": term_id,
            "categoria": cat_info.get("nombre", ""),
            "familia": cat_info.get("familia", ""),
            "url_origen": p.get("link", ""),
            "img_origen": img_url or "",
            "imagen": local_img,
            "placeholder": is_ph,
            "descripcion_web": clean(p.get("content", {}).get("rendered", "")),
        })

    out.sort(key=lambda x: (x["categoria"], x["nombre"]))
    result = {
        "categorias": sorted(
            [{"id": c["term_id"], "familia": c["familia"], "nombre": c["nombre"], "count": c["count"]}
             for c in categories.values()],
            key=lambda x: x["nombre"]),
        "productos": out,
    }
    with open(os.path.join(DATA_DIR, "products.scraped.json"), "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    print(f"\n== Resumen ==")
    print(f"  productos: {len(out)}")
    print(f"  con imagen real: {len(out)-placeholders}")
    print(f"  placeholders (sin foto): {placeholders}")
    print(f"  -> data/products.scraped.json")

if __name__ == "__main__":
    main()
