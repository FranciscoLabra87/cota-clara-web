/**
 * Las fotografías: recorte, encaje y aviso cuando hay que agrandar.
 *
 * Entran como data URI dentro del SVG, así el motor entrega un solo archivo a
 * resvg y no depende de rutas relativas al rasterizar.
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

/** Cuánto habría que agrandar la foto para llenar una caja. >1 es agrandar. */
export function agrandamiento(origen, ancho, alto) {
  return Math.max(ancho / origen.ancho, alto / origen.alto);
}

/**
 * Recorta la foto para llenar una caja y la devuelve como data URI.
 * `posicion` es la de sharp: 'centre', 'top', 'attention', etc.
 */
export async function recortar(ruta, ancho, alto, { posicion = 'attention', calidad = 90 } = {}) {
  if (!existsSync(ruta)) throw new Error(`No está la foto: ${ruta}`);
  const buffer = await sharp(ruta)
    .resize(Math.round(ancho), Math.round(alto), { fit: 'cover', position: posicion })
    .jpeg({ quality: calidad, mozjpeg: true })
    .toBuffer();
  return `data:image/jpeg;base64,${buffer.toString('base64')}`;
}

/** Una capa de imagen ya recortada, con su clip opcional. */
export function imagen({ href, x, y, ancho, alto, radio = 0, id, opacidad }) {
  const atributos = [
    `x="${red(x)}"`,
    `y="${red(y)}"`,
    `width="${red(ancho)}"`,
    `height="${red(alto)}"`,
    `href="${href}"`,
    'preserveAspectRatio="xMidYMid slice"',
  ];
  if (opacidad !== undefined) atributos.push(`opacity="${opacidad}"`);
  if (!radio) return `<image ${atributos.join(' ')}/>`;
  const clip = id ?? `c${Math.random().toString(36).slice(2, 9)}`;
  return `<defs><clipPath id="${clip}"><rect x="${red(x)}" y="${red(y)}" width="${red(ancho)}" height="${red(alto)}" rx="${red(radio)}"/></clipPath></defs>
    <g clip-path="url(#${clip})"><image ${atributos.join(' ')}/></g>`;
}

/** Velo oscuro para que el texto blanco se lea sobre cualquier foto. */
export function velo({ x, y, ancho, alto, desde = 0.0, hasta = 0.88, id, direccion = 'abajo' }) {
  const grad = id ?? `v${Math.random().toString(36).slice(2, 9)}`;
  const vertical = direccion === 'abajo' || direccion === 'arriba';
  const x2 = vertical ? 0 : 1;
  const y2 = vertical ? 1 : 0;
  const paradas =
    direccion === 'arriba' || direccion === 'izquierda'
      ? [
          [0, hasta],
          [0.55, hasta * 0.35],
          [1, desde],
        ]
      : [
          [0, desde],
          [0.45, hasta * 0.35],
          [1, hasta],
        ];
  return `<defs><linearGradient id="${grad}" x1="0" y1="0" x2="${x2}" y2="${y2}">
      ${paradas.map(([o, a]) => `<stop offset="${o}" stop-color="#071f31" stop-opacity="${red(a, 3)}"/>`).join('')}
    </linearGradient></defs>
    <rect x="${red(x)}" y="${red(y)}" width="${red(ancho)}" height="${red(alto)}" fill="url(#${grad})"/>`;
}

/** Ruta a una foto del proyecto dentro de su carpeta de fuente. */
export function rutaFoto(raizProyectos, slug, archivo) {
  return join(raizProyectos, slug, 'fuente', archivo);
}

function red(n, decimales = 2) {
  return Number.parseFloat(Number(n).toFixed(decimales));
}
