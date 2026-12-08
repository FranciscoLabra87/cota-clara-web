/**
 * Medir texto antes de dibujarlo.
 *
 * resvg rasteriza pero no mide, así que el quiebre de línea y el ajuste de
 * cuerpo se hacen acá, con los anchos de glifo que exporta
 * herramientas/metricas.py. No considera kerning: el error es de menos de un
 * 1 % y en estos cuerpos no se ve.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { esc } from './marca.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const METRICAS = JSON.parse(readFileSync(join(AQUI, '..', '.fuentes', 'metricas.json'), 'utf8'));

/** Ancho en px de un texto, con su espaciado entre letras. */
export function medir(texto, familia, cuerpo, espaciado = 0) {
  const m = METRICAS[familia];
  if (!m) throw new Error(`Falta la métrica de "${familia}". Corre herramientas/metricas.py.`);
  let unidades = 0;
  let letras = 0;
  for (const caracter of texto) {
    const punto = caracter.codePointAt(0);
    unidades += m.glifos[punto] ?? m.porDefecto;
    letras += 1;
  }
  return (unidades / m.upm) * cuerpo + Math.max(0, letras - 1) * espaciado;
}

/** Alto de una línea, cómodo para títulos y para texto corrido. */
export function interlinea(cuerpo, holgura = 1.22) {
  return cuerpo * holgura;
}

/** Parte el texto en líneas que caben en `anchoMax`. Respeta los saltos escritos. */
export function quebrar(texto, familia, cuerpo, anchoMax, espaciado = 0) {
  const lineas = [];
  for (const parrafo of String(texto).split('\n')) {
    let actual = '';
    for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (actual && medir(prueba, familia, cuerpo, espaciado) > anchoMax) {
        lineas.push(actual);
        actual = palabra;
      } else {
        actual = prueba;
      }
    }
    lineas.push(actual);
  }
  return lineas;
}

/**
 * Busca el cuerpo más grande con el que el texto entra en `anchoMax` sin pasar
 * de `lineasMax`. Es lo que deja que el mismo titular sirva en los tres
 * formatos sin tocarlo a mano.
 */
export function ajustar({
  texto,
  familia,
  cuerpoMax,
  cuerpoMin = 16,
  anchoMax,
  lineasMax = 3,
  espaciado = 0,
  paso = 1,
}) {
  for (let cuerpo = cuerpoMax; cuerpo >= cuerpoMin; cuerpo -= paso) {
    const esp = typeof espaciado === 'function' ? espaciado(cuerpo) : espaciado;
    const lineas = quebrar(texto, familia, cuerpo, anchoMax, esp);
    if (lineas.length <= lineasMax) return { cuerpo, lineas, espaciado: esp };
  }
  const esp = typeof espaciado === 'function' ? espaciado(cuerpoMin) : espaciado;
  return { cuerpo: cuerpoMin, lineas: quebrar(texto, familia, cuerpoMin, anchoMax, esp), espaciado: esp };
}

/**
 * Dibuja un bloque de líneas. Devuelve el SVG y el alto que ocupó, para que
 * la pieza siga apilando debajo sin coordenadas a mano.
 */
export function bloque({
  lineas,
  x,
  y,
  familia,
  cuerpo,
  relleno,
  espaciado = 0,
  holgura = 1.22,
  anclaje = 'start',
  opacidad,
}) {
  const alto = interlinea(cuerpo, holgura);
  const partes = lineas.map((linea, i) => {
    const atributos = [
      `x="${red(x)}"`,
      `y="${red(y + cuerpo + i * alto)}"`,
      `font-family="${familia}"`,
      `font-size="${red(cuerpo)}"`,
      `fill="${relleno}"`,
    ];
    if (espaciado) atributos.push(`letter-spacing="${red(espaciado, 3)}"`);
    if (anclaje !== 'start') atributos.push(`text-anchor="${anclaje}"`);
    if (opacidad !== undefined) atributos.push(`opacity="${opacidad}"`);
    return `<text ${atributos.join(' ')}>${esc(linea)}</text>`;
  });
  return { svg: partes.join('\n'), alto: cuerpo + (lineas.length - 1) * alto };
}

/** Atajo: ajustar y dibujar de una vez. */
export function parrafo(opciones) {
  const { cuerpo, lineas, espaciado } = ajustar(opciones);
  return bloque({ ...opciones, cuerpo, lineas, espaciado });
}

function red(n, decimales = 2) {
  return Number.parseFloat(Number(n).toFixed(decimales));
}
