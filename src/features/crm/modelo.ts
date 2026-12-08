// Tipos, opciones y validación compartidos por el navegador y el servidor.

export const ETAPAS = [
  { value: 'nuevo', label: 'Nuevo' },
  { value: 'contactado', label: 'Contactado' },
  { value: 'buscando', label: 'Buscando' },
  { value: 'agendada', label: 'Visita agendada' },
  { value: 'confirmada', label: 'Visita confirmada por teléfono' },
  { value: 'visito', label: 'Visitó' },
  { value: 'negociacion', label: 'Negociación' },
  { value: 'cerrado', label: 'Cerrado' },
  { value: 'descartado', label: 'No interesado' },
] as const;

export type Etapa = (typeof ETAPAS)[number]['value'];

export const RENTAS = [
  { value: 'sin_evaluar', label: 'Sin evaluar' },
  { value: 'cumple', label: 'Cumple con la renta' },
  { value: 'no_cumple', label: 'No cumple con la renta' },
] as const;

export type Renta = (typeof RENTAS)[number]['value'];

export const PLAZOS = [
  { value: 'sin_definir', label: 'Sin definir' },
  { value: 'inmediata', label: 'Búsqueda inmediata' },
  { value: 'tres_meses', label: 'Próximos 3 meses' },
  { value: 'seis_meses', label: 'Próximos 6 meses' },
  { value: 'proximo_ano', label: 'Próximo año' },
] as const;

export type Plazo = (typeof PLAZOS)[number]['value'];

export const VALORACIONES = [
  { value: 'sin_valorar', label: 'Sin valorar', emoji: '' },
  { value: 'grata', label: 'Grata', emoji: '🙂' },
  { value: 'neutra', label: 'Neutra', emoji: '😐' },
  { value: 'dificil', label: 'Difícil', emoji: '🙁' },
] as const;

export type Valoracion = (typeof VALORACIONES)[number]['value'];

export const SEMAFOROS = [
  { value: 'sin_evaluar', label: 'Sin evaluar' },
  { value: 'rojo', label: 'Rojo · Colabora con enojo' },
  { value: 'amarillo', label: 'Amarillo · Dispuesto con reparos' },
  { value: 'verde', label: 'Verde · Colabora con gusto' },
] as const;

export type Semaforo = (typeof SEMAFOROS)[number]['value'];

export const CANALES = [
  { value: 'manual', label: 'Registro manual' },
  { value: 'meta', label: 'Meta' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'otro', label: 'Otro' },
] as const;

export type CanalManual = (typeof CANALES)[number]['value'];
export type Canal = CanalManual | 'web';

/** Las que el equipo registra a mano. 'etapa' la anota el sistema al mover una tarjeta. */
export const TIPOS_ACTIVIDAD = [
  { value: 'llamada', label: 'Llamada' },
  { value: 'visita', label: 'Visita física' },
  { value: 'mensaje', label: 'WhatsApp o correo' },
  { value: 'nota', label: 'Nota' },
] as const;

export type TipoManual = (typeof TIPOS_ACTIVIDAD)[number]['value'];
export type TipoActividad = TipoManual | 'etapa';

export const nombreEtapa = (etapa: string) => ETAPAS.find((e) => e.value === etapa)?.label ?? etapa;
export const nombreRenta = (renta: Renta) => RENTAS.find((e) => e.value === renta)?.label ?? renta;
export const nombrePlazo = (plazo: Plazo) => PLAZOS.find((e) => e.value === plazo)?.label ?? plazo;
export const nombreValoracion = (valoracion: Valoracion) => VALORACIONES.find((e) => e.value === valoracion)?.label ?? valoracion;
export const nombreSemaforo = (semaforo: Semaforo) => SEMAFOROS.find((e) => e.value === semaforo)?.label ?? semaforo;
export const nombreCanal = (canal: Canal) =>
  canal === 'web' ? 'Sitio web' : (CANALES.find((e) => e.value === canal)?.label ?? canal);
export const nombreActividad = (tipo: string) =>
  tipo === 'etapa' ? 'Cambio de etapa' : (TIPOS_ACTIVIDAD.find((t) => t.value === tipo)?.label ?? tipo);

export const esEtapa = (v: unknown): v is Etapa => ETAPAS.some((e) => e.value === v);
export const esRenta = (v: unknown): v is Renta => RENTAS.some((e) => e.value === v);
export const esPlazo = (v: unknown): v is Plazo => PLAZOS.some((e) => e.value === v);
export const esValoracion = (v: unknown): v is Valoracion => VALORACIONES.some((e) => e.value === v);
export const esSemaforo = (v: unknown): v is Semaforo => SEMAFOROS.some((e) => e.value === v);
export const esCanalManual = (v: unknown): v is CanalManual => CANALES.some((e) => e.value === v);
export const esTipoManual = (v: unknown): v is TipoManual => TIPOS_ACTIVIDAD.some((t) => t.value === v);

export type Interesado = {
  id: number;
  propiedadId: number;
  nombre: string;
  telefono: string;
  email: string;
  perfilProfesional: string;
  renta: Renta;
  sector: string;
  plazo: Plazo;
  valoracion: Valoracion;
  semaforo: Semaforo;
  problema: string;
  diagnostico: string;
  canal: Canal;
  aceptaMarketing: boolean;
  etapa: Etapa;
  origen: 'manual' | 'formulario';
  creadoPor: number | null;
  /** UTC, como lo entrega SQLite. */
  creadoEn: string;
};

export type Actividad = {
  id: number;
  interesadoId: number;
  tipo: TipoActividad;
  detalle: string;
  usuarioNombre: string | null;
  /** UTC, como lo entrega SQLite. */
  fecha: string;
};

export type UltimoContacto = {
  tipo: TipoActividad;
  usuarioNombre: string | null;
  interesadoNombre: string;
  fecha: string;
};

export type Resumen = {
  interesados: number;
  activos: number;
  llamadas: number;
  visitas: number;
  ultimo: UltimoContacto | null;
};

// ─── Validación ───

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type DatosInteresado = {
  nombre: string;
  telefono: string;
  email?: string;
  perfilProfesional?: string;
  renta?: Renta;
  sector?: string;
  plazo?: Plazo;
  valoracion?: Valoracion;
  semaforo?: Semaforo;
  problema?: string;
  diagnostico?: string;
  canal?: CanalManual;
  aceptaMarketing?: boolean;
};

export function validarInteresado(
  body: Record<string, unknown>,
  { correoObligatorio = false } = {},
): { ok: true; datos: DatosInteresado } | { ok: false; error: string } {
  const nombre = texto(body.nombre, 120);
  if (nombre.length < 2) return { ok: false, error: 'Escribe el nombre del interesado' };
  const email = typeof body.email === 'string' ? body.email.trim() : undefined;
  if (!email && (correoObligatorio || body.aceptaMarketing === true)) {
    return { ok: false, error: 'Escribe el correo del interesado' };
  }
  if (email && (email.length > 160 || !EMAIL.test(email))) return { ok: false, error: 'El correo no es válido' };

  const { perfilProfesional, renta, sector, plazo, valoracion, semaforo, problema, diagnostico, canal, aceptaMarketing } = body;
  if (renta !== undefined && !esRenta(renta)) return { ok: false, error: 'La evaluación de renta no es válida' };
  if (plazo !== undefined && !esPlazo(plazo)) return { ok: false, error: 'El plazo de búsqueda no es válido' };
  if (valoracion !== undefined && !esValoracion(valoracion)) return { ok: false, error: 'La valoración no es válida' };
  if (semaforo !== undefined && !esSemaforo(semaforo)) return { ok: false, error: 'El semáforo no es válido' };
  if (canal !== undefined && !esCanalManual(canal)) return { ok: false, error: 'El canal de origen no es válido' };
  if (aceptaMarketing !== undefined && typeof aceptaMarketing !== 'boolean') {
    return { ok: false, error: 'La autorización para campañas no es válida' };
  }

  return {
    ok: true,
    datos: {
      nombre,
      telefono: texto(body.telefono, 40),
      email,
      perfilProfesional: perfilProfesional === undefined ? undefined : texto(perfilProfesional, 160),
      renta,
      sector: sector === undefined ? undefined : texto(sector, 160),
      plazo,
      valoracion,
      semaforo,
      problema: problema === undefined ? undefined : texto(problema, 600),
      diagnostico: diagnostico === undefined ? undefined : texto(diagnostico, 600),
      canal,
      aceptaMarketing,
    },
  };
}

export const MAX_DETALLE = 2000;
