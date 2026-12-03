// El código del broker, sin acceso a la base: lo usa el servidor para
// resolverlo y el formulario del sitio, que corre en el navegador, para
// leerlo de la URL. Mismo motivo que crm-etapas.ts.

/** Letras y números, sin los pares que se confunden al dictar (O/0, I/1). */
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const LARGO_CODIGO = 8;

/** El parámetro del enlace de difusión: /propiedades/<slug>?b=CODIGO */
export const PARAM_BROKER = 'b';

/** Normaliza lo que venga de una URL: mayúsculas y solo el alfabeto del código. */
export function normalizarCodigoBroker(valor: unknown): string {
  if (typeof valor !== 'string') return '';
  const limpio = valor
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return limpio.length === LARGO_CODIGO ? limpio : '';
}

/** Un código al azar. Con 32^8 combinaciones, adivinarlo no sirve de nada. */
export function generarCodigoBroker(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(LARGO_CODIGO));
  return Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]).join('');
}
