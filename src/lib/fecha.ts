const FORMATO = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short' });
const FECHA_CHILE = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' });
const FECHA_PUBLICA = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', dateStyle: 'long' });

/** Fecha actual en Chile continental, en formato YYYY-MM-DD. */
export const hoyEnChile = () => FECHA_CHILE.format(new Date());

export function fechaCalendario(valor: string | undefined): Date | null {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor ? fecha : null;
}

/** Interpreta una fecha de calendario sin desplazarla al día anterior por la zona horaria. */
export function fechaPublica(valor: string | undefined): string | null {
  const fecha = fechaCalendario(valor);
  return fecha ? FECHA_PUBLICA.format(fecha) : null;
}

/**
 * SQLite entrega la hora en UTC y sin zona ('2026-11-12 23:40:05'). Se pasa a
 * hora de Chile en el servidor: si la armara el navegador, dependería de la
 * zona del computador de quien mira y el HTML del servidor no calzaría.
 */
export const horaDeChile = (utc: string) => FORMATO.format(new Date(`${utc.replace(' ', 'T')}Z`));
