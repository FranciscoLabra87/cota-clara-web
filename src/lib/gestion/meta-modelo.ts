export const ZONA_META = 'America/Santiago';
export const MAX_FOTOS_META = 10;
export const MAX_TEXTO_META = 10_000;

export const plataformasMeta = ['facebook', 'instagram'] as const;
export const formatosMeta = ['texto', 'enlace', 'foto', 'carrusel'] as const;
export type PlataformaMeta = typeof plataformasMeta[number];
export type FormatoMeta = typeof formatosMeta[number];
export type EstadoMeta = 'BORRADOR' | 'PROGRAMADA' | 'CANCELADA' | 'ENSAYADA' | 'REQUIERE_REVISION';

export const nombresMeta: Record<PlataformaMeta, string> = { facebook: 'Facebook', instagram: 'Instagram' };
export const nombresFormatosMeta: Record<FormatoMeta, string> = { texto: 'Texto', enlace: 'Enlace', foto: 'Foto', carrusel: 'Carrusel' };
export const nombresEstadosMeta: Record<EstadoMeta, string> = {
  BORRADOR: 'Borrador', PROGRAMADA: 'Ensayo programado', CANCELADA: 'Ensayo cancelado',
  ENSAYADA: 'Ensayo realizado', REQUIERE_REVISION: 'Ensayo por revisar',
};

export type BorradorMeta = {
  titulo: string;
  texto: string;
  formato: FormatoMeta;
  propiedadId: number | null;
  enlace: string | null;
  fotoIds: number[];
  plataformas: PlataformaMeta[];
};

export type FotoMeta = { id: number; url: string; alt: string };
export type PropiedadMeta = { id: number; titulo: string; resumen: string; enlace: string | null };
export type DestinoMeta = {
  plataforma: PlataformaMeta;
  estado: EstadoMeta;
  programadaUtc: string | null;
  ensayadaEn: string | null;
  motivoRevision: string | null;
};
export type ContenidoMeta = Omit<BorradorMeta, 'fotoIds' | 'plataformas'> & {
  id: string;
  revision: number;
  propiedadTitulo: string | null;
  autorId: number | null;
  autor: string | null;
  actualizadoEn: string;
  fotos: (FotoMeta | null)[];
  destinos: DestinoMeta[];
};

export function esIdMeta(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(valor);
}

export function esPlataformaMeta(valor: unknown): valor is PlataformaMeta {
  return plataformasMeta.some((plataforma) => plataforma === valor);
}

export function esFormatoMeta(valor: unknown): valor is FormatoMeta {
  return formatosMeta.some((formato) => formato === valor);
}

export function esEnteroPositivoMeta(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor > 0;
}

export function enlaceMeta(valor: string): string | null {
  if (!valor || valor.length > 2048) return null;
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}

export function validarEnsayoMeta(
  contenido: Pick<ContenidoMeta, 'formato' | 'texto' | 'enlace' | 'fotos'>,
  plataforma: PlataformaMeta,
): string | null {
  if (contenido.fotos.some((foto) => foto === null)) return 'Reemplaza las fotos que ya no están en el inventario.';
  if (contenido.formato === 'foto' && contenido.fotos.length !== 1) return 'Selecciona una foto para este formato.';
  if (contenido.formato === 'carrusel' && contenido.fotos.length < 2) return 'Selecciona al menos dos fotos para el carrusel.';
  if (contenido.formato === 'texto' || contenido.formato === 'enlace') {
    if (plataforma === 'instagram') return 'Selecciona una foto o carrusel para ensayar en Instagram.';
    if (contenido.formato === 'texto' && !contenido.texto.trim()) return 'Escribe el texto de la publicación.';
    if (contenido.formato === 'enlace' && !contenido.enlace) return 'Agrega el enlace que quieres compartir.';
  }
  return null;
}

const RANGO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_HORA_CHILE = new Intl.DateTimeFormat('sv-SE', {
  timeZone: ZONA_META,
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const HORA_EDITORIAL = new Intl.DateTimeFormat('es-CL', {
  timeZone: ZONA_META, dateStyle: 'medium', timeStyle: 'short',
});
const UN_DIA_MS = 86_400_000;

function fechaLocal(utc: number | Date): string {
  return FORMATO_HORA_CHILE.format(utc).replace(' ', 'T');
}

export function diaEditorialMeta(utc: string | Date = new Date()): string {
  return fechaLocal(new Date(utc)).slice(0, 10);
}

export function mostrarFechaMeta(utc: string): string {
  return HORA_EDITORIAL.format(new Date(utc));
}

export function fechaEditorialValida(fecha: string): boolean {
  if (!RANGO_FECHA.test(fecha)) return false;
  const utc = new Date(`${fecha}T00:00:00Z`);
  return Number.isFinite(utc.getTime()) && utc.toISOString().slice(0, 10) === fecha;
}

/** Devuelve cero, uno o dos instantes al resolver la hora local durante un cambio de horario. */
export function instantesMeta(horaLocal: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(horaLocal) || !fechaEditorialValida(horaLocal.slice(0, 10))) return [];
  const base = Date.parse(`${horaLocal}:00Z`);
  if (!Number.isFinite(base)) return [];
  const muestras = [base - UN_DIA_MS, base, base + UN_DIA_MS];
  const candidatos = muestras.map((muestra) => base - (Date.parse(`${fechaLocal(muestra)}:00Z`) - muestra));
  return [...new Set(candidatos)].filter((utc) => fechaLocal(utc) === horaLocal).sort((a, b) => a - b)
    .map((utc) => new Date(utc).toISOString());
}

export function moverDiaEditorial(fecha: string, dias: number): string {
  const utc = new Date(`${fecha}T12:00:00Z`);
  utc.setUTCDate(utc.getUTCDate() + dias);
  return utc.toISOString().slice(0, 10);
}

export function mueveMesEditorial(fecha: string, meses: number): string {
  const utc = new Date(`${fecha.slice(0, 7)}-01T12:00:00Z`);
  utc.setUTCMonth(utc.getUTCMonth() + meses);
  return utc.toISOString().slice(0, 10);
}

export function lunesEditorial(fecha: string): string {
  const utc = new Date(`${fecha}T12:00:00Z`);
  return moverDiaEditorial(fecha, -((utc.getUTCDay() + 6) % 7));
}
