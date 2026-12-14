// Estados, canales y enlaces de la agenda de leads. Van aparte de
// agenda-leads.ts para que la agenda, que corre en el navegador, no arrastre
// el acceso a la base.

export const ESTADOS_LEAD = [
  { value: 'pendiente', label: 'Por contactar' },
  { value: 'contactado', label: 'Contactado' },
  { value: 'agendado', label: 'Visita agendada' },
  { value: 'descartado', label: 'Descartado' },
] as const;

export type EstadoLead = (typeof ESTADOS_LEAD)[number]['value'];

export const esEstadoLead = (v: unknown): v is EstadoLead => ESTADOS_LEAD.some((e) => e.value === v);
export const nombreEstadoLead = (estado: string) => ESTADOS_LEAD.find((e) => e.value === estado)?.label ?? estado;

/** Un lead sigue abierto mientras no tenga visita agendada ni esté descartado. */
export const leadAbierto = (estado: string) => estado === 'pendiente' || estado === 'contactado';

export const CANALES_LEAD = [
  { value: 'marketplace', label: 'Marketplace' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'telefono', label: 'Teléfono' },
  { value: 'otro', label: 'Otro' },
] as const;

export type CanalLead = (typeof CANALES_LEAD)[number]['value'];

export const esCanalLead = (v: unknown): v is CanalLead => CANALES_LEAD.some((c) => c.value === v);
export const nombreCanalLead = (canal: string) => CANALES_LEAD.find((c) => c.value === canal)?.label ?? canal;

/**
 * El número para wa.me: solo dígitos y con el 56 de Chile. Un celular se
 * escribe de mil formas («926169926», «+56 9 5730 6550», «9 4001 2319»), y
 * wa.me necesita el número completo. Devuelve null si no parece un número.
 */
export function numeroWhatsApp(telefono: string): string | null {
  const digitos = telefono.replace(/\D/g, '');
  if (/^569\d{8}$/.test(digitos)) return digitos;
  if (/^9\d{8}$/.test(digitos)) return '56' + digitos;
  return digitos.length >= 8 && digitos.length <= 15 ? digitos : null;
}
