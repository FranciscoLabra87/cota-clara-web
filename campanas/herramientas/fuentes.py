"""Convierte las woff2 de la marca a TTF, para que ImageMagick, resvg y ffmpeg
puedan dibujar texto con las tipografias oficiales sin instalarlas en Windows.

    python campanas/herramientas/fuentes.py

Deja los .ttf en campanas/.fuentes/, que esta fuera de git: se rehacen solos.
"""

import os
from fontTools.ttLib import TTFont

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORIGEN = os.path.join(RAIZ, "src", "app", "fonts")
DESTINO = os.path.join(RAIZ, "campanas", ".fuentes")

# Cada peso recibe su propia familia: asi no hay que adivinar estilos al dibujar.
FAMILIAS = {
    "montserrat-500.woff2": ("Montserrat Medium", "Regular", 500),
    "montserrat-600.woff2": ("Montserrat SemiBold", "Regular", 600),
    "montserrat-700.woff2": ("Montserrat Bold", "Regular", 700),
    "source-sans-3-400.woff2": ("Source Sans 3", "Regular", 400),
    "source-sans-3-400-italic.woff2": ("Source Sans 3", "Italic", 400),
    "source-sans-3-600.woff2": ("Source Sans 3 SemiBold", "Regular", 600),
}


def convertir() -> None:
    os.makedirs(DESTINO, exist_ok=True)
    for archivo, (familia, estilo, peso) in FAMILIAS.items():
        fuente = TTFont(os.path.join(ORIGEN, archivo))
        fuente.flavor = None
        completo = familia if estilo == "Regular" else f"{familia} {estilo}"
        postscript = completo.replace(" ", "")
        nombres = fuente["name"]
        for pid, eid, lid in ((3, 1, 0x409), (1, 0, 0)):
            nombres.setName(familia, 1, pid, eid, lid)
            nombres.setName(estilo, 2, pid, eid, lid)
            nombres.setName(f"{postscript}-{peso}", 3, pid, eid, lid)
            nombres.setName(completo, 4, pid, eid, lid)
            nombres.setName(postscript, 6, pid, eid, lid)
        fuente["OS/2"].usWeightClass = peso
        salida = os.path.join(DESTINO, archivo.replace(".woff2", ".ttf"))
        fuente.save(salida)
        print(f"{os.path.basename(salida):32} {completo} ({peso})")


if __name__ == "__main__":
    convertir()
