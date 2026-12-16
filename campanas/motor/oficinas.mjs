/**
 * Reels del Especial Oficinas: uno por oficina, en 9:16 y 4:5.
 *
 *     node motor/oficinas.mjs CC-73 historia              un video
 *     node motor/oficinas.mjs CC-73 historia --cuadro 2   un PNG de prueba en el segundo 2
 *     node motor/oficinas.mjs todos [--procesos 6]        los 14, en los dos formatos
 *
 * Lee datos/oficinas.ts y las fotos de proyectos/especial-oficinas/fuente/.
 * Deja los MP4 (y una portada JPG para elegir en Instagram) en
 * salida/especial-oficinas/.
 *
 * Los cuadros no se guardan: resvg los rasteriza y van directo a ffmpeg por
 * stdin, en RGBA.
 *
 * Las fotos son de celular y de tamaños muy distintos, así que ninguna se
 * agranda: la foto va nítida en un recuadro, a su tamaño o menos, y detrás va
 * la misma foto desenfocada y oscurecida llenando el lienzo.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { availableParallelism } from 'node:os';

import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';

import { oficinas, especial } from '../datos/oficinas.ts';
import { color, esc, logotipo, r } from './marca.mjs';
import { medir, ajustar, bloque } from './texto.mjs';
import { capsulas } from './bloques.mjs';
import { suave, aparecer } from './guion.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '..');
const FUENTE = join(RAIZ, 'proyectos', 'especial-oficinas', 'fuente');
const SALIDA = join(RAIZ, 'salida', 'especial-oficinas');
const AUDIO = join(RAIZ, 'audio', 'nunoa-new-chapter.mp3');

const FPS = 30;
const DURACION = 19.5;
const ESCENAS = [
  { id: 'portada', desde: 0, hasta: 4.5 },
  { id: 'recorrido', desde: 4.5, hasta: 11 },
  { id: 'datos', desde: 11, hasta: 14 },
  { id: 'llamado', desde: 14, hasta: 17 },
  { id: 'cierre', desde: 17, hasta: DURACION },
];
const CORTES = [4.5, 11, 14, 17];
const DIP = 0.22;
const MARGEN = 84;

/**
 * En 9:16 la interfaz de Reels tapa 250 px arriba, 640 abajo (la tarjeta del
 * formulario en un anuncio) y 150 a la derecha: el texto vive entre medio. La
 * foto sí puede pasar bajo la cabecera de arriba.
 */
const FORMATOS = {
  historia: {
    clave: '1080x1920', ancho: 1080, alto: 1920,
    seguro: { arriba: 250, abajo: 640 }, derecha: 150,
    caja: { y: 130, alto: 790 }, k: 1,
  },
  vertical: {
    clave: '1080x1350', ancho: 1080, alto: 1350,
    seguro: { arriba: 24, abajo: 24 }, derecha: 0,
    caja: { y: 84, alto: 770 }, k: 0.94,
  },
};

const fuentes = {
  font: {
    fontFiles: [
      'montserrat-500.ttf', 'montserrat-600.ttf', 'montserrat-700.ttf',
      'source-sans-3-400.ttf', 'source-sans-3-400-italic.ttf', 'source-sans-3-600.ttf',
    ].map((f) => join(RAIZ, '.fuentes', f)),
    loadSystemFonts: false,
    defaultFontFamily: 'Source Sans 3',
  },
};

/* ---------- textos y formatos ---------- */

const entero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
const m2 = (n) => `${decimal.format(n)} m²`;
const monto = ({ valor, moneda }) => (moneda === 'UF' ? `UF ${decimal.format(valor)}` : `$${entero.format(valor)}`);
const nombreArchivo = (o) => `CC-${o.id} ${o.comuna} ${decimal.format(o.m2)} m2`;

function util(f) {
  return {
    arriba: f.seguro.arriba + MARGEN * 0.5,
    abajo: f.alto - f.seguro.abajo - MARGEN * 0.6,
    ancho: f.ancho - MARGEN * 2 - f.derecha,
  };
}

function titulo(texto, { ancho, cuerpoMax, lineasMax = 2, tinta = color.blanco, familia = 'Montserrat Bold' }) {
  const { cuerpo, lineas } = ajustar({
    texto, familia, cuerpoMax, cuerpoMin: Math.round(cuerpoMax * 0.55), anchoMax: ancho, lineasMax,
  });
  return bloque({ lineas, x: MARGEN, y: 0, familia, cuerpo, relleno: tinta, holgura: 1.08 });
}

function rotulo(texto, cuerpo, tinta = color.terracotaClaro) {
  return {
    svg: `<text x="${MARGEN}" y="${r(cuerpo)}" font-family="Montserrat Medium" font-size="${r(cuerpo)}" letter-spacing="${r(cuerpo * 0.22, 3)}" fill="${tinta}">${esc(texto.toUpperCase())}</text>`,
    alto: cuerpo,
  };
}

function filete(k) {
  return { svg: `<rect x="${MARGEN}" y="0" width="${r(72 * k)}" height="${r(5 * k)}" fill="${color.terracota}"/>`, alto: 5 * k };
}

function texto(contenido, { cuerpo, ancho, lineasMax = 2, tinta = color.blanco, opacidad, familia = 'Source Sans 3' }) {
  const a = ajustar({ texto: contenido, familia, cuerpoMax: cuerpo, cuerpoMin: Math.round(cuerpo * 0.75), anchoMax: ancho, lineasMax });
  return bloque({ lineas: a.lineas, x: MARGEN, y: 0, familia, cuerpo: a.cuerpo, relleno: tinta, holgura: 1.3, opacidad });
}

/** Apila bloques hacia abajo desde `y`. Devuelve el SVG y dónde terminó. */
function apilar(partes, y, separaciones) {
  let cy = y;
  const svg = partes.map((p, i) => {
    const s = `<g transform="translate(0 ${r(cy)})">${p.svg}</g>`;
    cy += p.alto + (i < partes.length - 1 ? separaciones[i] ?? separaciones.at(-1) : 0);
    return s;
  });
  return { svg: svg.join('\n'), fin: cy };
}

/** Alto total de una pila, para apoyarla en el borde inferior del área útil. */
const altoPila = (partes, separaciones) =>
  partes.reduce((t, p) => t + p.alto, 0) +
  partes.slice(0, -1).reduce((t, _, i) => t + (separaciones[i] ?? separaciones.at(-1)), 0);

function entrar(svg, opacidad, desplazamiento = 24) {
  if (opacidad <= 0) return '';
  return `<g opacity="${r(opacidad, 3)}" transform="translate(0 ${r((1 - opacidad) * desplazamiento)})">${svg}</g>`;
}

/* ---------- fotos ---------- */

const medidas = new Map();
const cache = new Map();

async function medida(archivo) {
  if (!medidas.has(archivo)) {
    const m = await sharp(join(FUENTE, archivo)).metadata();
    medidas.set(archivo, { ancho: m.width, alto: m.height });
  }
  return medidas.get(archivo);
}

async function uri(clave, hacer) {
  if (!cache.has(clave)) cache.set(clave, `data:image/jpeg;base64,${(await hacer()).toString('base64')}`);
  return cache.get(clave);
}

/** La foto desenfocada que llena el lienzo detrás del recuadro. */
async function fondo(archivo, f) {
  const href = await uri(`fondo|${archivo}|${f.clave}`, () =>
    sharp(join(FUENTE, archivo))
      .resize(Math.round(f.ancho / 6), Math.round(f.alto / 6), { fit: 'cover' })
      .blur(5)
      .jpeg({ quality: 70 })
      .toBuffer());
  return `<image x="0" y="0" width="${f.ancho}" height="${f.alto}" href="${href}" preserveAspectRatio="xMidYMid slice"/>`;
}

/**
 * Encaja la foto en la caja sin agrandarla. Si la foto llena la caja, se
 * recorta; si no la llena, la caja se achica al tamaño de la foto y queda
 * centrada. El Ken Burns se acota a lo que la foto aguanta.
 */
async function encajar(archivo, maxima) {
  const m = await medida(archivo);
  const escala = Math.max(maxima.ancho / m.ancho, maxima.alto / m.alto);
  let caja = { ...maxima };
  if (escala > 1) {
    const s = Math.min(maxima.ancho / m.ancho, maxima.alto / m.alto, 1);
    const ancho = Math.floor(m.ancho * s);
    const alto = Math.floor(m.alto * s);
    caja = { x: maxima.x + (maxima.ancho - ancho) / 2, y: maxima.y + (maxima.alto - alto) / 2, ancho, alto };
  }
  const tope = Math.min(m.ancho / caja.ancho, m.alto / caja.alto);
  const zoom = Math.max(1, Math.min(1.07, tope));
  const w = Math.round(caja.ancho * zoom);
  const h = Math.round(caja.alto * zoom);
  const href = await uri(`foto|${archivo}|${w}x${h}`, () =>
    sharp(join(FUENTE, archivo)).resize(w, h, { fit: 'cover', position: 'centre' }).jpeg({ quality: 90, mozjpeg: true }).toBuffer());
  return { caja, zoom, href };
}

let idClip = 0;
async function recuadro(archivo, maxima, avance, { invertir = false, opacidad = 1 } = {}) {
  const { caja, zoom, href } = await encajar(archivo, maxima);
  const p = suave(avance);
  const z = invertir ? zoom - (zoom - 1) * p : 1 + (zoom - 1) * p;
  const w = caja.ancho * z;
  const h = caja.alto * z;
  const id = `c${idClip++}`;
  return `<g opacity="${r(opacidad, 3)}">
    <defs><clipPath id="${id}"><rect x="${r(caja.x)}" y="${r(caja.y)}" width="${r(caja.ancho)}" height="${r(caja.alto)}" rx="18"/></clipPath></defs>
    <rect x="${r(caja.x)}" y="${r(caja.y + 10)}" width="${r(caja.ancho)}" height="${r(caja.alto)}" rx="18" fill="${color.petroleo900}" opacity="0.45"/>
    <g clip-path="url(#${id})"><image x="${r(caja.x + (caja.ancho - w) / 2)}" y="${r(caja.y + (caja.alto - h) / 2)}" width="${r(w)}" height="${r(h)}" href="${href}" preserveAspectRatio="xMidYMid slice"/></g>
  </g>`;
}

/* ---------- escenas ---------- */

function cajaMaxima(f, hasta) {
  const y = f.caja.y;
  const alto = Math.min(f.caja.alto, hasta - y);
  return { x: MARGEN, y, ancho: f.ancho - MARGEN * 2, alto };
}

/**
 * «Oficina en Santiago» cabe en una línea; «Oficina en Viña del Mar» no, y el
 * ajuste solo la cortaba en «Viña del / Mar». Si no entra grande en una
 * línea, el corte va después de «en».
 */
function titularOficina(o, u, k) {
  const cuerpoMax = 72 * k;
  const linea = `Oficina en ${o.comuna}`;
  const una = ajustar({ texto: linea, familia: 'Montserrat Bold', cuerpoMax, cuerpoMin: Math.round(cuerpoMax * 0.85), anchoMax: u.ancho, lineasMax: 1 });
  if (una.lineas.length === 1) return titulo(linea, { ancho: u.ancho, cuerpoMax, lineasMax: 1 });
  return titulo(`Oficina en\n${o.comuna}`, { ancho: u.ancho, cuerpoMax });
}

function textosPortada(o, f) {
  const u = util(f);
  const k = f.k;
  return [
    filete(k),
    rotulo(especial.rotulo, 24 * k),
    titularOficina(o, u, k),
    titulo(`${m2(o.m2)}  ·  ${monto(o.precio)} / mes`, { ancho: u.ancho, cuerpoMax: 54 * k, lineasMax: 1, familia: 'Montserrat SemiBold' }),
  ];
}

function textosRecorrido(o, foto, f) {
  const u = util(f);
  const k = f.k;
  const partes = [];
  if (foto.rotulo) partes.push(rotulo(foto.rotulo, 24 * k));
  partes.push(titulo(`${o.comuna}  ·  ${m2(o.m2)}`, { ancho: u.ancho, cuerpoMax: 52 * k, lineasMax: 1 }));
  partes.push(titulo(`${monto(o.precio)} / mes`, { ancho: u.ancho, cuerpoMax: 44 * k, lineasMax: 1, familia: 'Montserrat SemiBold', tinta: color.terracotaClaro }));
  return partes;
}

function fichas(o, f) {
  const u = util(f);
  const k = f.k;
  const items = [
    { rotulo: 'Superficie', valor: m2(o.m2) },
    { rotulo: 'Arriendo mensual', valor: monto(o.precio) },
    ...(o.gastosComunes ? [{ rotulo: 'Gastos comunes', valor: monto({ valor: o.gastosComunes, moneda: 'CLP' }) }] : []),
    ...(o.banos ? [{ rotulo: o.banos === 1 ? 'Baño' : 'Baños', valor: String(o.banos) }] : []),
  ];
  const col = u.ancho / 2;
  const cRot = 20 * k;
  const cVal = 56 * k;
  const fila = cRot + 18 * k + cVal * 1.08 + 40 * k;
  const svg = items.map((it, i) => {
    const x = MARGEN + (i % 2) * col;
    const y = Math.floor(i / 2) * fila;
    const val = ajustar({ texto: it.valor, familia: 'Montserrat Bold', cuerpoMax: cVal, cuerpoMin: 30, anchoMax: col - 24, lineasMax: 1 });
    return `<g transform="translate(0 ${r(y)})">
      <text x="${r(x)}" y="${r(cRot)}" font-family="Montserrat Medium" font-size="${r(cRot)}" letter-spacing="${r(cRot * 0.2, 3)}" fill="${color.terracotaClaro}">${esc(it.rotulo.toUpperCase())}</text>
      <text x="${r(x)}" y="${r(cRot + 18 * k + val.cuerpo)}" font-family="Montserrat Bold" font-size="${r(val.cuerpo)}" fill="${color.blanco}">${esc(val.lineas[0])}</text>
    </g>`;
  });
  const filas = Math.ceil(items.length / 2);
  return { svg: svg.join('\n'), alto: filas * fila - 40 * k, items };
}

function textosDatos(o, f) {
  const u = util(f);
  const k = f.k;
  const caps = capsulas({ x: MARGEN, y: 0, items: o.rasgos, anchoMax: u.ancho, cuerpo: 22 * k });
  return [
    filete(k),
    rotulo('La oficina', 24 * k),
    fichas(o, f),
    caps,
    texto(especial.nota, { cuerpo: 20 * k, ancho: u.ancho, lineasMax: 1, opacidad: 0.65 }),
  ];
}

function textosLlamado(f) {
  const u = util(f);
  const k = f.k;
  const logo = logotipo({ x: MARGEN, y: 0, alto: 56 * k, negativo: true, medir });
  const cb = 30 * k;
  const anchoBoton = medir(especial.boton, 'Montserrat SemiBold', cb, cb * 0.04) + cb * 2.6;
  const altoBoton = cb * 2.2;
  return [
    { svg: logo.svg, alto: 56 * k },
    titulo(especial.llamado, { ancho: u.ancho, cuerpoMax: 70 * k }),
    texto(especial.cuerpo, { cuerpo: 32 * k, ancho: u.ancho, lineasMax: 3, opacidad: 0.9 }),
    {
      alto: altoBoton,
      svg: `<rect x="${MARGEN}" y="0" width="${r(anchoBoton)}" height="${r(altoBoton)}" rx="${r(altoBoton / 2)}" fill="${color.terracota600}"/>
        <text x="${r(MARGEN + anchoBoton / 2)}" y="${r(altoBoton / 2 + cb * 0.35)}" text-anchor="middle" font-family="Montserrat SemiBold" font-size="${r(cb)}" letter-spacing="${r(cb * 0.04, 3)}" fill="${color.blanco}">${esc(especial.boton)}</text>`,
    },
  ];
}

function cierre(t, escena, f) {
  const local = (t - escena.desde) / (escena.hasta - escena.desde);
  const o = Math.min(1, local / 0.18);
  const oTexto = Math.min(1, Math.max(0, (local - 0.22) / 0.2));
  const u = util(f);
  const k = f.k;
  const alto = 150 * k;
  const { svg, ancho } = logotipo({ x: 0, y: 0, alto, negativo: true, medir });
  const bloqueAlto = alto + 232 * k;
  const y = u.arriba + (u.abajo - u.arriba - bloqueAlto) / 2;
  const x = (f.ancho - ancho) / 2;
  return `<g opacity="${r(o, 3)}" transform="translate(${r(x)} ${r(y)})">${svg}</g>
    <g opacity="${r(oTexto, 3)}">
      <rect x="${r((f.ancho - 90) / 2)}" y="${r(y + alto + 70 * k)}" width="90" height="4" fill="${color.terracota}"/>
      <text x="${f.ancho / 2}" y="${r(y + alto + 160 * k)}" text-anchor="middle" font-family="Source Sans 3 Italic" font-size="${r(44 * k)}" fill="${color.blanco}">${esc(especial.eslogan)}</text>
      <text x="${f.ancho / 2}" y="${r(y + alto + 232 * k)}" text-anchor="middle" font-family="Source Sans 3 SemiBold" font-size="${r(28 * k)}" letter-spacing="${r(28 * k * 0.06, 3)}" fill="${color.blanco}" opacity="0.8">${esc(especial.sitio)}</text>
    </g>`;
}

/**
 * Los textos van apoyados abajo; la foto toma lo que queda arriba. Con
 * `opcional`, si la foto no alcanza a llenar ni la mitad de ese hueco (las de
 * celular chicas), no se pone y el texto se centra en el área útil.
 */
async function escenaConFoto({ t, escena, f, partes, separaciones, archivo, oscuro = 0.62, avance, invertir, opcional = false }) {
  const u = util(f);
  const alto = altoPila(partes, separaciones);
  let yTexto = u.abajo - alto;
  const capas = [await fondo(archivo, f), `<rect width="${f.ancho}" height="${f.alto}" fill="${color.petroleo900}" opacity="${oscuro}"/>`];
  const maxima = cajaMaxima(f, yTexto - 44 * f.k);
  let conFoto = maxima.alto >= 300;
  if (conFoto && opcional) {
    const { caja } = await encajar(archivo, maxima);
    conFoto = caja.ancho * caja.alto >= 0.5 * maxima.ancho * maxima.alto;
  }
  if (conFoto) capas.push(await recuadro(archivo, maxima, avance, { invertir }));
  else yTexto = u.arriba + (u.abajo - u.arriba - alto) / 2;
  const o = aparecer(t, escena.desde + 0.25, escena.hasta, 0.45, 0.25);
  capas.push(entrar(apilar(partes, yTexto, separaciones).svg, o));
  return capas.join('\n');
}

async function cuadro(t, o, f) {
  idClip = 0;
  const escena = ESCENAS.find((e) => t >= e.desde && t < e.hasta) ?? ESCENAS.at(-1);
  const avance = (t - escena.desde) / (escena.hasta - escena.desde);
  const k = f.k;
  const capas = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${f.ancho}" height="${f.alto}" viewBox="0 0 ${f.ancho} ${f.alto}">`,
    `<rect width="${f.ancho}" height="${f.alto}" fill="${color.petroleo}"/>`,
  ];

  if (escena.id === 'portada') {
    capas.push(await escenaConFoto({
      t, escena, f, avance, archivo: o.portada.archivo,
      partes: textosPortada(o, f), separaciones: [22 * k, 18 * k, 16 * k],
    }));
  }

  if (escena.id === 'recorrido') {
    // Si quedan pocas fotos, la portada vuelve al final: nunca menos de tres planos.
    const planos = o.recorrido.length >= 3 ? o.recorrido : [...o.recorrido, o.portada];
    const dur = (escena.hasta - escena.desde) / planos.length;
    const i = Math.min(planos.length - 1, Math.floor((t - escena.desde) / dur));
    const local = (t - escena.desde - i * dur) / dur;
    const foto = planos[i];
    const transicion = 0.3;
    const enTransicion = i > 0 && (t - escena.desde - i * dur) < transicion;
    const partes = textosRecorrido(o, foto, f);
    const u = util(f);
    const separaciones = [16 * k, 14 * k];
    const yTexto = u.abajo - altoPila(partes, separaciones);
    capas.push(await fondo(foto.archivo, f), `<rect width="${f.ancho}" height="${f.alto}" fill="${color.petroleo900}" opacity="0.62"/>`);
    const maxima = cajaMaxima(f, yTexto - 44 * k);
    if (enTransicion) capas.push(await recuadro(planos[i - 1].archivo, maxima, 1, { invertir: (i - 1) % 2 === 1 }));
    const entrada = enTransicion ? (t - escena.desde - i * dur) / transicion : 1;
    capas.push(await recuadro(foto.archivo, maxima, local, { invertir: i % 2 === 1, opacidad: entrada }));
    // El rótulo de cada foto entra con ella; la línea de datos se queda.
    const oBloque = aparecer(t, escena.desde, escena.hasta, 0.35, 0.25);
    const oRotulo = Math.min(oBloque, aparecer(local * dur, 0.15, dur, 0.3, 0.2));
    const pila = apilar(partes, yTexto, separaciones);
    if (foto.rotulo) {
      const [rot, ...resto] = partes;
      capas.push(entrar(`<g transform="translate(0 ${r(yTexto)})">${rot.svg}</g>`, oRotulo, 12));
      capas.push(entrar(apilar(resto, yTexto + rot.alto + separaciones[0], separaciones.slice(1)).svg, oBloque, 0));
    } else {
      capas.push(entrar(pila.svg, oBloque, 0));
    }
  }

  if (escena.id === 'datos') {
    capas.push(await escenaConFoto({
      t, escena, f, avance, archivo: o.portada.archivo, oscuro: 0.7, invertir: true, opcional: true,
      partes: textosDatos(o, f), separaciones: [22 * k, 28 * k, 34 * k, 22 * k],
    }));
  }

  if (escena.id === 'llamado') {
    const foto = o.recorrido[0] ?? o.portada;
    capas.push(await escenaConFoto({
      t, escena, f, avance, archivo: foto.archivo, oscuro: 0.7, opcional: true,
      partes: textosLlamado(f), separaciones: [40 * k, 22 * k, 34 * k],
    }));
  }

  if (escena.id === 'cierre') capas.push(cierre(t, escena, f));

  let dip = 0;
  for (const c of CORTES) {
    const d = Math.abs(t - c);
    if (d < DIP) dip = Math.max(dip, 1 - d / DIP);
  }
  if (dip > 0) capas.push(`<rect width="${f.ancho}" height="${f.alto}" fill="${color.petroleo900}" opacity="${r(dip, 3)}"/>`);

  capas.push('</svg>');
  return corregirFuentes(capas.join('\n'));
}

/**
 * Los TTF de .fuentes traen como familia tipográfica (nombre 16) «Montserrat
 * Thin» en el 500 y el 600, y «Source Sans 3 ExtraLight» en el 600. resvg
 * busca por ese nombre, así que «Montserrat Medium», «Montserrat SemiBold»,
 * «Source Sans 3 SemiBold» y «Source Sans 3 Italic» no calzaban y caían a
 * Source Sans regular sin avisar. Acá se piden por la familia que resvg sí
 * reconoce, más el peso o el estilo. Las métricas de texto.mjs siguen bien:
 * esas sí están por nombre.
 */
const FUENTES_RESVG = [
  ['font-family="Montserrat Medium"', 'font-family="Montserrat Thin" font-weight="500"'],
  ['font-family="Montserrat SemiBold"', 'font-family="Montserrat Thin" font-weight="600"'],
  ['font-family="Source Sans 3 SemiBold"', 'font-family="Source Sans 3 ExtraLight" font-weight="600"'],
  ['font-family="Source Sans 3 Italic"', 'font-family="Source Sans 3" font-style="italic"'],
];
const corregirFuentes = (svg) => FUENTES_RESVG.reduce((s, [de, a]) => s.replaceAll(de, a), svg);

/* ---------- salida ---------- */

function buscar(codigo) {
  const id = Number(String(codigo).replace(/^CC-/i, ''));
  const o = oficinas.find((x) => x.id === id);
  if (!o) throw new Error(`No está la oficina ${codigo}. Hay: ${oficinas.map((x) => `CC-${x.id}`).join(', ')}`);
  return o;
}

const rasterizar = (svg) => new Resvg(svg, fuentes).render();

async function prueba(o, f, t) {
  const destino = join(SALIDA, 'pruebas');
  mkdirSync(destino, { recursive: true });
  const ruta = join(destino, `CC-${o.id}-${f.clave}-${String(t).replace('.', '_')}s.png`);
  writeFileSync(ruta, rasterizar(await cuadro(t, o, f)).asPng());
  process.stdout.write(`${ruta}\n`);
}

async function video(o, f) {
  mkdirSync(SALIDA, { recursive: true });
  const base = `Reel ${nombreArchivo(o)} - ${f.clave}`;
  const salida = join(SALIDA, `${base}.mp4`);
  const fundido = (DURACION - 1.6).toFixed(2);
  const ffmpeg = spawn('ffmpeg', [
    '-v', 'error', '-y',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${f.ancho}x${f.alto}`, '-r', String(FPS), '-i', '-',
    '-i', AUDIO,
    '-map', '0:v', '-map', '1:a',
    '-t', String(DURACION),
    '-af', `afade=t=in:d=0.4,afade=t=out:st=${fundido}:d=1.6`,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-threads', '2',
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
    salida,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const terminado = new Promise((ok, mal) => ffmpeg.on('close', (c) => (c === 0 ? ok() : mal(new Error(`ffmpeg salió con ${c}`)))));

  const total = Math.round(DURACION * FPS);
  for (let n = 0; n < total; n += 1) {
    const t = n / FPS;
    const imagen = rasterizar(await cuadro(t, o, f));
    if (!ffmpeg.stdin.write(imagen.pixels)) await new Promise((ok) => ffmpeg.stdin.once('drain', ok));
    // La portada para elegir en Instagram: el cuadro con el titular ya entero.
    if (n === Math.round(2.4 * FPS)) {
      await sharp(imagen.asPng()).jpeg({ quality: 92 }).toFile(join(SALIDA, `Portada ${nombreArchivo(o)} - ${f.clave}.jpg`));
    }
  }
  ffmpeg.stdin.end();
  await terminado;
  process.stdout.write(`${base}.mp4\n`);
}

async function todos(procesos) {
  const trabajos = oficinas.flatMap((o) => Object.keys(FORMATOS).map((formato) => [`CC-${o.id}`, formato]));
  let siguiente = 0;
  const correr = async () => {
    while (siguiente < trabajos.length) {
      const [codigo, formato] = trabajos[siguiente++];
      await new Promise((ok, mal) => {
        const hijo = spawn(process.execPath, [fileURLToPath(import.meta.url), codigo, formato], { stdio: 'inherit' });
        hijo.on('close', (c) => (c === 0 ? ok() : mal(new Error(`${codigo} ${formato} falló`))));
      });
    }
  };
  await Promise.all(Array.from({ length: procesos }, correr));
}

const [codigo, formato, ...resto] = process.argv.slice(2);
if (codigo === 'todos') {
  const i = process.argv.indexOf('--procesos');
  await todos(i > 0 ? Number(process.argv[i + 1]) : Math.max(1, availableParallelism() - 2));
} else {
  const f = FORMATOS[formato ?? 'historia'];
  if (!f) throw new Error(`Formato desconocido: ${formato}. Usa historia o vertical.`);
  const o = buscar(codigo);
  const i = resto.indexOf('--cuadro');
  if (i >= 0) await prueba(o, f, Number(resto[i + 1]));
  else await video(o, f);
}
