// Las acciones de contacto que se cuentan en una ficha, y cómo se reconoce
// cada una por el enlace que se pulsó. Va aparte de visitas.ts, sin imports,
// porque lo usa también el navegador: la ficha decide qué se pulsó y el
// servidor solo acepta lo que está en esta lista.

export const ACCIONES_CLIC = ['whatsapp', 'llamar', 'visita', 'compartir'] as const;
export type AccionClic = (typeof ACCIONES_CLIC)[number];

export const NOMBRE_ACCION: Record<AccionClic, string> = {
  whatsapp: 'WhatsApp',
  llamar: 'Llamar',
  visita: 'Solicitar visita',
  compartir: 'Compartir',
};

export const esAccionClic = (valor: unknown): valor is AccionClic =>
  typeof valor === 'string' && (ACCIONES_CLIC as readonly string[]).includes(valor);

const HOSTS_WHATSAPP = new Set(['wa.me', 'api.whatsapp.com', 'web.whatsapp.com', 'whatsapp.com', 'www.whatsapp.com']);

/**
 * Qué acción es un clic en la ficha. Manda la marca `data-clic` del elemento,
 * si la tiene (así el WhatsApp de «Compartir» no se cuenta como un mensaje al
 * equipo); si no, se mira adónde lleva el enlace: un `tel:` es llamar, wa.me
 * es WhatsApp y el formulario de `/requisitos` es solicitar la visita. Lo
 * demás no se cuenta.
 */
export function accionDeClic(href: string | null, marca: string | null, origen: string): AccionClic | null {
  if (marca) return esAccionClic(marca) ? marca : null;
  if (!href) return null;
  let url: URL;
  try {
    url = new URL(href, origen);
  } catch {
    return null;
  }
  if (url.protocol === 'tel:') return 'llamar';
  if (url.protocol === 'whatsapp:' || HOSTS_WHATSAPP.has(url.hostname)) return 'whatsapp';
  if (url.origin === new URL(origen).origin && (url.pathname === '/requisitos' || url.pathname.startsWith('/requisitos/'))) {
    return 'visita';
  }
  return null;
}
