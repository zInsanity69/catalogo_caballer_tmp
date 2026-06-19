#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Cruza los precios/descripciones transcritos del PDF Caballer 2026
(scraper/precios/*.json) con data/products.json, emparejando por nombre."""
import json, os, re, glob, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    s = s.replace("ñ", "n")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()

def key_noqty(s):
    """clave sin cantidades/unidades para emparejar de forma laxa."""
    n = norm(s)
    n = re.sub(r"\b\d+\s*(u|uds|unidades|d|b|m|mm|cm|seg|metros)\b", " ", n)
    n = re.sub(r"\bn\s*o?\s*\d+\b", " ", n)   # nº3, n3
    n = re.sub(r"\b\d+\b", " ", n)
    n = re.sub(r"\s+", " ", n).strip()
    return n

# cargar precios del PDF
precios = {}
for f in sorted(glob.glob(os.path.join(ROOT, "scraper", "precios", "pag*.json"))):
    precios.update(json.load(open(f, encoding="utf-8")))

# indices de emparejamiento
exact = { norm(k): v for k, v in precios.items() }
loose = {}
for k, v in precios.items():
    loose.setdefault(key_noqty(k), v)

# alias: nombre en la web -> clave en el PDF (casi-aciertos)
ALIAS = {
    "coletas cracker 6u.": "Coletas 6u.",
    "gusanos 10u.": "Gusanitos 10u.",
    "mariquitas 2u.": "Mariquita 2u.",
    "jarron chino 2u.": "Jarrón Chino 2u.",
    "mini fuente cracker 10u.": "Mini F. Cracker 10u.",
    "mini fuente luminosa 4u.": "Mini F. Luminosa 4u.",
    "turbo spinner": "Turbo Spinner 4u.",
    "mecha algodon": "Mecha Algodón 25cm.",
    "caja madera + stickers": "Caja Madera + Stickers",
}
alias_norm = { norm(k): precios.get(v) for k, v in ALIAS.items() if precios.get(v) }

d = json.load(open(os.path.join(DATA, "products.json"), encoding="utf-8"))
matched, skipped_lote, nomatch = 0, 0, []

for p in d["productos"]:
    if p.get("destacado"):          # lotes ya tienen datos curados
        skipped_lote += 1
        continue
    nn = norm(p["nombre"])
    info = exact.get(nn) or alias_norm.get(nn) or loose.get(key_noqty(p["nombre"]))
    if not info:
        nomatch.append(p["nombre"])
        continue
    if info.get("precio") is not None:
        p["precio"] = info["precio"]
    if info.get("precio_antes") is not None:
        p["precio_antes"] = info["precio_antes"]
    if info.get("desc"):
        p["descripcion"] = info["desc"]
    if info.get("edad"):
        p["edad"] = info["edad"]
    if info.get("badge"):
        p["badge"] = info["badge"]
    elif p.get("precio_antes") is not None and not p.get("badge"):
        p["badge"] = "OFERTA"
    if info.get("oferta"):
        p["oferta"] = info["oferta"]      # promo multi-compra (ej. 3x5€)
    matched += 1

json.dump(d, open(os.path.join(DATA, "products.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=2)

con_precio = sum(1 for p in d["productos"] if p.get("precio") is not None)
con_desc = sum(1 for p in d["productos"] if p.get("descripcion"))
print(f"entradas PDF: {len(precios)}")
print(f"emparejados: {matched} | lotes saltados: {skipped_lote} | sin match: {len(nomatch)}")
print(f"TOTAL con precio: {con_precio}/{len(d['productos'])}")
print(f"TOTAL con descripción: {con_desc}/{len(d['productos'])}")
print("\n-- productos sin precio tras el cruce (primeros 60) --")
for n in nomatch[:60]:
    print("   ", n)
