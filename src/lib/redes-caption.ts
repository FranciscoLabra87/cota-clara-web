import { nombreTipo, tituloPropiedad, ubicacionPublicaSoloComuna, type Propiedad } from '@/data/properties';
import { site } from '@/data/site';
import { formatMonto, formatNumero, formatPrecio } from './format';
import { enlaceRequisitos, llevaRequisitos } from './requisitos';

/**
 * Qué texto lleva una propiedad cuando se publica en redes. Vive aparte del
 * envío a Meta porque la vista previa del panel corre en el navegador y
 * necesita exactamente lo mismo: sin imports de Next, de Cloudflare ni de la
 * base, igual que `ficha-comercial-contenido.ts`.
 *
 * La regla de fondo: la descripción de los avisos importados está escrita en la
 * voz de otra corredora. Acá el texto se arma desde los datos de la ficha; el
 * resumen original se usa solo con el tono 'aviso', y ese tono lo advierte.
 */

export const redes = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
] as const;

export type Red = (typeof redes)[number]['value'];

export type LimiteRed = {
  /** Tope de caracteres del texto, hashtags incluidos. */
  caption: number;
  hashtags: number;
  fotosMin: number;
  fotosMax: number;
  /** Instagram no hace clicable ningún enlace del texto: ahí el cierre cambia. */
  enlaceClicable: boolean;
};

export const LIMITES: Record<Red, LimiteRed> = {
  instagram: { caption: 2200, hashtags: 30, fotosMin: 2, fotosMax: 10, enlaceClicable: false },
  facebook: { caption: 5000, hashtags: 10, fotosMin: 1, fotosMax: 10, enlaceClicable: true },
};

export const tonos = [
  { value: 'tecnico', label: 'Técnico', ayuda: 'Solo datos verificables, en la voz de Cota Clara.' },
  { value: 'editorial', label: 'Editorial', ayuda: 'Los datos más las características registradas de la propiedad.' },
  { value: 'aviso', label: 'Del aviso', ayuda: 'Reusa el resumen original. Es lo más rápido y lo menos nuestro.' },
] as const;

export type Tono = (typeof tonos)[number]['value'];

export type OpcionesCaption = {
  red: Red;
  tono: Tono;
  /** Incluir la línea de precio. Hay corredoras que lo omiten para forzar el contacto. */
  precio: boolean;
  hashtags: boolean;
};

export const opcionesPorDefecto: OpcionesCaption = { red: 'instagram', tono: 'tecnico', precio: true, hashtags: true };

export type AvisoCaption = { nivel: 'alerta' | 'dato'; texto: string };

export type Caption = {
  texto: string;
  largo: number;
  limite: number;
  excede: boolean;
  hashtags: string[];
  /** Solo para el panel: nunca viaja a la red. */
  avisos: AvisoCaption[];
};

const numero = (valor: number) => formatNumero(valor, Number.isInteger(valor) ? 0 : 2);
const plural = (cantidad: number, singular: string, muchos = `${singular}s`) =>
  `${cantidad} ${cantidad === 1 ? singular : muchos}`;

const sinAcentos = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Una palabra sola, sin tildes ni espacios: así la acepta cualquier red. */
const etiqueta = (texto: string) => {
  const limpio = sinAcentos(texto).replace(/[^A-Za-z0-9]+/g, '');
  return limpio ? `#${limpio}` : '';
};

export const nombreRed = (red: Red) => redes.find((r) => r.value === red)?.label ?? red;
export const nombreTono = (tono: Tono) => tonos.find((t) => t.value === tono)?.label ?? tono;

/**
 * Qué ubicación puede decir el texto. En oficinas, locales y kioscos es la
 * comuna y nada más: la misma regla por la que esas fichas salen del sitio sin
 * `sector`, para que otra corredora no se cuelgue del aviso.
 */
export function ubicacionCaption(p: Propiedad): string {
  if (ubicacionPublicaSoloComuna(p.tipo)) return p.comuna;
  const sector = p.sector?.trim();
  return sector ? `${sector}, ${p.comuna}` : p.comuna;
}

/** El encabezado: qué es, qué se hace con ello y dónde. */
function encabezado(p: Propiedad): string {
  const operacion = p.operacion === 'venta' ? 'en venta' : 'en arriendo';
  return `${nombreTipo(p.tipo)} ${operacion} · ${ubicacionCaption(p)}`;
}

/** Los datos que se leen de un vistazo, en el orden en que importan. */
export function datosClave(p: Propiedad): string[] {
  const partes: string[] = [];
  if (p.dormitorios > 0) partes.push(plural(p.dormitorios, 'dormitorio'));
  if (p.banos > 0) partes.push(plural(p.banos, 'baño'));
  if (p.superficieUtil > 0) partes.push(`${numero(p.superficieUtil)} m² útiles`);
  else if (p.superficieTotal > 0) partes.push(`${numero(p.superficieTotal)} m² totales`);
  if (p.terreno && p.terreno > 0) partes.push(`${numero(p.terreno)} m² de terreno`);
  if (p.piso != null && p.piso > 0) partes.push(`piso ${p.piso}`);
  if (p.estacionamientos > 0) partes.push(plural(p.estacionamientos, 'estacionamiento'));
  if (p.bodegas > 0) partes.push(plural(p.bodegas, 'bodega'));
  return partes;
}

function lineaPrecio(p: Propiedad): string {
  if (p.precio.valor <= 0) return 'Valor a consultar.';
  const valor = formatPrecio(p.precio);
  if (p.operacion === 'arriendo') {
    const mes = p.precio.periodo === 'mes' ? ' / mes' : '';
    const gastos = p.gastosComunes != null && p.gastosComunes > 0
      ? ` + ${formatMonto(p.gastosComunes)} de gastos comunes`
      : '';
    return `Arriendo ${valor}${mes}${gastos}.`;
  }
  return p.condicion === 'nuevo' && p.stock ? `Desde ${valor}.` : `Venta ${valor}.`;
}

/**
 * Cómo se pide el contacto. En Instagram ningún enlace del texto es clicable.
 *
 * Un arriendo cierra siempre llamando al formulario de requisitos para visitar
 * (regla del dueño, 13 de diciembre de 2026): así cada interesado llega con
 * su renta y su RUT antes de coordinar. Una venta no, porque ese formulario
 * pregunta por el arriendo.
 */
function cierre(p: Propiedad, red: Red): string {
  if (llevaRequisitos(p)) {
    if (LIMITES[red].enlaceClicable) {
      const formulario = enlaceRequisitos(p.slug, { fuente: red, medio: 'organic', campana: 'redes' });
      return `¿Quieres visitarla? Completa tus requisitos aquí y coordinamos la visita:\n${formulario}\n\nFicha completa: ${site.url}/propiedades/${p.slug}`;
    }
    return `¿Quieres visitarla? Completa tus requisitos en el enlace de la biografía o escríbenos por WhatsApp al ${site.telefono}.`;
  }
  if (LIMITES[red].enlaceClicable) return `Ficha completa: ${site.url}/propiedades/${p.slug}`;
  return `Escríbenos por WhatsApp al ${site.telefono} o entra por el enlace de la biografía.`;
}

export function hashtagsPropiedad(p: Propiedad, red: Red): string[] {
  const crudos = [
    'CotaClara',
    p.comuna,
    nombreTipo(p.tipo),
    p.operacion === 'venta' ? 'Venta' : 'Arriendo',
    'Santiago',
    'Propiedades',
  ];
  const vistos = new Set<string>();
  const limpios: string[] = [];
  for (const crudo of crudos) {
    const tag = etiqueta(crudo);
    const llave = tag.toLocaleLowerCase('es-CL');
    if (!tag || vistos.has(llave)) continue;
    vistos.add(llave);
    limpios.push(tag);
  }
  return limpios.slice(0, LIMITES[red].hashtags);
}

/** Las fotos que se mandan, en el orden del panel y recortadas al tope de la red. */
export function fotosParaRed(p: Propiedad, red: Red): string[] {
  return (p.imagenes ?? []).slice(0, LIMITES[red].fotosMax);
}

function avisos(p: Propiedad, opciones: OpcionesCaption, largo: number, limite: number): AvisoCaption[] {
  const lista: AvisoCaption[] = [];
  const fotos = fotosParaRed(p, opciones.red).length;
  const { fotosMin, fotosMax } = LIMITES[opciones.red];

  if (largo > limite) {
    lista.push({
      nivel: 'alerta',
      texto: `El texto se pasa por ${numero(largo - limite)} caracteres del tope de ${nombreRed(opciones.red)}.`,
    });
  }
  if (fotos < fotosMin) {
    lista.push({
      nivel: 'alerta',
      texto: `${nombreRed(opciones.red)} necesita al menos ${fotosMin} ${fotosMin === 1 ? 'foto' : 'fotos'} y esta propiedad tiene ${fotos}.`,
    });
  }
  if ((p.imagenes?.length ?? 0) > fotosMax) {
    lista.push({ nivel: 'dato', texto: `De las ${p.imagenes?.length} fotos se publican las primeras ${fotosMax}.` });
  }
  if (opciones.tono === 'aviso') {
    lista.push({
      nivel: 'alerta',
      texto: 'El texto arranca con el resumen del aviso original, escrito en la voz de otra corredora.',
    });
  }
  if (p.precio.valor <= 0 && opciones.precio) {
    lista.push({ nivel: 'dato', texto: 'La propiedad no tiene precio cargado: el texto dice «Valor a consultar».' });
  }
  if (ubicacionPublicaSoloComuna(p.tipo)) {
    lista.push({
      nivel: 'dato',
      texto: 'Por su tipo, el texto nombra solo la comuna. Revisa que las fotos tampoco muestren la dirección.',
    });
    // El filtro de `sector` no alcanza al título, que se escribe a mano: en los
    // avisos importados suele traer la calle («Oficina / Diagonal Paraguay»).
    const titulo = p.titulo?.trim();
    if (titulo) {
      lista.push({
        nivel: 'alerta',
        texto: `El título «${titulo}» va tal cual en la publicación. Si nombra la dirección, cámbialo antes de publicar.`,
      });
    }
  }
  return lista;
}

/** El texto completo de una publicación, listo para revisar en el panel o mandar. */
export function captionPropiedad(p: Propiedad, opciones: OpcionesCaption = opcionesPorDefecto): Caption {
  const limite = LIMITES[opciones.red].caption;
  const cabeza = encabezado(p);
  const bloques: string[] = [];

  if (opciones.tono === 'aviso' && p.resumen.trim()) bloques.push(p.resumen.trim());

  bloques.push(cabeza);

  const titulo = tituloPropiedad(p).trim();
  if (titulo && titulo !== cabeza) bloques.push(titulo);

  const datos = datosClave(p);
  if (datos.length) bloques.push(datos.join(' · '));

  if (opciones.tono === 'editorial') {
    const rasgos = [...p.caracteristicas, ...p.etiquetas].map((t) => t.trim()).filter(Boolean).slice(0, 4);
    if (rasgos.length) bloques.push(`${rasgos.join(' · ')}.`);
  }

  if (opciones.precio) bloques.push(lineaPrecio(p));

  bloques.push(cierre(p, opciones.red));

  const hashtags = opciones.hashtags ? hashtagsPropiedad(p, opciones.red) : [];
  if (hashtags.length) bloques.push(hashtags.join(' '));

  const texto = bloques.join('\n\n');
  const largo = [...texto].length;

  return { texto, largo, limite, excede: largo > limite, hashtags, avisos: avisos(p, opciones, largo, limite) };
}
