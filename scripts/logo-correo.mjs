// Genera el PNG del símbolo de Cota Clara para la cabecera de los correos.
//
// Los clientes de correo no soportan SVG, así que el logo viaja como PNG
// servido por URL (public/images/correo). No hay rasterizador en las
// dependencias y tampoco hace falta: el símbolo son tres formas con fórmula
// (un anillo abierto, la cruz de cota y el cuadrado), las mismas de
// src/components/Logo.tsx, así que se dibujan muestreando cada píxel.
//
// Uso: node scripts/logo-correo.mjs
// El archivo que deja se commitea; no se regenera en cada build.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = join(RAIZ, 'public', 'images', 'correo', 'logo-cota-clara.png');

// El viewBox del SVG: 116 × 120 unidades.
const ANCHO_SVG = 116;
const ALTO_SVG = 120;
// 2 píxeles por unidad; en el correo se muestra a 40 px de alto, o sea 6×.
const ESCALA = 2;
// Muestras por lado dentro de cada píxel, para los bordes curvos.
const MUESTRAS = 4;

// El logo va sobre la banda azul de la cabecera: tinta blanca, cuadrado terracota.
const TINTA = [255, 255, 255];
const MARCA = [198, 90, 50]; // #C65A32

// Anillo de la "C": centro (56, 60), radio exterior 47 e interior 29, abierto
// a la derecha entre y = 39 e y = 81 (de ahí sus terminales horizontales).
const dentroDeLaC = (x, y) => {
  const dx = x - 56;
  const dy = y - 60;
  const r = Math.hypot(dx, dy);
  if (r < 29 || r > 47) return false;
  return !(dx > 0 && y > 39 && y < 81);
};

// La cruz de cota: vertical en x = 56 y horizontal en y = 60, trazo de 2.8.
const MEDIO_TRAZO = 1.4;
const dentroDeLaCruz = (x, y) =>
  (Math.abs(x - 56) <= MEDIO_TRAZO && y >= 1 && y <= 119) || (Math.abs(y - 60) <= MEDIO_TRAZO && x >= 1 && x <= 97);

// El cuadrado terracota al final del brazo derecho.
const dentroDelCuadrado = (x, y) => x >= 98 && x <= 112 && y >= 47 && y <= 61;

/** Cobertura de una forma en el píxel, entre 0 y 1, por muestreo regular. */
function cobertura(forma, px, py) {
  let dentro = 0;
  for (let i = 0; i < MUESTRAS; i += 1) {
    for (let j = 0; j < MUESTRAS; j += 1) {
      const x = (px + (i + 0.5) / MUESTRAS) / ESCALA;
      const y = (py + (j + 0.5) / MUESTRAS) / ESCALA;
      if (forma(x, y)) dentro += 1;
    }
  }
  return dentro / (MUESTRAS * MUESTRAS);
}

const ancho = ANCHO_SVG * ESCALA;
const alto = ALTO_SVG * ESCALA;

// Un byte de filtro (0 = sin filtro) más RGBA por píxel, como pide el PNG.
const crudo = Buffer.alloc(alto * (1 + ancho * 4));

for (let py = 0; py < alto; py += 1) {
  const base = py * (1 + ancho * 4);
  crudo[base] = 0;
  for (let px = 0; px < ancho; px += 1) {
    const tinta = Math.max(cobertura(dentroDeLaC, px, py), cobertura(dentroDeLaCruz, px, py));
    const marca = cobertura(dentroDelCuadrado, px, py);

    // El cuadrado va encima de la tinta: se compone sobre ella.
    const alfa = marca + tinta * (1 - marca);
    const canal = (indice) => (alfa === 0 ? 0 : Math.round((MARCA[indice] * marca + TINTA[indice] * tinta * (1 - marca)) / alfa));

    const i = base + 1 + px * 4;
    crudo[i] = canal(0);
    crudo[i + 1] = canal(1);
    crudo[i + 2] = canal(2);
    crudo[i + 3] = Math.round(alfa * 255);
  }
}

// ─── Encabezado PNG ───

const tablaCrc = (() => {
  const tabla = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c;
  }
  return tabla;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = tablaCrc[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloque(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(ancho, 0);
ihdr.writeUInt32BE(alto, 4);
ihdr[8] = 8; // bits por canal
ihdr[9] = 6; // RGBA
// 10, 11 y 12 quedan en 0: deflate, sin filtro adaptativo, sin entrelazado.

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  bloque('IHDR', ihdr),
  bloque('IDAT', deflateSync(crudo, { level: 9 })),
  bloque('IEND', Buffer.alloc(0)),
]);

mkdirSync(dirname(SALIDA), { recursive: true });
writeFileSync(SALIDA, png);
console.log(`Listo: ${SALIDA} · ${ancho}×${alto} px · ${(png.length / 1024).toFixed(1)} KB`);
