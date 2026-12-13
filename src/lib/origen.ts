/**
 * De dónde llegó la persona que llena un formulario del sitio. Se arma en el
 * navegador con la primera página que abrió en la pestaña (los utm_* del
 * anuncio, si trae fbclid o gclid, y el sitio que la mandó) y viaja con la
 * solicitud. Puro, sin imports: lo usan el formulario, el servidor y el
 * tablero de marketing.
 *
 * No guarda nada que identifique a la persona: el fbclid y el gclid se anotan
 * solo como «vino de un clic en un anuncio», sin su valor.
 */

const CLAVES = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ref', 'entrada'] as const;
const MAX_VALOR = 100;

const limpio = (v: string) => v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_VALOR);

/** Lo que se anota de la página de entrada y de quien la mandó. */
export function armarOrigen(url: string, referente: string, hostPropio = ''): string {
  let entrada: URL;
  try {
    entrada = new URL(url);
  } catch {
    return '';
  }
  const datos = new URLSearchParams();
  for (const clave of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const) {
    const v = entrada.searchParams.get(clave);
    if (v) datos.set(clave, limpio(v));
  }
  if (entrada.searchParams.has('fbclid')) datos.set('fbclid', '1');
  if (entrada.searchParams.has('gclid')) datos.set('gclid', '1');

  try {
    const ref = new URL(referente);
    const propio = (hostPropio || entrada.hostname).replace(/^www\./, '');
    if (ref.hostname.replace(/^www\./, '') !== propio) datos.set('ref', limpio(ref.hostname));
  } catch {
    // Sin referente: entró directo, desde una app o con el enlace pegado.
  }
  datos.set('entrada', limpio(entrada.pathname));
  return datos.toString();
}

/** Lo que llega del navegador, reducido a las claves conocidas y con tope. */
export function limpiarOrigen(valor: unknown): string {
  if (typeof valor !== 'string' || !valor) return '';
  const entrada = new URLSearchParams(valor.slice(0, 1200));
  const salida = new URLSearchParams();
  for (const clave of CLAVES) {
    const v = entrada.get(clave);
    if (v) salida.set(clave, limpio(v));
  }
  return salida.toString();
}

export type Fuente =
  | 'Anuncio de Meta'
  | 'Marketplace'
  | 'Instagram'
  | 'Facebook'
  | 'Google'
  | 'WhatsApp'
  | 'Otro sitio'
  | 'Directo'
  | 'Sin dato';

/** La fuente, para agrupar en el tablero. */
export function fuenteDeOrigen(origen: string): Fuente {
  if (!origen) return 'Sin dato';
  const d = new URLSearchParams(origen);
  const fuente = (d.get('utm_source') ?? '').toLowerCase();
  const medio = (d.get('utm_medium') ?? '').toLowerCase();
  const ref = (d.get('ref') ?? '').toLowerCase();

  const pagado = /paid|cpc|ads?$|pauta|anuncio/.test(medio) || d.has('fbclid');
  const esMeta = /facebook|instagram|meta|^fb$|^ig$/.test(fuente) || /facebook\.com|instagram\.com/.test(ref);
  if (esMeta && pagado) return 'Anuncio de Meta';
  // El enlace que se pega en los chats de Marketplace lleva utm_source=marketplace.
  if (fuente.includes('marketplace')) return 'Marketplace';
  if (/instagram|^ig$/.test(fuente) || ref.includes('instagram.com')) return 'Instagram';
  if (/facebook|^fb$/.test(fuente) || ref.includes('facebook.com')) return 'Facebook';
  if (/google/.test(fuente) || d.has('gclid') || /(^|\.)google\./.test(ref)) return 'Google';
  if (/whatsapp|^wa$/.test(fuente) || /whatsapp|wa\.me/.test(ref)) return 'WhatsApp';
  if (fuente || ref) return 'Otro sitio';
  return 'Directo';
}

/** La campaña, si el enlace la traía. */
export const campanaDeOrigen = (origen: string) => new URLSearchParams(origen).get('utm_campaign') ?? '';
