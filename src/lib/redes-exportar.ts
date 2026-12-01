import { nombreTipo, tituloPropiedad, type Propiedad } from '@/data/properties';
import { site } from '@/data/site';
import { captionPropiedad, fotosParaRed, nombreRed, nombreTono, type OpcionesCaption } from './redes-caption';

/**
 * La cartera entera convertida en una planilla: una fila por propiedad, con su
 * texto, sus fotos y lo que haya que revisar. Puro, sin Next ni base, para que
 * la descarga del panel use el mismo armado que cualquier otra salida.
 *
 * El separador es `;` y va con BOM porque Excel en español abre así el UTF-8;
 * con coma parte las cifras chilenas en dos columnas.
 */

const SEPARADOR = ';';
const BOM = '﻿';

export const COLUMNAS = [
  'Código', 'Título', 'Comuna', 'Tipo', 'Operación', 'Red', 'Tono',
  'Caracteres', 'Tope', 'Se pasa', 'Fotos', 'Alertas', 'Texto', 'Hashtags', 'URLs de las fotos',
] as const;

export type FilaExportada = { propiedadId: number; celdas: string[] };

/** Lo que hay que mirar antes de publicar, contado sobre toda la cartera. */
export type ResumenExportacion = {
  total: number;
  excedenTope: number;
  sinFotosSuficientes: number;
  conAlertas: number;
};

export type PropiedadExportable = Propiedad & { id: number };

const absoluta = (ruta: string) => (ruta.startsWith('http') ? ruta : `${site.url}${ruta}`);

/** Una celda de CSV: las comillas se duplican y todo va entre comillas. */
export function celda(valor: string): string {
  return `"${valor.replace(/"/g, '""')}"`;
}

export function filaDePropiedad(p: PropiedadExportable, opciones: OpcionesCaption): FilaExportada {
  const caption = captionPropiedad(p, opciones);
  const fotos = fotosParaRed(p, opciones.red);
  const alertas = caption.avisos.filter((a) => a.nivel === 'alerta').map((a) => a.texto);

  return {
    propiedadId: p.id,
    celdas: [
      `CC-${p.id}`,
      tituloPropiedad(p),
      p.comuna,
      nombreTipo(p.tipo),
      p.operacion === 'venta' ? 'Venta' : 'Arriendo',
      nombreRed(opciones.red),
      nombreTono(opciones.tono),
      String(caption.largo),
      String(caption.limite),
      caption.excede ? 'Sí' : 'No',
      String(fotos.length),
      alertas.join(' | '),
      caption.texto,
      caption.hashtags.join(' '),
      fotos.map(absoluta).join(' '),
    ],
  };
}

export function resumenExportacion(propiedades: PropiedadExportable[], opciones: OpcionesCaption): ResumenExportacion {
  let excedenTope = 0;
  let sinFotosSuficientes = 0;
  let conAlertas = 0;

  for (const p of propiedades) {
    const caption = captionPropiedad(p, opciones);
    const alertas = caption.avisos.filter((a) => a.nivel === 'alerta');
    if (caption.excede) excedenTope += 1;
    if (alertas.some((a) => a.texto.includes('necesita al menos'))) sinFotosSuficientes += 1;
    if (alertas.length) conAlertas += 1;
  }

  return { total: propiedades.length, excedenTope, sinFotosSuficientes, conAlertas };
}

/** La planilla completa, lista para guardar como .csv y abrir en Excel. */
export function csvDeCartera(propiedades: PropiedadExportable[], opciones: OpcionesCaption): string {
  const lineas = [COLUMNAS.map(celda).join(SEPARADOR)];
  for (const p of propiedades) {
    lineas.push(filaDePropiedad(p, opciones).celdas.map(celda).join(SEPARADOR));
  }
  return BOM + lineas.join('\r\n') + '\r\n';
}

/** El nombre del archivo que se descarga, con la red y la fecha del día. */
export function nombreArchivo(opciones: OpcionesCaption, hoy = new Date()): string {
  const fecha = hoy.toISOString().slice(0, 10);
  return `cota-clara-${opciones.red}-${opciones.tono}-${fecha}.csv`;
}
