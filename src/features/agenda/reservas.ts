// Reglas de la reserva de visitas. Puro: sin Next, sin Cloudflare y sin base,
// para que el formulario público, el panel y el servidor midan los horarios con
// el mismo código y nunca se separen.
//
// Todas las fechas son el calendario de Chile (YYYY-MM-DD) y todas las horas,
// hora de Chile (HH:MM). La conversión a UTC la hace `inicioEnUtc` del modelo,
// que es lo único que necesita saber de husos.

/** Duración de una visita, en minutos. */
export const DURACION = 30;

/**
 * Margen mínimo entre dos visitas a la misma propiedad, en minutos. Si una
 * quedó a las 10:00, las 10:30 ya están libres y son la sugerencia natural.
 */
export const MARGEN = 30;

/** Primer y último inicio posible, dentro del horario de oficina de site.ts. */
export const PRIMERA_HORA = '10:00';
export const ULTIMA_HORA = '18:00';

/** Lunes a viernes. El sábado es «con cita» y se coordina a mano, no por el sitio. */
export const DIAS_HABILES = [1, 2, 3, 4, 5];

/** Nadie reserva para dentro de un rato: el equipo necesita avisar y confirmar. */
export const ANTELACION_HORAS = 24;

/** Hasta dónde se puede reservar hacia adelante, en días. */
export const VENTANA_DIAS = 30;

/** Cuántas horas alternativas se ofrecen cuando el bloque pedido está tomado. */
export const MAX_SUGERENCIAS = 3;

const UN_DIA = 86_400_000;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export const esFecha = (valor: unknown): valor is string => typeof valor === 'string' && FECHA.test(valor);
export const esHora = (valor: unknown): valor is string => typeof valor === 'string' && HORA.test(valor);

/** HH:MM a minutos desde la medianoche. */
export function enMinutos(hora: string): number {
  const [h, m] = hora.split(':');
  return Number(h) * 60 + Number(m);
}

/** Minutos desde la medianoche a HH:MM. */
export const enHora = (minutos: number) =>
  `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

/**
 * El día de la semana de una fecha del calendario chileno (0 domingo .. 6
 * sábado). Se lee al mediodía UTC: a esa hora el día en Chile (UTC-3 o -4) es
 * el mismo, así que el desplazamiento no cambia la respuesta.
 */
export const diaSemana = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay();

export const esDiaHabil = (fecha: string) => DIAS_HABILES.includes(diaSemana(fecha));

/** Suma días a una fecha del calendario, sin husos: la aritmética es en UTC. */
export const sumarDias = (fecha: string, dias: number) =>
  new Date(new Date(`${fecha}T12:00:00Z`).getTime() + dias * UN_DIA).toISOString().slice(0, 10);

/** Los inicios posibles de un día hábil: 10:00, 10:30 … 18:00. */
export function bloquesDelDia(): string[] {
  const bloques: string[] = [];
  for (let m = enMinutos(PRIMERA_HORA); m <= enMinutos(ULTIMA_HORA); m += DURACION) bloques.push(enHora(m));
  return bloques;
}

/** Una visita o un evento ya tomado en esa fecha, para medir el choque. */
export type Tomado = { hora: string; duracion?: number };

/**
 * ¿Choca el bloque con algo ya tomado? Se mide en minutos y no comparando la
 * hora: un evento que el equipo dejó a las 10:15 también bloquea las 10:00 y
 * las 10:30, que es lo que el margen busca.
 */
export const choca = (hora: string, tomados: Tomado[]) =>
  tomados.some((t) => esHora(t.hora) && Math.abs(enMinutos(t.hora) - enMinutos(hora)) < MARGEN);

/** La hora de una fecha y hora de Chile, para comparar contra la antelación. */
export type Ahora = { fecha: string; hora: string };

/** True si ese bloque está dentro de la ventana y pasada la antelación mínima. */
export function enVentana(fecha: string, hora: string, ahora: Ahora): boolean {
  if (!esFecha(fecha) || !esHora(hora)) return false;
  if (fecha < ahora.fecha || fecha > sumarDias(ahora.fecha, VENTANA_DIAS)) return false;
  const dias = Math.round((new Date(`${fecha}T12:00:00Z`).getTime() - new Date(`${ahora.fecha}T12:00:00Z`).getTime()) / UN_DIA);
  return dias * 24 * 60 + enMinutos(hora) - enMinutos(ahora.hora) >= ANTELACION_HORAS * 60;
}

export type DiaDisponible = { fecha: string; bloques: string[] };

/**
 * Los días con sus bloques libres, desde el primero reservable y hasta la
 * ventana. `tomados` agrupa por fecha lo que ya hay en esa propiedad.
 */
export function disponibilidad(ahora: Ahora, tomados: Record<string, Tomado[]>): DiaDisponible[] {
  const dias: DiaDisponible[] = [];
  const bloques = bloquesDelDia();
  for (let i = 0; i <= VENTANA_DIAS; i += 1) {
    const fecha = sumarDias(ahora.fecha, i);
    if (!esDiaHabil(fecha)) continue;
    const ocupados = tomados[fecha] ?? [];
    const libres = bloques.filter((hora) => enVentana(fecha, hora, ahora) && !choca(hora, ocupados));
    if (libres.length) dias.push({ fecha, bloques: libres });
  }
  return dias;
}

/** True si ese bloque exacto se puede reservar. */
export const bloqueLibre = (fecha: string, hora: string, ahora: Ahora, tomados: Tomado[]) =>
  esDiaHabil(fecha) && bloquesDelDia().includes(hora) && enVentana(fecha, hora, ahora) && !choca(hora, tomados);

export type Sugerencia = { fecha: string; hora: string };

/**
 * Las alternativas más cercanas a lo que se pidió: primero el mismo día,
 * ordenadas por distancia a la hora pedida (y la posterior antes que la
 * anterior cuando empatan, que es lo que se ofrece al teléfono), después los
 * días siguientes desde su primer bloque.
 */
export function sugerencias(pedido: Sugerencia, dias: DiaDisponible[]): Sugerencia[] {
  const mismoDia = dias.find((d) => d.fecha === pedido.fecha);
  const minutos = esHora(pedido.hora) ? enMinutos(pedido.hora) : enMinutos(PRIMERA_HORA);
  const cercanas = [...(mismoDia?.bloques ?? [])]
    .sort((a, b) => {
      const da = Math.abs(enMinutos(a) - minutos);
      const db = Math.abs(enMinutos(b) - minutos);
      return da === db ? enMinutos(b) - enMinutos(a) : da - db;
    })
    .map((hora) => ({ fecha: pedido.fecha, hora }));

  const otros = dias
    .filter((d) => d.fecha > pedido.fecha)
    .map((d) => ({ fecha: d.fecha, hora: d.bloques[0] }));

  return [...cercanas, ...otros].slice(0, MAX_SUGERENCIAS);
}
