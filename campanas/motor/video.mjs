/**
 * Renderiza los cuadros del video, en los tres formatos de Meta.
 *
 *     node motor/video.mjs martin-de-solier --formato historia
 *     node motor/video.mjs martin-de-solier --formato vertical --desde 0 --hasta 139
 *
 * Trabaja por rangos para poder correr varios procesos en paralelo. Los deja
 * numerados en salida/<slug>/cuadros-<formato>/.
 *
 * Cada formato se compone de nuevo: el 9:16 tiene 590 px que la interfaz de
 * Reels tapa y el 1:1 tiene la mitad del alto, así que los bloques se anclan
 * al área útil en vez de ir en coordenadas fijas.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Resvg } from '@resvg/resvg-js';

import { proyectos, campana, fotoDe } from '../datos/proyectos.ts';
import { color, esc, logotipo, r } from './marca.mjs';
import { medir, ajustar, bloque } from './texto.mjs';
import { recortar, imagen, velo } from './foto.mjs';
import { FPS, DURACION, escenas, suave, aparecer } from './guion.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '..');
const MARGEN = 84;
const DIP = 0.22;

/** Los tres lienzos, con lo que tapa la interfaz en cada uno. */
export const FORMATOS_VIDEO = {
  // Los 640 de abajo salen de medir una captura real: ahí empieza la tarjeta
  // del formulario de Instagram. Y los 150 de la derecha son la columna de
  // botones, que baja desde y = 1200.
  historia: {
    clave: '1080x1920',
    ancho: 1080,
    alto: 1920,
    seguro: { arriba: 250, abajo: 640 },
    derecha: 150,
    k: 1,
  },
  vertical: { clave: '1080x1350', ancho: 1080, alto: 1350, seguro: { arriba: 24, abajo: 24 }, k: 0.94 },
  cuadrado: { clave: '1080x1080', ancho: 1080, alto: 1080, seguro: { arriba: 0, abajo: 0 }, k: 0.88 },
};

const fuentes = {
  font: {
    fontFiles: [
      'montserrat-500.ttf',
      'montserrat-600.ttf',
      'montserrat-700.ttf',
      'source-sans-3-400.ttf',
      'source-sans-3-400-italic.ttf',
      'source-sans-3-600.ttf',
    ].map((f) => join(RAIZ, '.fuentes', f)),
    loadSystemFonts: false,
    defaultFontFamily: 'Source Sans 3',
  },
};

/** El área donde sí se puede poner texto. */
function util(f) {
  return {
    arriba: f.seguro.arriba + MARGEN * 0.5,
    abajo: f.alto - f.seguro.abajo - MARGEN * 0.6,
    x: MARGEN,
    ancho: f.ancho - MARGEN * 2 - (f.derecha ?? 0),
  };
}

/* ---------- piezas de dibujo ---------- */

function titulo(texto, { x = MARGEN, ancho, cuerpoMax, lineasMax = 3, tinta = color.blanco }) {
  const { cuerpo, lineas } = ajustar({
    texto,
    familia: 'Montserrat Bold',
    cuerpoMax,
    cuerpoMin: Math.round(cuerpoMax * 0.5),
    anchoMax: ancho,
    lineasMax,
  });
  return bloque({ lineas, x, y: 0, familia: 'Montserrat Bold', cuerpo, relleno: tinta, holgura: 1.08 });
}

function rotuloVideo(texto, { x = MARGEN, cuerpo = 24, tinta = color.terracotaClaro } = {}) {
  const esp = cuerpo * 0.24;
  return {
    svg: `<text x="${r(x)}" y="${r(cuerpo)}" font-family="Montserrat Medium" font-size="${r(cuerpo)}" letter-spacing="${r(esp, 3)}" fill="${tinta}">${esc(texto.toUpperCase())}</text>`,
    alto: cuerpo,
  };
}

/** Entra desde abajo y se desvanece: la única animación de texto. */
function entrar(svg, opacidad, desplazamiento = 26) {
  const dy = (1 - opacidad) * desplazamiento;
  return `<g opacity="${r(opacidad, 3)}" transform="translate(0 ${r(dy)})">${svg}</g>`;
}

/** Apila bloques y los deja apoyados en el borde inferior del área útil. */
function apoyarAbajo(partes, f, separacion = 0) {
  const total = partes.reduce((t, p) => t + p.alto, 0) + separacion * (partes.length - 1);
  let y = util(f).abajo - total;
  return partes
    .map((p) => {
      const svg = `<g transform="translate(0 ${r(y)})">${p.svg}</g>`;
      y += p.alto + separacion;
      return svg;
    })
    .join('\n');
}

/* ---------- escenas ---------- */

function dibujarGancho(bt, t, f) {
  const o = aparecer(t, bt.desde, bt.hasta, 0.5, 0.35);
  if (!o) return '';
  const u = util(f);
  const rot = rotuloVideo(bt.rotulo, { cuerpo: 24 * f.k });
  const tit = titulo(bt.titular, { ancho: u.ancho, cuerpoMax: 104 * f.k, lineasMax: 1 });
  return entrar(apoyarAbajo([rot, tit], f, 34 * f.k), o);
}

function dibujarPresentacion(bt, t, f) {
  const o = aparecer(t, bt.desde, bt.hasta, 0.5, 0.3);
  if (!o) return '';
  const u = util(f);
  const tit = titulo(bt.titular, { ancho: u.ancho, cuerpoMax: 92 * f.k, lineasMax: 2 });
  const baj = bloque({
    lineas: [bt.bajada],
    x: MARGEN,
    y: 0,
    familia: 'Source Sans 3',
    cuerpo: 36 * f.k,
    relleno: color.terracotaClaro,
  });
  return entrar(apoyarAbajo([tit, baj], f, 26 * f.k), o);
}

function dibujarBeneficios(bt, t, f) {
  // Los cuatro datos entran uno a uno: es el tramo que explica la oferta.
  const u = util(f);
  const colAncho = u.ancho / 2;
  const cuerpoRot = 21 * f.k;
  const cuerpoVal = 58 * f.k;
  const filaAlto = cuerpoRot + 30 + cuerpoVal + 56 * f.k;
  const base = u.abajo - filaAlto * 2 + 16;
  const partes = [];
  bt.items.forEach((item, i) => {
    const desde = bt.desde + 0.15 + i * 1.05;
    const o = aparecer(t, desde, bt.hasta, 0.4, 0.3);
    if (!o) return;
    const x = MARGEN + (i % 2) * colAncho;
    const y = base + Math.floor(i / 2) * filaAlto;
    const rot = `<text x="${r(x)}" y="${r(cuerpoRot)}" font-family="Montserrat Medium" font-size="${r(cuerpoRot)}" letter-spacing="${r(cuerpoRot * 0.2, 3)}" fill="${color.terracotaClaro}">${esc(item.rotulo.toUpperCase())}</text>`;
    const val = titulo(item.valor, { x, ancho: colAncho - 30, cuerpoMax: cuerpoVal, lineasMax: 1 });
    const nota = item.nota
      ? `<text x="${r(x)}" y="${r(cuerpoRot + 30 + val.alto + 30)}" font-family="Source Sans 3" font-size="${r(20 * f.k)}" fill="${color.blanco}" opacity="0.6">${esc(item.nota)}</text>`
      : '';
    partes.push(
      entrar(
        `<g transform="translate(0 ${r(y)})">${rot}<g transform="translate(0 ${r(cuerpoRot + 30)})">${val.svg}</g>${nota}</g>`,
        o,
        18,
      ),
    );
  });
  return { svg: partes.join('\n'), techo: base - 46 * f.k };
}

function dibujarLlamado(bt, t, f, cta) {
  const o = aparecer(t, bt.desde, bt.hasta, 0.5, 0.25);
  if (!o) return '';
  const u = util(f);
  const tit = titulo(bt.titular, { ancho: u.ancho, cuerpoMax: 78 * f.k, lineasMax: 3 });
  const ct = ajustar({
    texto: bt.cuerpo,
    familia: 'Source Sans 3',
    cuerpoMax: 32 * f.k,
    cuerpoMin: 24,
    anchoMax: u.ancho,
    lineasMax: 3,
  });
  const bq = bloque({
    lineas: ct.lineas,
    x: MARGEN,
    y: 0,
    familia: 'Source Sans 3',
    cuerpo: ct.cuerpo,
    relleno: color.blanco,
    holgura: 1.32,
    opacidad: 0.88,
  });
  const texto = bt.boton ?? cta;
  const cb = 32 * f.k;
  const anchoBoton = medir(texto, 'Montserrat SemiBold', cb, cb * 0.04) + cb * 2.6;
  const altoBoton = cb * 2.2;
  const boton = {
    alto: altoBoton,
    svg: `<rect x="${MARGEN}" y="0" width="${r(anchoBoton)}" height="${r(altoBoton)}" rx="${r(altoBoton / 2)}" fill="${color.terracota600}"/>
      <text x="${r(MARGEN + anchoBoton / 2)}" y="${r(altoBoton / 2 + cb * 0.35)}" text-anchor="middle" font-family="Montserrat SemiBold" font-size="${r(cb)}" letter-spacing="${r(cb * 0.04, 3)}" fill="${color.blanco}">${esc(texto)}</text>`,
  };
  return entrar(apoyarAbajo([tit, bq, boton], f, 32 * f.k), o);
}

function dibujarCierre(t, escena, f) {
  const local = (t - escena.desde) / (escena.hasta - escena.desde);
  const o = Math.min(1, local / 0.18);
  const oTexto = Math.min(1, Math.max(0, (local - 0.22) / 0.2));
  const u = util(f);
  const alto = 150 * f.k;
  const { svg, ancho } = logotipo({ x: 0, y: 0, alto, negativo: true, medir });
  const bloqueAlto = alto + 232 * f.k;
  const y = u.arriba + (u.abajo - u.arriba - bloqueAlto) / 2;
  const x = (f.ancho - ancho) / 2;
  return `<g opacity="${r(o, 3)}" transform="translate(${r(x)} ${r(y)})">${svg}</g>
    <g opacity="${r(oTexto, 3)}">
      <rect x="${r((f.ancho - 90) / 2)}" y="${r(y + alto + 70 * f.k)}" width="90" height="4" fill="${color.terracota}"/>
      <text x="${f.ancho / 2}" y="${r(y + alto + 160 * f.k)}" text-anchor="middle" font-family="Source Sans 3 Italic" font-size="${r(44 * f.k)}" fill="${color.blanco}">${esc(campana.eslogan)}</text>
      <text x="${f.ancho / 2}" y="${r(y + alto + 232 * f.k)}" text-anchor="middle" font-family="Source Sans 3 SemiBold" font-size="${r(28 * f.k)}" letter-spacing="${r(28 * f.k * 0.06, 3)}" fill="${color.blanco}" opacity="0.8">${campana.sitio}</text>
    </g>`;
}

/* ---------- armado del cuadro ---------- */

function kenBurns({ href, zoom, centro = [0.5, 0.5], avance, caja }) {
  const z = zoom[0] + (zoom[1] - zoom[0]) * suave(avance);
  const w = caja.ancho * z;
  const h = caja.alto * z;
  return {
    href,
    x: caja.x + (caja.ancho - w) * centro[0],
    y: caja.y + (caja.alto - h) * centro[1],
    ancho: w,
    alto: h,
  };
}

/** Alto que da una foto puesta a todo el ancho, sin agrandarla. */
function altoNatural(proyecto, archivo, ancho) {
  const medida = fotoDe(proyecto, archivo);
  if (!medida) return Infinity;
  // La foto se recorta, no se encoge: si ya es más ancha que la caja, el alto
  // que da es el suyo completo.
  return Math.floor(medida.alto * Math.max(1, ancho / medida.ancho));
}

/** El zoom que la foto aguanta sin agrandarse. Recorta el Ken Burns si hace falta. */
function acotarZoom(proyecto, archivo, ancho, alto, zoom) {
  const medida = fotoDe(proyecto, archivo);
  if (!medida) return zoom;
  const tope = Math.min(medida.ancho / ancho, medida.alto / alto);
  if (tope >= Math.max(...zoom)) return zoom;
  const z = Math.max(1, tope);
  return zoom.map((v) => Math.min(v, z));
}

function dip(t, cortes) {
  let o = 0;
  for (const corte of cortes) {
    const d = Math.abs(t - corte);
    if (d < DIP) o = Math.max(o, 1 - d / DIP);
  }
  return o;
}

async function cargar(slug, cache, archivo, ancho, alto, posicion = 'centre') {
  const clave = `${archivo}|${Math.round(ancho)}x${Math.round(alto)}`;
  if (!cache.has(clave)) {
    cache.set(
      clave,
      await recortar(join(RAIZ, 'proyectos', slug, 'fuente', archivo), ancho, alto, { posicion, calidad: 88 }),
    );
  }
  return cache.get(clave);
}

async function cuadro({ t, p, lista, slug, cache, f }) {
  const u = util(f);
  const partes = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${f.ancho}" height="${f.alto}" viewBox="0 0 ${f.ancho} ${f.alto}">`,
    `<rect width="${f.ancho}" height="${f.alto}" fill="${color.petroleo}"/>`,
  ];
  const escena = lista.find((e) => t >= e.desde && t < e.hasta) ?? lista[lista.length - 1];
  const avance = (t - escena.desde) / (escena.hasta - escena.desde);

  if (escena.id === 'gancho' || escena.id === 'llamado') {
    // A sangre solo si la foto da. Si no, banda arriba sobre el azul: antes
    // que agrandar una foto, se cambia la composición.
    const medidaEscena = fotoDe(p, escena.foto);
    const aSangre =
      !medidaEscena || (medidaEscena.ancho >= f.ancho * 0.98 && medidaEscena.alto >= f.alto * 0.98);
    const natural = altoNatural(p, escena.foto, f.ancho);
    const cajaAncho = aSangre ? f.ancho : Math.min(f.ancho, medidaEscena.ancho);
    const cajaAlto = aSangre
      ? f.alto
      : Math.min(medidaEscena.alto, Math.round(f.alto * 0.62));
    const zoom = acotarZoom(p, escena.foto, cajaAncho, cajaAlto, escena.zoom);
    const zmax = Math.max(...zoom);
    const href = await cargar(slug, cache, escena.foto, cajaAncho * zmax, cajaAlto * zmax);
    const caja = { x: (f.ancho - cajaAncho) / 2, y: 0, ancho: cajaAncho, alto: cajaAlto };
    const kb = kenBurns({ href, zoom, centro: escena.centro, avance, caja });
    partes.push(
      `<defs><clipPath id="cj${escena.id}"><rect x="${r(caja.x)}" y="0" width="${r(cajaAncho)}" height="${r(cajaAlto)}"/></clipPath></defs>`,
      `<g clip-path="url(#cj${escena.id})">${imagen({ ...kb, id: `kb${escena.id}` })}</g>`,
    );
    if (aSangre) {
      partes.push(
        `<rect width="${f.ancho}" height="${f.alto}" fill="${color.petroleo900}" opacity="${escena.id === 'llamado' ? 0.5 : 0.34}"/>`,
        velo({ x: 0, y: f.alto * 0.3, ancho: f.ancho, alto: f.alto * 0.7, hasta: 0.97, id: `v${escena.id}` }),
        // Segundo velo bajo el texto: la fachada es clara y el rótulo se perdía.
        velo({ x: 0, y: f.alto * 0.5, ancho: f.ancho, alto: f.alto * 0.5, hasta: 0.78, id: `vt${escena.id}` }),
      );
    }
  }

  if (escena.id === 'beneficios') {
    const ben = dibujarBeneficios(escena.textos[0], t, f);
    const alto = Math.min(ben.techo - f.seguro.arriba, altoNatural(p, escena.foto, f.ancho));
    const caja = { x: 0, y: f.seguro.arriba, ancho: f.ancho, alto };
    const zoom = acotarZoom(p, escena.foto, caja.ancho, caja.alto, escena.zoom);
    const zmax = Math.max(...zoom);
    const href = await cargar(slug, cache, escena.foto, caja.ancho * zmax, caja.alto * zmax);
    const kb = kenBurns({ href, zoom, avance, caja });
    partes.push(
      `<defs><clipPath id="banda"><rect x="${r(caja.x)}" y="${r(caja.y)}" width="${r(caja.ancho)}" height="${r(caja.alto)}"/></clipPath></defs>`,
      `<g clip-path="url(#banda)"><image x="${r(kb.x)}" y="${r(kb.y)}" width="${r(kb.ancho)}" height="${r(kb.alto)}" href="${kb.href}" preserveAspectRatio="xMidYMid slice"/></g>`,
      ben.svg,
    );
  }

  if (escena.id === 'experiencia') {
    const cuantos = escena.planos.length;
    const dur = (escena.hasta - escena.desde) / cuantos;
    const indice = Math.min(cuantos - 1, Math.floor((t - escena.desde) / dur));
    const plano = escena.planos[indice];
    const local = (t - escena.desde - indice * dur) / dur;
    const rot = rotuloVideo(plano.rotulo, { cuerpo: 26 * f.k });
    const yRotulo = u.arriba + 62 * f.k;
    const cajaY = yRotulo + rot.alto + 40 * f.k;
    const medida = fotoDe(p, plano.foto);
    const altoMax = u.abajo - cajaY;
    // La caja se achica hasta donde la foto llega sola, y queda centrada.
    let ancho = u.ancho;
    let alto = altoMax;
    if (medida) {
      ancho = Math.min(u.ancho, medida.ancho);
      alto = Math.min(altoMax, Math.floor(medida.alto * Math.max(1, ancho / medida.ancho)));
    }
    const caja = { x: MARGEN + (u.ancho - ancho) / 2, y: cajaY + (altoMax - alto) / 2, ancho, alto };
    const zoom = acotarZoom(p, plano.foto, caja.ancho, caja.alto, indice % 2 ? [1.08, 1.0] : [1.0, 1.08]);
    const zmax = Math.max(...zoom);
    const href = await cargar(slug, cache, plano.foto, caja.ancho * zmax, caja.alto * zmax);
    const kb = kenBurns({ href, zoom, avance: local, caja });
    const o = Math.min(1, local / 0.12, (1 - local) / 0.1);
    partes.push(
      `<defs><clipPath id="plano"><rect x="${r(caja.x)}" y="${r(caja.y)}" width="${r(caja.ancho)}" height="${r(caja.alto)}" rx="16"/></clipPath></defs>`,
      `<g opacity="${r(o, 3)}"><g clip-path="url(#plano)"><image x="${r(kb.x)}" y="${r(kb.y)}" width="${r(kb.ancho)}" height="${r(kb.alto)}" href="${kb.href}" preserveAspectRatio="xMidYMid slice"/></g></g>`,
      entrar(`<g transform="translate(0 ${r(yRotulo)})">${rot.svg}</g>`, o, 14),
    );
  }

  if (escena.id === 'cierre') partes.push(dibujarCierre(t, escena, f));

  for (const bt of escena.textos ?? []) {
    if (bt.tipo === 'gancho') partes.push(dibujarGancho(bt, t, f));
    if (bt.tipo === 'presentacion') partes.push(dibujarPresentacion(bt, t, f));
    if (bt.tipo === 'llamado') partes.push(dibujarLlamado(bt, t, f, campana.cta));
  }

  // Marca de agua, dentro del área que la interfaz no tapa.
  if (escena.id !== 'cierre' && escena.id !== 'experiencia') {
    const { svg } = logotipo({ x: MARGEN, y: 0, alto: 44 * f.k, negativo: true, medir });
    partes.push(`<g opacity="0.92" transform="translate(0 ${r(u.arriba)})">${svg}</g>`);
  }

  const oDip = dip(t, [7, 13, 20, 25]);
  if (oDip > 0) {
    partes.push(`<rect width="${f.ancho}" height="${f.alto}" fill="${color.petroleo900}" opacity="${r(oDip, 3)}"/>`);
  }

  partes.push('</svg>');
  return partes.join('\n');
}

/* ---------- comando ---------- */

async function principal() {
  const [slug, ...resto] = process.argv.slice(2);
  let desde = 0;
  let hasta = Math.round(DURACION * FPS) - 1;
  let formato = 'historia';
  for (let i = 0; i < resto.length; i += 1) {
    if (resto[i] === '--desde') desde = Number(resto[++i]);
    else if (resto[i] === '--hasta') hasta = Number(resto[++i]);
    else if (resto[i] === '--formato') formato = resto[++i];
  }
  const f = FORMATOS_VIDEO[formato];
  if (!f) throw new Error(`Formato desconocido: ${formato}`);
  const p = proyectos.find((x) => x.slug === slug);
  if (!p?.copy) throw new Error(`"${slug}" no tiene textos escritos.`);

  const lista = escenas(p, p.copy);
  const destino = join(RAIZ, 'salida', slug, `cuadros-${formato}`);
  mkdirSync(destino, { recursive: true });

  const cache = new Map();
  for (let n = desde; n <= hasta; n += 1) {
    const svg = await cuadro({ t: n / FPS, p, lista, slug, cache, f });
    writeFileSync(join(destino, `${String(n).padStart(5, '0')}.png`), new Resvg(svg, fuentes).render().asPng());
  }
  process.stdout.write(`${formato} ${desde}-${hasta} listo\n`);
}

await principal();
