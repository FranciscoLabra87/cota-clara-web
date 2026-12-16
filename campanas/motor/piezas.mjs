/**
 * Las seis piezas de la campaña.
 *
 * Cada una recibe el mismo contexto y devuelve el SVG completo de un formato.
 * No se recorta una pieza para sacar otra: el texto se mide primero y la
 * fotografía se estira hasta el límite que deja el pie, así cada formato queda
 * compuesto de verdad y ninguna pieza se pasa del borde ni deja hueco muerto.
 */

import { color, esc, filete, r } from './marca.mjs';
import {
  FORMATOS,
  SEGURO,
  MARGEN,
  area,
  abrir,
  cerrar,
  pie,
  boton,
  rotulo,
  limiteContenido,
} from './lienzo.mjs';
import { imagen, velo } from './foto.mjs';
import { fotoDe } from '../datos/proyectos.ts';
import { capsulas, lista, rejillaFichas, regla } from './bloques.mjs';
import { ajustar, bloque } from './texto.mjs';

const BASE_TITULAR = { cuadrado: 68, vertical: 74, historia: 80 };

/** Mínimo de foto: menos que esto deja de leerse como fotografía. */
const FOTO_MIN = { cuadrado: 380, vertical: 480, historia: 620 };

/** Apila bloques medidos y los suelta después, ya sabiendo cuánto ocupan. */
function pila() {
  const items = [];
  return {
    poner(bloqueObj, hueco = 0) {
      items.push({ svg: bloqueObj.svg, alto: bloqueObj.alto, hueco });
      return this;
    },
    ponerSvg(svg, alto, hueco = 0) {
      items.push({ svg, alto, hueco });
      return this;
    },
    get alto() {
      if (!items.length) return 0;
      return items.reduce((t, i) => t + i.alto + i.hueco, 0) - items[items.length - 1].hueco;
    },
    soltar(y) {
      let cy = y;
      const partes = [];
      for (const item of items) {
        partes.push(`<g transform="translate(0 ${r(cy)})">${item.svg}</g>`);
        cy += item.alto + item.hueco;
      }
      return partes.join('\n');
    },
  };
}

function titular({ texto, x, ancho, formato, cuerpoMax, lineasMax = 3, tinta = color.blanco }) {
  const max = cuerpoMax ?? BASE_TITULAR[formato];
  const { cuerpo, lineas } = ajustar({
    texto,
    familia: 'Montserrat Bold',
    cuerpoMax: max,
    cuerpoMin: Math.round(max * 0.5),
    anchoMax: ancho,
    lineasMax,
  });
  return bloque({ lineas, x, y: 0, familia: 'Montserrat Bold', cuerpo, relleno: tinta, holgura: 1.1 });
}

function cuerpoTexto({ texto, x, ancho, cuerpo, tinta = color.blanco, opacidad = 0.84, lineasMax = 8 }) {
  const { cuerpo: c, lineas } = ajustar({
    texto,
    familia: 'Source Sans 3',
    cuerpoMax: cuerpo,
    cuerpoMin: Math.round(cuerpo * 0.76),
    anchoMax: ancho,
    lineasMax,
  });
  return bloque({ lineas, x, y: 0, familia: 'Source Sans 3', cuerpo: c, relleno: tinta, holgura: 1.34, opacidad });
}

/** La foto se queda con todo lo que el texto no usó. */
function altoFoto({ formato, altoTexto, hueco }) {
  const disponible = limiteContenido(formato) - altoTexto - hueco;
  // El mínimo nunca puede empujar la foto más allá de lo que queda libre: eso
  // era lo que hacía que el texto terminara debajo del pie en 9:16.
  if (disponible < FOTO_MIN[formato]) return Math.max(300, Math.round(disponible));
  return Math.round(disponible);
}

/** Estructura común: foto a sangre arriba, bloque de texto abajo. */
async function fotoArribaTextoAbajo({ ctx, archivo, construir, posicion = 'centre' }) {
  const { p: proyecto, formato, f, k, foto, descargo } = ctx;
  const pl = pila();
  construir(pl);
  const hueco = 48 * k;
  const h = altoBanda({ proyecto, archivo, formato, f, altoTexto: pl.alto, hueco });
  const href = await foto(archivo, f.ancho, h, { posicion });

  // Si la foto da para menos alto del que pedía la composición, el texto baja
  // a apoyarse en el pie en vez de quedar colgando: el azul de en medio se lee
  // como decisión y no como hueco.
  const y = Math.max(h + hueco, limiteContenido(formato) - pl.alto);

  return [
    abrir(formato),
    imagen({ href, x: 0, y: 0, ancho: f.ancho, alto: h, id: `f${formato}` }),
    pl.soltar(y),
    pie({ formato, descargo }),
    cerrar(),
  ].join('\n');
}

/** Alto de la banda: el que pide la composición, nunca más del que da la foto. */
function altoBanda({ proyecto, archivo, formato, f, altoTexto, hueco }) {
  const deseado = altoFoto({ formato, altoTexto, hueco });
  const medida = fotoDe(proyecto, archivo);
  if (!medida) return deseado;
  // La foto se recorta, no se encoge: si ya es más ancha que el lienzo, el
  // alto que da es el suyo completo.
  const natural = Math.floor(medida.alto * Math.max(1, f.ancho / medida.ancho));
  return Math.max(Math.min(deseado, natural), Math.round(FOTO_MIN[formato] * 0.55));
}

/** Si la foto llena el lienzo entero sin agrandarse. */
function cubreElLienzo(proyecto, archivo, f) {
  const medida = fotoDe(proyecto, archivo);
  if (!medida) return true;
  return medida.ancho >= f.ancho * 0.98 && medida.alto >= f.alto * 0.98;
}

/** 01 · Impacto — fachada y precio desde. */
export async function impacto(ctx) {
  const { p: proyecto, c, formato, a, k } = ctx;
  const fachada =
    c.impacto.foto ?? (proyecto.imagenes.fachada ?? proyecto.imagenes.arquitectura[0]).archivo;
  return fotoArribaTextoAbajo({
    ctx,
    archivo: fachada,
    construir(p) {
      p.poner(rotulo({ x: a.x, y: 0, texto: c.impacto.rotulo, cuerpo: 20 * k }), 20 * k);
      p.poner(
        titular({ texto: c.impacto.titular, x: a.x, ancho: a.ancho, formato, lineasMax: 2 }),
        16 * k,
      );
      p.poner(
        bloque({
          lineas: [c.impacto.bajada],
          x: a.x,
          y: 0,
          familia: 'Source Sans 3',
          cuerpo: 30 * k,
          relleno: color.terracotaClaro,
        }),
        30 * k,
      );
      p.ponerSvg(regla({ x: a.x, y: 0, ancho: a.ancho }), 1, 30 * k);
      p.poner(
        titular({
          texto: c.impacto.dato,
          x: a.x,
          ancho: a.ancho,
          formato,
          cuerpoMax: 56 * k,
          lineasMax: 1,
        }),
        30 * k,
      );
      p.poner(
        capsulas({ x: a.x, y: 0, items: c.impacto.capsulas, anchoMax: a.ancho, cuerpo: 21 * k }),
      );
    },
  });
}

/** 02 · Beneficios — precio, arriendo garantizado, entrega y bono pie. */
export async function beneficios(ctx) {
  const { p: proyecto, c, formato, a, k } = ctx;
  const elegida =
    c.beneficios.foto ?? (proyecto.imagenes.arquitectura[0] ?? proyecto.imagenes.fachada).archivo;
  return fotoArribaTextoAbajo({
    ctx,
    archivo: elegida,
    construir(p) {
      p.poner(rotulo({ x: a.x, y: 0, texto: c.beneficios.rotulo, cuerpo: 20 * k }), 18 * k);
      p.poner(
        titular({
          texto: c.beneficios.titular,
          x: a.x,
          ancho: a.ancho,
          formato,
          cuerpoMax: BASE_TITULAR[formato] * 0.72,
          lineasMax: 2,
        }),
        46 * k,
      );
      p.poner(
        rejillaFichas({
          x: a.x,
          y: 0,
          ancho: a.ancho,
          items: proyecto.beneficios.map((b) => ({ rotulo: b.rotulo, valor: b.valor, nota: b.nota })),
          cuerpoValor: 46 * k,
          huecoFila: 40 * k,
        }),
      );
    },
  });
}

/** 04 · Ubicación — entorno, conectividad y servicios. */
export async function ubicacion(ctx) {
  const { p: proyecto, c, formato, a, k } = ctx;
  const entorno =
    c.ubicacion.foto ?? (proyecto.imagenes.entorno[0] ?? proyecto.imagenes.arquitectura[0]).archivo;
  const cuantos = formato === 'cuadrado' ? 3 : 5;
  return fotoArribaTextoAbajo({
    ctx,
    archivo: entorno,
    construir(p) {
      p.poner(rotulo({ x: a.x, y: 0, texto: c.ubicacion.rotulo, cuerpo: 20 * k }), 18 * k);
      p.poner(
        titular({
          texto: c.ubicacion.titular,
          x: a.x,
          ancho: a.ancho,
          formato,
          cuerpoMax: BASE_TITULAR[formato] * 0.8,
          lineasMax: 2,
        }),
        32 * k,
      );
      p.poner(
        lista({
          x: a.x,
          y: 0,
          items: c.ubicacion.items.slice(0, cuantos),
          ancho: a.ancho,
          cuerpo: 25 * k,
          hueco: 14 * k,
        }),
      );
    },
  });
}

/** 03 · Arquitectura — interiores y espacios comunes. */
export async function arquitectura(ctx) {
  const { p: proyecto, c, formato, a, k, foto, descargo } = ctx;
  const partes = [abrir(formato)];

  const cabecera = pila();
  cabecera.poner(rotulo({ x: a.x, y: 0, texto: c.arquitectura.rotulo, cuerpo: 20 * k }), 18 * k);
  cabecera.poner(
    titular({
      texto: c.arquitectura.titular,
      x: a.x,
      ancho: a.ancho,
      formato,
      cuerpoMax: BASE_TITULAR[formato] * 0.78,
      lineasMax: 2,
    }),
  );
  partes.push(cabecera.soltar(a.y));

  const cuantos = formato === 'cuadrado' ? 2 : formato === 'vertical' ? 3 : 5;
  const l = lista({
    x: a.x,
    y: 0,
    items: c.arquitectura.items.slice(0, cuantos),
    ancho: a.ancho,
    cuerpo: 24 * k,
    hueco: 13 * k,
  });

  const limite = limiteContenido(formato);
  const yMosaico = a.y + cabecera.alto + 40 * k;
  const yLista = limite - l.alto;
  const hueco = 16;
  const filas = formato === 'cuadrado' ? 1 : 2;
  const disponible = yLista - 36 * k - yMosaico - hueco * filas;
  // La grande se lleva algo menos de la mitad y las chicas reparten el resto.
  const hGrande = Math.round(disponible * (filas === 1 ? 0.62 : 0.42));
  const hChica = Math.round((disponible - hGrande) / filas);

  let y = yMosaico;
  const elegidas = (c.arquitectura.fotos ?? proyecto.imagenes.arquitectura.map((i) => i.archivo))
    .slice(0, 1 + 2 * filas)
    .map((archivo) => ({ archivo }));
  const grande = await foto(elegidas[0].archivo, a.ancho, hGrande);
  partes.push(imagen({ href: grande, x: a.x, y, ancho: a.ancho, alto: hGrande, radio: 14, id: 'arq0' }));
  y += hGrande + hueco;

  const anchoChica = (a.ancho - hueco) / 2;
  for (let fila = 0; fila < filas; fila += 1) {
    for (let col = 0; col < 2; col += 1) {
      const idx = 1 + fila * 2 + col;
      if (!elegidas[idx]) continue;
      const href = await foto(elegidas[idx].archivo, anchoChica, hChica);
      partes.push(
        imagen({
          href,
          x: a.x + col * (anchoChica + hueco),
          y,
          ancho: anchoChica,
          alto: hChica,
          radio: 14,
          id: `arq${idx}`,
        }),
      );
    }
    y += hChica + hueco;
  }

  partes.push(`<g transform="translate(0 ${r(yLista)})">${l.svg}</g>`);
  partes.push(pie({ formato, descargo }));
  partes.push(cerrar());
  return partes.join('\n');
}

/** 05 · Inversión — el argumento patrimonial. */
export async function inversion(ctx) {
  const { p: proyecto, c, formato, a, k, foto, descargo } = ctx;
  const partes = [abrir(formato, color.petroleo900)];

  const p = pila();
  p.ponerSvg(filete({ x: a.x, y: 0, ancho: 76, alto: 5 }), 5, 26 * k);
  p.poner(rotulo({ x: a.x, y: 0, texto: c.inversion.rotulo, cuerpo: 20 * k }), 22 * k);
  p.poner(
    titular({
      texto: c.inversion.titular,
      x: a.x,
      ancho: a.ancho,
      formato,
      cuerpoMax: BASE_TITULAR[formato] * 0.88,
      lineasMax: 3,
    }),
    28 * k,
  );
  p.poner(
    cuerpoTexto({
      texto: c.inversion.cuerpo,
      x: a.x,
      ancho: a.ancho,
      cuerpo: 27 * k,
      lineasMax: formato === 'cuadrado' ? 5 : 7,
    }),
    36 * k,
  );
  p.ponerSvg(regla({ x: a.x, y: 0, ancho: a.ancho }), 1, 28 * k);

  const cuerpoRot = 17 * k;
  const cuerpoVal = 40 * k;
  const anchoCol = a.ancho / c.inversion.datos.length;
  const datos = c.inversion.datos
    .map((d, i) => {
      const x = a.x + i * anchoCol;
      return `<text x="${r(x)}" y="${r(cuerpoRot)}" font-family="Montserrat Medium" font-size="${r(cuerpoRot)}" letter-spacing="${r(cuerpoRot * 0.2, 3)}" fill="${color.terracotaClaro}">${esc(d.rotulo.toUpperCase())}</text>
        <text x="${r(x)}" y="${r(cuerpoRot + cuerpoVal * 1.18)}" font-family="Montserrat Bold" font-size="${r(cuerpoVal)}" fill="${color.blanco}">${esc(d.valor)}</text>`;
    })
    .join('\n');
  p.ponerSvg(datos, cuerpoRot + cuerpoVal * 1.18, 42 * k);

  // La foto ocupa lo que sobra, y nunca más: si la estiramos hasta un mínimo
  // fijo, en 9:16 termina debajo del logotipo del pie.
  const yFoto = a.y + p.alto;
  const hFoto = Math.round(limiteContenido(formato) - yFoto);

  partes.push(p.soltar(a.y));
  if (hFoto >= 170) {
    const elegida = c.inversion.foto ?? proyecto.imagenes.arquitectura[0].archivo;
    const href = await foto(elegida, a.ancho, hFoto);
    partes.push(imagen({ href, x: a.x, y: yFoto, ancho: a.ancho, alto: hFoto, radio: 14, id: 'inv' }));
  }
  partes.push(pie({ formato, descargo }));
  partes.push(cerrar());
  return partes.join('\n');
}

/** 06 · Conversión — la invitación a pedir información. */
export async function conversion(ctx) {
  const { p: proyecto, c, formato, f, a, k, foto, campana, descargo } = ctx;
  const elegida =
    c.conversion.foto ?? (proyecto.imagenes.fachada ?? proyecto.imagenes.arquitectura[0]).archivo;

  const construir = (pl) => {
    pl.poner(rotulo({ x: a.x, y: 0, texto: c.conversion.rotulo, cuerpo: 20 * k }), 22 * k);
    pl.poner(
      titular({
        texto: c.conversion.titular,
        x: a.x,
        ancho: a.ancho,
        formato,
        cuerpoMax: BASE_TITULAR[formato] * 0.84,
        lineasMax: 3,
      }),
      26 * k,
    );
    pl.poner(
      cuerpoTexto({ texto: c.conversion.cuerpo, x: a.x, ancho: a.ancho, cuerpo: 27 * k, lineasMax: 5 }),
      40 * k,
    );
    pl.poner(boton({ x: a.x, y: 0, texto: c.conversion.boton ?? campana.cta, cuerpo: 29 * k }));
  };

  // A sangre solo si la foto da el tamaño. Si no, la misma pieza se arma con
  // banda arriba sobre el azul: antes que agrandar una foto, se cambia la
  // composición.
  if (!cubreElLienzo(proyecto, elegida, f)) {
    return fotoArribaTextoAbajo({ ctx, archivo: elegida, construir });
  }

  const href = await foto(elegida, f.ancho, f.alto, { posicion: 'centre' });
  const partes = [
    abrir(formato),
    imagen({ href, x: 0, y: 0, ancho: f.ancho, alto: f.alto, id: 'conv' }),
    `<rect width="${f.ancho}" height="${f.alto}" fill="${color.petroleo900}" opacity="0.58"/>`,
    velo({ x: 0, y: f.alto * 0.28, ancho: f.ancho, alto: f.alto * 0.72, hasta: 0.94, id: 'velConv' }),
  ];

  const pl = pila();
  construir(pl);
  // Se apoya en el pie, no en el borde: respira igual en los tres formatos.
  partes.push(pl.soltar(limiteContenido(formato) - pl.alto));
  partes.push(pie({ formato, descargo }));
  partes.push(cerrar());
  return partes.join('\n');
}

export const PIEZAS = [
  { id: 'impacto', numero: '01', nombre: 'Impacto', dibujar: impacto },
  { id: 'beneficios', numero: '02', nombre: 'Beneficios', dibujar: beneficios },
  { id: 'arquitectura', numero: '03', nombre: 'Arquitectura', dibujar: arquitectura },
  { id: 'ubicacion', numero: '04', nombre: 'Ubicacion', dibujar: ubicacion },
  { id: 'inversion', numero: '05', nombre: 'Inversion', dibujar: inversion },
  { id: 'conversion', numero: '06', nombre: 'Conversion', dibujar: conversion },
];
