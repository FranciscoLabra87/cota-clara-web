// La landing para propietarios (/propietarios): quien tiene una propiedad
// para vender o arrendar deja sus datos y recibe una estimación de valor
// gratis. Entra por /api/contacto como una tasación más (la variante no se
// toca: cambiar el CHECK de `solicitudes` obliga a reconstruir la tabla), y lo
// que la distingue es el motivo, que arma el servidor con una lista cerrada.
//
// Puro, sin Next ni base: lo usan igual el formulario, la ruta y los correos.

/** Lo que manda el formulario de la landing en `oferta`. */
export const OFERTA_ESTIMACION = 'estimacion';

/** Lo que quiere hacer el dueño. La última es la que queda si llega otra cosa. */
export const INTENCIONES_PROPIETARIO = ['Vender', 'Arrendar', 'Aún no lo decido'] as const;

/** El plazo que promete la landing, contado desde que se confirman los datos. */
export const PLAZO_ESTIMACION = '48 horas hábiles';

const PREFIJO = 'Estimación gratis · ';

/** El motivo que se guarda: «Estimación gratis · Vender». Nunca el texto tal como vino. */
export function motivoEstimacion(intencion: string): string {
  const conocida = (INTENCIONES_PROPIETARIO as readonly string[]).includes(intencion);
  return `${PREFIJO}${conocida ? intencion : INTENCIONES_PROPIETARIO[INTENCIONES_PROPIETARIO.length - 1]}`;
}

/** Si la solicitud vino de la landing de propietarios. */
export const esEstimacion = (lead: { variante: string; motivo: string }) =>
  lead.variante === 'tasacion' && lead.motivo.startsWith(PREFIJO);

/**
 * Las comunas del formulario. Un dueño puede estar en cualquiera, así que van
 * las 32 de la provincia de Santiago más las tres del Gran Santiago que
 * quedan fuera de ella; el resto entra como «Otra comuna o región».
 */
export const COMUNAS_PROPIETARIO = [
  'Cerrillos',
  'Cerro Navia',
  'Colina',
  'Conchalí',
  'El Bosque',
  'Estación Central',
  'Huechuraba',
  'Independencia',
  'La Cisterna',
  'La Florida',
  'La Granja',
  'La Pintana',
  'La Reina',
  'Las Condes',
  'Lo Barnechea',
  'Lo Espejo',
  'Lo Prado',
  'Macul',
  'Maipú',
  'Ñuñoa',
  'Pedro Aguirre Cerda',
  'Peñalolén',
  'Providencia',
  'Pudahuel',
  'Puente Alto',
  'Quilicura',
  'Quinta Normal',
  'Recoleta',
  'Renca',
  'San Bernardo',
  'San Joaquín',
  'San Miguel',
  'San Ramón',
  'Santiago',
  'Vitacura',
] as const;

export const OTRA_COMUNA = 'Otra comuna o región';
