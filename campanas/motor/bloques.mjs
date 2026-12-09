/**
 * Bloques que se repiten entre piezas: cápsulas de beneficio, listas con
 * viñeta, fichas de dato y mosaicos de fotos.
 *
 * Todos devuelven `{ svg, alto }` y se apilan de arriba hacia abajo, así
 * ninguna pieza tiene coordenadas escritas a mano.
 */

import { color, esc, r } from './marca.mjs';
import { medir, interlinea, ajustar, bloque } from './texto.mjs';

/** Cápsula con borde: «Entrega inmediata», «Bono pie 10 %». */
export function capsula({ x, y, texto, cuerpo = 22, tinta = color.blanco, borde }) {
  const esp = cuerpo * 0.06;
  const ancho = medir(texto, 'Montserrat Medium', cuerpo, esp) + cuerpo * 1.9;
  const alto = cuerpo * 2.1;
  return {
    svg: `<rect x="${r(x)}" y="${r(y)}" width="${r(ancho)}" height="${r(alto)}" rx="${r(alto / 2)}" fill="none" stroke="${borde ?? tinta}" stroke-width="1.5" opacity="0.72"/>
      <text x="${r(x + ancho / 2)}" y="${r(y + alto / 2 + cuerpo * 0.34)}" text-anchor="middle" font-family="Montserrat Medium" font-size="${r(cuerpo)}" letter-spacing="${r(esp, 3)}" fill="${tinta}">${esc(texto)}</text>`,
    ancho,
    alto,
  };
}

/** Fila de cápsulas que se va a la línea siguiente cuando no cabe. */
export function capsulas({ x, y, items, anchoMax, cuerpo = 22, tinta = color.blanco, hueco = 14 }) {
  let cx = x;
  let cy = y;
  let altoFila = 0;
  const partes = [];
  for (const texto of items) {
    const c = capsula({ x: cx, y: cy, texto, cuerpo, tinta });
    if (cx > x && cx + c.ancho > x + anchoMax) {
      cy += c.alto + hueco;
      cx = x;
      c.svg = capsula({ x: cx, y: cy, texto, cuerpo, tinta }).svg;
    }
    partes.push(c.svg);
    cx += c.ancho + hueco;
    altoFila = c.alto;
  }
  return { svg: partes.join('\n'), alto: cy - y + altoFila };
}

/** Lista con viñeta cuadrada terracota. */
export function lista({ x, y, items, ancho, cuerpo = 26, tinta = color.blanco, hueco = 16 }) {
  const partes = [];
  const sangria = cuerpo * 1.5;
  let cy = y;
  for (const item of items) {
    const { lineas } = ajustar({
      texto: item,
      familia: 'Source Sans 3',
      cuerpoMax: cuerpo,
      cuerpoMin: cuerpo,
      anchoMax: ancho - sangria,
      lineasMax: 3,
    });
    const b = bloque({
      lineas,
      x: x + sangria,
      y: cy,
      familia: 'Source Sans 3',
      cuerpo,
      relleno: tinta,
      holgura: 1.28,
    });
    partes.push(
      `<rect x="${r(x)}" y="${r(cy + cuerpo * 0.38)}" width="${r(cuerpo * 0.34)}" height="${r(cuerpo * 0.34)}" fill="${color.terracota}"/>`,
      b.svg,
    );
    cy += b.alto + hueco;
  }
  return { svg: partes.join('\n'), alto: Math.max(0, cy - y - hueco) };
}

/**
 * Ficha de dato: el valor grande, el rótulo arriba y la nota al pie.
 * Es el bloque de la pieza de beneficios.
 */
export function ficha({ x, y, ancho, rotulo, valor, nota, cuerpoValor = 54, tinta = color.blanco }) {
  const cuerpoRotulo = Math.max(16, cuerpoValor * 0.33);
  const cuerpoNota = Math.max(14, cuerpoValor * 0.27);
  const espRotulo = cuerpoRotulo * 0.2;
  const partes = [
    `<text x="${r(x)}" y="${r(y + cuerpoRotulo)}" font-family="Montserrat Medium" font-size="${r(cuerpoRotulo)}" letter-spacing="${r(espRotulo, 3)}" fill="${color.terracotaClaro}">${esc(rotulo.toUpperCase())}</text>`,
  ];
  let cy = y + cuerpoRotulo + cuerpoValor * 0.26;
  const { cuerpo, lineas } = ajustar({
    texto: valor,
    familia: 'Montserrat Bold',
    cuerpoMax: cuerpoValor,
    cuerpoMin: cuerpoValor * 0.6,
    anchoMax: ancho,
    lineasMax: 1,
  });
  const b = bloque({ lineas, x, y: cy, familia: 'Montserrat Bold', cuerpo, relleno: tinta, holgura: 1.08 });
  partes.push(b.svg);
  cy += b.alto;
  if (nota) {
    const n = ajustar({
      texto: nota,
      familia: 'Source Sans 3',
      cuerpoMax: cuerpoNota,
      cuerpoMin: cuerpoNota,
      anchoMax: ancho,
      lineasMax: 2,
    });
    const bn = bloque({
      lineas: n.lineas,
      x,
      y: cy + cuerpoNota * 0.5,
      familia: 'Source Sans 3',
      cuerpo: cuerpoNota,
      relleno: tinta,
      holgura: 1.22,
      opacidad: 0.68,
    });
    partes.push(bn.svg);
    cy += cuerpoNota * 0.5 + bn.alto;
  }
  return { svg: partes.join('\n'), alto: cy - y };
}

/** Dos columnas de fichas, que es como caben cuatro beneficios sin apretarlos. */
export function rejillaFichas({ x, y, ancho, items, cuerpoValor, hueco = 40, huecoFila = 46, tinta }) {
  const columnas = 2;
  const anchoCol = (ancho - hueco * (columnas - 1)) / columnas;
  const partes = [];
  let alto = 0;
  let altoFila = 0;
  let cy = y;
  items.forEach((item, i) => {
    const col = i % columnas;
    if (col === 0 && i > 0) {
      cy += altoFila + huecoFila;
      altoFila = 0;
    }
    const f = ficha({
      x: x + col * (anchoCol + hueco),
      y: cy,
      ancho: anchoCol,
      cuerpoValor,
      tinta,
      ...item,
    });
    partes.push(f.svg);
    altoFila = Math.max(altoFila, f.alto);
    alto = cy - y + altoFila;
  });
  return { svg: partes.join('\n'), alto };
}

/** Separador fino, del ancho de la columna. */
export function regla({ x, y, ancho, tinta = color.blanco, opacidad = 0.18 }) {
  return `<rect x="${r(x)}" y="${r(y)}" width="${r(ancho)}" height="1" fill="${tinta}" opacity="${opacidad}"/>`;
}

export { interlinea };
