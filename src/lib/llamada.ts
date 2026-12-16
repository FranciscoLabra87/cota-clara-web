// El formulario genérico «Te llamamos» (/te-llamamos): cuatro preguntas para
// que un ejecutivo de Cota Clara llame a la persona. Entra por /api/contacto
// como una consulta (la variante no se toca: cambiar el CHECK de
// `solicitudes` obliga a reconstruir la tabla) con `oferta: 'llamada'`, y el
// servidor arma el motivo con estas listas cerradas.
//
// Puro, sin Next ni base: lo usan igual el formulario, la ruta y los correos.

import { COMUNAS_PROPIETARIO, OTRA_COMUNA } from './propietarios';

/** Lo que manda el formulario en `oferta`. */
export const OFERTA_LLAMADA = 'llamada';

/** Qué necesita. Viaja en `motivo` y se guarda como «Llamada · Arriendo». */
export const OPERACIONES_LLAMADA = ['Compra o venta', 'Arriendo', 'Canje', 'Tasación'] as const;

/** Residencial o comercial. Viaja y se guarda en `tipo`. */
export const SEGMENTOS_LLAMADA = ['Residencial', 'Comercial'] as const;

/** Las comunas son las de la landing de propietarios, con la misma salida para el resto. */
export const COMUNAS_LLAMADA = [...COMUNAS_PROPIETARIO, OTRA_COMUNA] as const;

const PREFIJO = 'Llamada · ';

export type RespuestasLlamada = { operacion: string; segmento: string; comuna: string; telefono: string };
export type ErroresLlamada = Partial<Record<keyof RespuestasLlamada, string>>;

const en = (lista: readonly string[], valor: string) => lista.includes(valor);

/** Lo propio de este formulario. Nombre, correo y autorización los revisa lo común. */
export function validarLlamada(r: RespuestasLlamada): ErroresLlamada {
  const e: ErroresLlamada = {};
  if (!en(OPERACIONES_LLAMADA, r.operacion)) e.operacion = 'Elige qué necesitas.';
  if (!en(SEGMENTOS_LLAMADA, r.segmento)) e.segmento = 'Elige si es residencial o comercial.';
  if (!en(COMUNAS_LLAMADA, r.comuna)) e.comuna = 'Elige la comuna.';
  if (r.telefono.replace(/\D/g, '').length < 8) e.telefono = 'Escribe un teléfono para llamarte, con al menos 8 dígitos.';
  return e;
}

/** El motivo que se guarda: «Llamada · Arriendo». Solo con una operación ya validada. */
export const motivoLlamada = (operacion: string) => `${PREFIJO}${operacion}`;

/** Si la solicitud vino de «Te llamamos». */
export const esLlamada = (lead: { variante: string; motivo: string }) =>
  lead.variante === 'contacto' && lead.motivo.startsWith(PREFIJO);

/** «Arriendo» a partir de «Llamada · Arriendo». */
export const operacionDeLlamada = (motivo: string) => (motivo.startsWith(PREFIJO) ? motivo.slice(PREFIJO.length) : motivo);
