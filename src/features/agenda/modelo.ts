export type DatosEvento = { titulo: string; fecha: string; hora: string; lugar: string; detalle: string };

export const ESTADOS_VISITA = [
  { value: 'pendiente', label: 'Por confirmar' },
  { value: 'confirmada', label: 'Confirmada' },
  { value: 'realizada', label: 'Realizada' },
  { value: 'cancelada', label: 'Cancelada' },
] as const;

export type EstadoVisita = (typeof ESTADOS_VISITA)[number]['value'];

export const nombreEstadoVisita = (estado: string) =>
  ESTADOS_VISITA.find((e) => e.value === estado)?.label ?? estado;

export const esEstadoVisita = (valor: unknown): valor is EstadoVisita =>
  ESTADOS_VISITA.some((e) => e.value === valor);

/**
 * Una fila de la agenda. `tipo` separa los eventos que escribe el equipo de las
 * visitas que reserva una persona desde la ficha: las de tipo 'visita' son las
 * únicas que traen propiedad, visitante y estado.
 */
export type EventoAgenda = DatosEvento & {
  id: number;
  tipo: 'evento' | 'visita';
  estado: EstadoVisita;
  duracion: number;
  propiedadId: number | null;
  propiedadSlug: string | null;
  interesadoId: number | null;
  visitante: string;
  rut: string;
  email: string;
  telefono: string;
};

/** Los datos del visitante que trae la reserva, ya guardados en la solicitud. */
export type Visitante = { nombre: string; rut: string; email: string; telefono: string };

const DIA_CHILE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' });
const HORA_CHILE = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Santiago',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const UN_DIA = 86_400_000;

/** La fecha y la hora de Chile ahora mismo, como las usa la agenda. */
export const ahoraEnChile = (fecha = new Date()) => ({
  fecha: DIA_CHILE.format(fecha),
  hora: HORA_CHILE.format(fecha),
});

export function inicioEnUtc({ fecha, hora }: Pick<DatosEvento, 'fecha' | 'hora'>): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hora)) return null;
  const ingreso = new Date(`${fecha}T${hora}:00Z`);
  if (Number.isNaN(ingreso.getTime()) || ingreso.toISOString().slice(0, 10) !== fecha) return null;

  // Se prueban las diferencias horarias de ambos lados del día para resolver
  // los cambios de hora. Si una hora se repite, se usa su primera ocurrencia.
  for (const muestra of [new Date(ingreso.getTime() - UN_DIA), new Date(ingreso.getTime() + UN_DIA)]) {
    const horaLocal = new Date(`${DIA_CHILE.format(muestra)}T${HORA_CHILE.format(muestra)}:00Z`);
    const diferencia = horaLocal.getTime() - muestra.getTime();
    const candidato = new Date(ingreso.getTime() - diferencia);
    if (DIA_CHILE.format(candidato) === fecha && HORA_CHILE.format(candidato) === hora) return candidato;
  }
  return null;
}

export function validarEvento(body: unknown): { ok: true; datos: DatosEvento } | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Solicitud inválida' };
  const entrada = body as Record<string, unknown>;
  const texto = (campo: keyof DatosEvento) => typeof entrada[campo] === 'string' ? entrada[campo].trim() : '';
  const datos = { titulo: texto('titulo'), fecha: texto('fecha'), hora: texto('hora'), lugar: texto('lugar'), detalle: texto('detalle') };
  if (datos.titulo.length < 2 || datos.titulo.length > 160) return { ok: false, error: 'Escribe un título de entre 2 y 160 caracteres' };
  if (!inicioEnUtc(datos)) return { ok: false, error: 'Revisa la fecha y la hora del evento en Chile' };
  if (datos.lugar.length > 240) return { ok: false, error: 'El lugar admite hasta 240 caracteres' };
  if (datos.detalle.length > 2000) return { ok: false, error: 'Los detalles admiten hasta 2000 caracteres' };
  return { ok: true, datos };
}
