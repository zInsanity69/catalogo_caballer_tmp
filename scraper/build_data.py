#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Fusiona los datos scrapeados (imagenes + nombres + categorias) con la
informacion del catalogo Caballer 2026 (precios, ofertas, descripciones de
los lotes) y limpia nombres. Genera el data/products.json final que consumen
el catalogo y el panel de admin.
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

scraped = json.load(open(os.path.join(DATA, "products.scraped.json"), encoding="utf-8"))

# --- 1. Limpieza de nombres con caracter de reemplazo (U+FFFD) de origen ---
# Los nombres llegan corruptos desde la propia web; � marca donde habia
# un caracter acentuado. Reemplazos dirigidos y, por defecto, "ñ" (lo mas comun).
R = "�"
FIX = {
    "Cheroki n" + R: "Cheroki nº",
    "Ca" + R + "onazos": "Cañonazos",
    "Pe" + R + "atro": "Peñatro",
    "algod" + R + "n": "algodón",
    "Jarr" + R + "n": "Jarrón",
    "madera " + R + " surtida": "madera surtida",
    "Tutti disfrutti": "Tutti Disfrutti",
}
def fix_name(n):
    for bad, good in FIX.items():
        n = n.replace(bad, good)
    n = n.replace(R, "ñ")   # fallback para cualquier U+FFFD restante
    return n

# --- 2. Datos de los LOTES/PACKS (del catalogo Caballer 2026 + diseño 2026) ---
# slug del producto scrapeado -> enriquecimiento
LOTES = {
    "pyropack-xxl": dict(
        precio=44.99, antes=58.20, badge="TOP", edad="+18",
        cat="F2-F3", piezas="21 referencias", ahorro="22%", ideal="Fiestón completo",
        desc="El más grande. Lote premium con más de 20 artículos: Furia, Bombetas, "
             "Cobras, Silbato Cracker, Coletas, Destellos, Ninjas, Bucaneros, Payasitos, "
             "Piratas, Gusanos, Fuchidors, Magic Box, Traca Saltarines, Granada Trueno, "
             "Candelas, Ranas, Pyropops, Ruletas y mecha de algodón."),
    "maxi-mix-color": dict(
        precio=25.99, antes=34.00, badge="TOP", edad="+18",
        cat="F2-F3", piezas="15 referencias", ahorro="24%", ideal="El más molón",
        desc="¡El más molón! Gran Carnaval, La Font del Pi, Magic Box, Abeja Borracha, "
             "Fuente Fénix, Fichas, Bomberitos, Gusanos, Ranas, Destellos, Camelia pequeña, "
             "Fuchidors, Saltarines, Payasitos y mecha de algodón."),
    "maxi-mix-trueno": dict(
        precio=19.99, antes=22.73, badge="OFERTA", edad="+18",
        cat="F2-F3", piezas="11 referencias", ahorro="12%", ideal="El más cañero",
        desc="¡El más cañero! Cobras, Supermasclet, Corsarios, Ninjas, Bucaneros, Piratas, "
             "Canicas Espaciales, Cracker Bomba, Traca Mandarín, Granada Trueno y mecha de algodón."),
    "remix-color-trueno": dict(
        precio=25.99, antes=31.45, badge="OFERTA", edad="+18",
        cat="F2-F3", piezas="18 referencias", ahorro="17%", ideal="Color + trueno",
        desc="Lo mejor de los dos mundos: color y trueno. Bombetas Grandes y Pequeñas, "
             "Minifuente Cracker, Mini Fuente Luminosa, Cíclope, Moco de dragón, Jarrón chino, "
             "Fichas, Canicas Espaciales, Piratas, Abeja Borracha, Crackeritos, Cobras, "
             "Paracaídas Multicolor, Bucaneros, Payasitos, Magic Box, Traca Saltarines y mecha de algodón."),
    "tutti-disfrutti": dict(
        precio=9.99, antes=13.25, badge="OFERTA", edad="+16",
        cat="F2", piezas="7 referencias", ahorro="25%", ideal="Para empezar",
        desc="Corsarios, Piratas, Bucaneros, Mini Petardo, Traca Mandarín, Ninjas y mecha de algodón."),
    "big-bang": dict(
        precio=14.95, antes=18.50, badge="NUEVO", edad="+16",
        cat="F2", piezas="8 referencias", ahorro="19%", ideal="Mezcla explosiva",
        desc="Payasitos, Piratas, Jarrón chino, Cracker Bomba, Canicas Espaciales, Turbo Spinner, "
             "Traca Saltarines y mecha de algodón."),
    "atlantic-pack": dict(
        precio=13.95, antes=17.20, badge=None, edad="+16",
        cat="F2", piezas="Surtido", ahorro="19%", ideal="Variado",
        desc="Pack variado con surtido de efectos y colores. Ideal para disfrutar en familia."),
    "hot-box": dict(
        precio=16.95, antes=None, badge="NUEVO", edad="+16",
        cat="F2", piezas="Surtido", ahorro=None, ideal="Novedad 2026",
        desc="Novedad 2026. Caja sorpresa con una selección picante de los mejores artículos."),
    "tropical": dict(
        precio=5.50, antes=None, badge=None, edad="+12",
        cat="F1-F2", piezas="Surtido", ahorro=None, ideal="Suave y colorido",
        desc="Surtido tropical de efectos suaves y coloridos. Perfecto para los más jóvenes."),
    "mediterrania-pack": dict(
        precio=None, antes=None, badge=None, edad="+16",
        cat="F2", piezas="Surtido", ahorro=None, ideal="Mediterráneo",
        desc="Selección mediterránea de petardos y efectos."),
}

# --- 3. Categorias sin asignar: mejor esfuerzo ---
def guess_cat(nombre, actual):
    if actual:
        return actual
    n = nombre.lower()
    if n.startswith("fuente"):
        return "Fuentes"
    if "lote" in n or "pack" in n:
        return "Surtidos"
    if "mecha" in n:
        return "Otros Articulos"
    if re.search(r"\d+d\.?\s*\d+mm", n):
        return "Baterias"
    return "Otros Articulos"

# --- 4. Badge automatico para Ofertas y Promos ---
def auto_badge(p):
    if p["categoria"] == "Ofertas y Promos" or "oferta" in p["nombre"].lower():
        return "OFERTA"
    return None

productos = []
for p in scraped["productos"]:
    nombre = fix_name(p["nombre"])
    categoria = guess_cat(nombre, p["categoria"])
    base = {
        "id": p["id"],
        "slug": p["slug"],
        "nombre": nombre,
        "categoria": categoria,
        "imagen": p["imagen"],
        "img_origen": p["img_origen"],
        "placeholder": p["placeholder"],
        "url_origen": p["url_origen"],
        "descripcion": "",
        "precio": None,
        "precio_antes": None,
        "badge": None,
        "edad": None,
        "destacado": False,
        "ficha": {"categoria_ce": "", "piezas": "", "ahorro": "", "ideal": ""},
    }
    lote = LOTES.get(p["slug"])
    if lote:
        base["precio"] = lote["precio"]
        base["precio_antes"] = lote["antes"]
        base["badge"] = lote["badge"]
        base["edad"] = lote["edad"]
        base["descripcion"] = lote["desc"]
        base["destacado"] = True
        base["categoria"] = "Packs y Lotes"
        base["ficha"] = {
            "categoria_ce": lote["cat"], "piezas": lote["piezas"],
            "ahorro": lote["ahorro"] or "", "ideal": lote["ideal"],
        }
    else:
        base["badge"] = auto_badge(p)
    productos.append(base)

# Orden: primero packs/lotes destacados, luego por categoria y nombre
productos.sort(key=lambda x: (not x["destacado"], x["categoria"], x["nombre"]))

# Lista de categorias para los filtros (con "Packs y Lotes" primero)
cats_set = []
for x in productos:
    if x["categoria"] and x["categoria"] not in cats_set:
        cats_set.append(x["categoria"])
orden_pref = ["Packs y Lotes", "Petardos", "Bombetas", "Truenos Nacionales",
              "Truenos Importacion", "Tracas Chinas", "Tracas Valencianas",
              "Articulos Cracker", "Bengalas", "Fuentes", "Baterias",
              "Baterias Systemblock", "Baterias De Misiles", "Candelas Romanas",
              "Cohetes Importacion", "Cohetes Nacionales", "Articulos Voladores",
              "Articulos Terrestres", "Humo", "Surtidos", "Cañonazos Confetti",
              "Pistolas Y Fulminantes", "Otros Articulos", "Ofertas y Promos"]
categorias = [c for c in orden_pref if c in cats_set] + [c for c in cats_set if c not in orden_pref]

result = {
    "config": {
        "titulo_1": "TODO EL",
        "titulo_2": "ARSENAL",
        "anio": "2026",
        "marca": "La Petardería",
        "aviso": "Recogida obligatoria en tienda. Por normativa, los productos pirotécnicos "
                 "no se envían a domicilio. Preséntate con DNI y el número de pedido.",
        "tiendas": ["Alicante – Avda. Novelda", "Cartagena", "Valencia - Ruzafa"],
    },
    "categorias": categorias,
    "productos": productos,
}

with open(os.path.join(DATA, "products.json"), "w", encoding="utf-8") as f:
    json.dump(result, f, ensure_ascii=False, indent=2)

con_img = sum(1 for p in productos if p["imagen"])
con_precio = sum(1 for p in productos if p["precio"] is not None)
print(f"productos: {len(productos)} | con imagen: {con_img} | con precio: {con_precio}")
print(f"categorias: {len(categorias)}")
print(f"-> data/products.json")
