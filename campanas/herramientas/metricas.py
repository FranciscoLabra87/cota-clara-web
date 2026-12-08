"""Exporta el ancho de cada glifo de las tipografias de la marca.

    python campanas/herramientas/metricas.py

Deja campanas/.fuentes/metricas.json, que usa el motor para medir el texto
antes de dibujarlo: resvg rasteriza, pero no mide. Sin esto no hay quiebre de
linea ni ajuste de cuerpo.
"""

import json
import os

from fontTools.ttLib import TTFont

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FUENTES = os.path.join(RAIZ, "campanas", ".fuentes")

FAMILIAS = {
    "Montserrat Medium": "montserrat-500.ttf",
    "Montserrat SemiBold": "montserrat-600.ttf",
    "Montserrat Bold": "montserrat-700.ttf",
    "Source Sans 3": "source-sans-3-400.ttf",
    "Source Sans 3 Italic": "source-sans-3-400-italic.ttf",
    "Source Sans 3 SemiBold": "source-sans-3-600.ttf",
}


def medir() -> None:
    salida = {}
    for familia, archivo in FAMILIAS.items():
        fuente = TTFont(os.path.join(FUENTES, archivo))
        upm = fuente["head"].unitsPerEm
        hhea = fuente["hhea"]
        cmap = fuente.getBestCmap()
        anchos = fuente["hmtx"].metrics
        glifos = {}
        for punto, nombre in cmap.items():
            if nombre in anchos:
                glifos[str(punto)] = anchos[nombre][0]
        salida[familia] = {
            "upm": upm,
            "ascenso": hhea.ascent,
            "descenso": hhea.descent,
            "porDefecto": anchos.get(".notdef", (upm // 2, 0))[0],
            "glifos": glifos,
        }
        print(f"{familia:24} {len(glifos)} glifos, upm {upm}")
    ruta = os.path.join(FUENTES, "metricas.json")
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(salida, f, separators=(",", ":"))
    print("escrito:", ruta, f"({os.path.getsize(ruta) // 1024} KB)")


if __name__ == "__main__":
    medir()
