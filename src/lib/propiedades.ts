import type { Condicion, Operacion, Propiedad, PropiedadResumen, ResumenStock, TipoPropiedad } from '@/data/properties';
import { obtenerDB } from './db';
import { resumenesStock } from './unidades';

// Inventario en D1. El sitio público solo ve las PUBLICADA; el panel ve todo.

export type Estado = 'BORRADOR' | 'PUBLICADA';

/** Lo que ve el panel: la propiedad más su id y su estado. */
export type PropiedadAdmin = Propiedad & { id: number; estado: Estado };

type FilaBase = {
  id: number;
  slug: string;
  titulo: string;
  tipo: TipoPropiedad;
  operacion: Operacion;
  condicion: Condicion;
  comuna: string;
  sector: string;
  latitud: number | null;
  longitud: number | null;
  precio_valor: number;
  precio_moneda: 'UF' | 'CLP';
  precio_periodo: string | null;
  dormitorios: number;
  banos: number;
  estacionamientos: number;
  superficie_util: number;
  gastos_comunes: number | null;
  etiquetas: string;
  destacada: number;
  publicada: string;
  ilustracion_seed: number;
  ilustracion_tono: 'dia' | 'atardecer';
};

type Fila = FilaBase & {
  video_clave: string | null;
  bodegas: number;
  superficie_total: number;
  terreno: number | null;
  frente: number | null;
  fondo: number | null;
  piso: number | null;
  orientacion: string;
  anio: number;
  resumen: string;
  descripcion: string;
  caracteristicas: string;
  disponibilidad_confirmada_en: string | null;
  entrega_estimada: string | null;
  estado: Estado;
};

type FilaResumen = FilaBase & { portada: string | null };

const COLUMNAS_BASE = `id, slug, titulo, tipo, operacion, condicion, comuna, sector, latitud, longitud,
  precio_valor, precio_moneda, precio_periodo, dormitorios, banos, estacionamientos, superficie_util,
  gastos_comunes, etiquetas, destacada, publicada, ilustracion_seed, ilustracion_tono`;

const COLUMNAS = `${COLUMNAS_BASE}, bodegas, superficie_total, terreno, frente, fondo, piso,
  orientacion, anio, resumen, descripcion, caracteristicas, disponibilidad_confirmada_en, entrega_estimada, estado, video_clave`;

// Las columnas JSON las escribe siempre esta capa, pero si alguna quedara
// malformada vale más una lista vacía que una ficha caída.
function lista(json: string): string[] {
  try {
    const valor = JSON.parse(json);
    return Array.isArray(valor) ? valor.map(String) : [];
  } catch {
    return [];
  }
}

// Fuera de /api/ a propósito: a esas rutas se les aplica una CSP con `sandbox`
// que rompe el visor de imágenes del navegador al abrir la foto directamente.
export const urlFoto = (clave: string) => `/fotos/${clave}`;

const SLUG_PUBLICO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CLAVE_VIDEO = /^videos-propiedades\/[a-z0-9]+(?:-[a-z0-9]+)*\/[0-9a-f]{12}\.mp4$/;

export const urlVideoPropiedad = (slug: string) => `/videos-propiedades/${slug}`;

function datosComunes(f: FilaBase, stock?: ResumenStock): Omit<PropiedadResumen, 'portada'> {
  return {
    ...(stock ? { stock } : {}),
    slug: f.slug,
    titulo: f.titulo,
    tipo: f.tipo,
    operacion: f.operacion,
    condicion: f.condicion,
    comuna: f.comuna,
    sector: f.sector,
    ...(f.latitud == null || f.longitud == null ? {} : { latitud: f.latitud, longitud: f.longitud }),
    precio: {
      valor: f.precio_valor,
      moneda: f.precio_moneda,
      ...(f.precio_periodo === 'mes' ? { periodo: 'mes' as const } : {}),
    },
    dormitorios: f.dormitorios,
    banos: f.banos,
    estacionamientos: f.estacionamientos,
    superficieUtil: f.superficie_util,
    ...(f.gastos_comunes == null ? {} : { gastosComunes: f.gastos_comunes }),
    etiquetas: lista(f.etiquetas),
    destacada: !!f.destacada,
    publicada: f.publicada,
    ilustracion: { seed: f.ilustracion_seed, tono: f.ilustracion_tono },
  };
}

function aPropiedad(f: Fila, fotos: string[], stock?: ResumenStock): PropiedadAdmin {
  return {
    ...datosComunes(f, stock),
    ...(f.video_clave && CLAVE_VIDEO.test(f.video_clave) ? { video: urlVideoPropiedad(f.slug) } : {}),
    id: f.id,
    estado: f.estado,
    bodegas: f.bodegas,
    superficieTotal: f.superficie_total,
    ...(f.terreno == null ? {} : { terreno: f.terreno }),
    ...(f.frente == null ? {} : { frente: f.frente }),
    ...(f.fondo == null ? {} : { fondo: f.fondo }),
    ...(f.piso == null ? {} : { piso: f.piso }),
    orientacion: f.orientacion,
    anio: f.anio,
    resumen: f.resumen,
    descripcion: lista(f.descripcion),
    caracteristicas: lista(f.caracteristicas),
    ...(f.disponibilidad_confirmada_en ? { disponibilidadConfirmadaEn: f.disponibilidad_confirmada_en } : {}),
    ...(f.condicion === 'nuevo' && f.entrega_estimada ? { entregaEstimada: f.entrega_estimada } : {}),
    ...(fotos.length ? { imagenes: fotos } : {}),
  };
}

// Lee en bloque las galerías completas que usan las fichas y el panel.
async function fotosPorPropiedad(ids: number[]): Promise<Map<number, string[]>> {
  const mapa = new Map<number, string[]>();
  if (!ids.length) return mapa;

  const db = await obtenerDB();
  const huecos = ids.map(() => '?').join(',');
  const { results } = await db
    .prepare(`SELECT propiedad_id, clave FROM propiedad_fotos WHERE propiedad_id IN (${huecos}) ORDER BY orden, id`)
    .bind(...ids)
    .all<{ propiedad_id: number; clave: string }>();

  for (const fila of results) {
    const actuales = mapa.get(fila.propiedad_id) ?? [];
    actuales.push(urlFoto(fila.clave));
    mapa.set(fila.propiedad_id, actuales);
  }
  return mapa;
}

async function hidratar(filas: Fila[]): Promise<PropiedadAdmin[]> {
  // El stock se consulta solo para los proyectos: una propiedad usada nunca
  // tiene unidades, así que preguntar por ella sería una consulta regalada.
  const proyectos = filas.filter((f) => f.condicion === 'nuevo').map((f) => f.id);
  const [fotos, stock] = await Promise.all([fotosPorPropiedad(filas.map((f) => f.id)), resumenesStock(proyectos)]);
  return filas.map((f) => aPropiedad(f, fotos.get(f.id) ?? [], stock.get(f.id)));
}

// ─── Lecturas del sitio público ───

const MAX_PARAMETROS_D1 = 100;

async function buscarResumenes(condiciones: string, parametros: string[], limite?: number): Promise<PropiedadResumen[]> {
  const db = await obtenerDB();
  const seleccion = `SELECT ${COLUMNAS_BASE}
     FROM propiedades WHERE estado = 'PUBLICADA' ${condiciones}
     ORDER BY publicada DESC, id DESC${limite === undefined ? '' : ' LIMIT ?'}`;
  // Si hay un límite, se buscan las portadas después de elegir las fichas.
  const consulta = db.prepare(`SELECT elegidas.*,
       (SELECT foto.clave FROM propiedad_fotos AS foto
        WHERE foto.propiedad_id = elegidas.id ORDER BY foto.orden, foto.id LIMIT 1) AS portada
     FROM (${seleccion}) AS elegidas
     ORDER BY elegidas.publicada DESC, elegidas.id DESC`);
  const { results } = await consulta.bind(...parametros, ...(limite === undefined ? [] : [limite])).all<FilaResumen>();

  // El detalle de las unidades queda en la ficha. Se agrupan solo los proyectos del resultado,
  // con hasta 100 parámetros por consulta para respetar el límite de D1.
  const proyectos = results.filter((f) => f.condicion === 'nuevo').map((f) => f.id);
  const lotes = [];
  for (let i = 0; i < proyectos.length; i += MAX_PARAMETROS_D1) {
    lotes.push(resumenesStock(proyectos.slice(i, i + MAX_PARAMETROS_D1)));
  }
  const stock = new Map((await Promise.all(lotes)).flatMap((lote) => [...lote]));

  return results.map((f) => ({
    ...datosComunes(f, stock.get(f.id)),
    ...(f.portada === null ? {} : { portada: urlFoto(f.portada) }),
  }));
}

/** Resúmenes para tarjetas y filtros, con el alcance aplicado en D1. */
export function resumenesPublicados({ operacion, condicion }: { operacion?: Operacion; condicion?: Condicion } = {}): Promise<PropiedadResumen[]> {
  const filtros: string[] = [];
  const parametros: string[] = [];
  if (operacion) {
    filtros.push('AND operacion = ?');
    parametros.push(operacion);
  }
  if (condicion) {
    filtros.push('AND condicion = ?');
    parametros.push(condicion);
  }
  return buscarResumenes(filtros.join(' '), parametros);
}

/** Las tres publicadas más recientes que coinciden en comuna u operación. */
export function propiedadesRelacionadas(p: Pick<Propiedad, 'slug' | 'comuna' | 'operacion'>): Promise<PropiedadResumen[]> {
  return buscarResumenes('AND slug <> ? AND (comuna = ? OR operacion = ?)', [p.slug, p.comuna, p.operacion], 3);
}

/** Inventario publicado con el contenido completo de cada ficha. */
export async function propiedadesPublicadas(condicion?: Condicion): Promise<Propiedad[]> {
  const db = await obtenerDB();
  const consulta = condicion
    ? db
        .prepare(`SELECT ${COLUMNAS} FROM propiedades WHERE estado = 'PUBLICADA' AND condicion = ? ORDER BY publicada DESC, id DESC`)
        .bind(condicion)
    : db.prepare(`SELECT ${COLUMNAS} FROM propiedades WHERE estado = 'PUBLICADA' ORDER BY publicada DESC, id DESC`);
  const { results } = await consulta.all<Fila>();
  return hidratar(results);
}

export async function propiedadesDestacadas(): Promise<Propiedad[]> {
  const todas = await propiedadesPublicadas();
  return todas.filter((p) => p.destacada);
}

/** Para la portada: hasta `cuantas` del segmento, primero las destacadas y después las más recientes. */
export function vitrina<T extends Pick<Propiedad, 'condicion' | 'destacada'>>(lista: readonly T[], condicion: Condicion, cuantas = 3): T[] {
  const delSegmento = lista.filter((p) => p.condicion === condicion);
  return [...delSegmento.filter((p) => p.destacada), ...delSegmento.filter((p) => !p.destacada)].slice(0, cuantas);
}

export async function propiedadPorSlug(slug: string): Promise<Propiedad | null> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT ${COLUMNAS} FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA'`)
    .bind(slug)
    .first<Fila>();
  if (!fila) return null;
  return (await hidratar([fila]))[0];
}

/**
 * Resuelve la clave privada únicamente para una propiedad que sigue publicada.
 * La ruta de video llama esto en cada petición, así despublicar corta también
 * el acceso directo a un enlace que alguien haya guardado.
 */
export async function videoPublicadoPorSlug(slug: string): Promise<string | null> {
  if (!SLUG_PUBLICO.test(slug)) return null;
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT video_clave FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA'`)
    .bind(slug)
    .first<{ video_clave: string | null }>();
  const clave = fila?.video_clave?.trim();
  return clave && CLAVE_VIDEO.test(clave) ? clave : null;
}

/** La propiedad publicada que alguien consultó desde su ficha, para armar el aviso del lead. Sin fotos. */
export async function publicadaParaAviso(slug: string): Promise<PropiedadAdmin | null> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT ${COLUMNAS} FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA'`)
    .bind(slug)
    .first<Fila>();
  return fila ? aPropiedad(fila, []) : null;
}

export async function slugsPublicados(): Promise<{ slug: string; publicada: string }[]> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(`SELECT slug, publicada FROM propiedades WHERE estado = 'PUBLICADA' ORDER BY publicada DESC`)
    .all<{ slug: string; publicada: string }>();
  return results;
}

// ─── Lecturas del panel ───

export async function propiedadesDelPanel(): Promise<PropiedadAdmin[]> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(`SELECT ${COLUMNAS} FROM propiedades ORDER BY actualizado_en DESC, id DESC`)
    .all<Fila>();
  return hidratar(results);
}

/** Con el id de cada foto, que el panel necesita para poder borrarlas. */
export async function fotosDePropiedad(id: number): Promise<{ id: number; url: string }[]> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(`SELECT id, clave FROM propiedad_fotos WHERE propiedad_id = ? ORDER BY orden, id`)
    .bind(id)
    .all<{ id: number; clave: string }>();
  return results.map((f) => ({ id: f.id, url: urlFoto(f.clave) }));
}

export async function propiedadPorId(id: number): Promise<PropiedadAdmin | null> {
  const db = await obtenerDB();
  const fila = await db.prepare(`SELECT ${COLUMNAS} FROM propiedades WHERE id = ?`).bind(id).first<Fila>();
  if (!fila) return null;
  return (await hidratar([fila]))[0];
}

// ─── Escrituras ───

export type DatosPropiedad = {
  slug: string;
  titulo?: string;
  tipo: TipoPropiedad;
  operacion: Operacion;
  /** Por defecto, usado (Retail). */
  condicion?: Condicion;
  comuna: string;
  sector: string;
  latitud?: number | null;
  longitud?: number | null;
  precioValor: number;
  precioMoneda: 'UF' | 'CLP';
  dormitorios: number;
  banos: number;
  estacionamientos: number;
  bodegas: number;
  superficieUtil: number;
  superficieTotal: number;
  terreno: number | null;
  frente?: number | null;
  fondo?: number | null;
  piso: number | null;
  orientacion: string;
  anio: number;
  gastosComunes: number | null;
  etiquetas: string[];
  resumen: string;
  descripcion: string[];
  caracteristicas: string[];
  destacada: boolean;
  publicada: string;
  disponibilidadConfirmadaEn?: string | null;
  entregaEstimada?: string | null;
  estado: Estado;
  ilustracionSeed: number;
  ilustracionTono: 'dia' | 'atardecer';
};

// El periodo solo tiene sentido en arriendo; se deriva en vez de pedirlo.
const periodoDe = (d: DatosPropiedad) => (d.operacion === 'arriendo' ? 'mes' : null);

const valores = (d: DatosPropiedad) => [
  d.slug,
  d.titulo ?? '',
  d.tipo,
  d.operacion,
  d.comuna,
  d.sector,
  d.latitud ?? null,
  d.longitud ?? null,
  d.precioValor,
  d.precioMoneda,
  periodoDe(d),
  d.dormitorios,
  d.banos,
  d.estacionamientos,
  d.bodegas,
  d.superficieUtil,
  d.superficieTotal,
  d.terreno,
  d.frente ?? null,
  d.fondo ?? null,
  d.piso,
  d.orientacion,
  d.anio,
  d.gastosComunes,
  JSON.stringify(d.etiquetas),
  d.resumen,
  JSON.stringify(d.descripcion),
  JSON.stringify(d.caracteristicas),
  d.destacada ? 1 : 0,
  d.publicada,
  d.estado,
  d.ilustracionSeed,
  d.ilustracionTono,
  d.condicion ?? 'usado',
];

export async function crearPropiedad(d: DatosPropiedad): Promise<number> {
  const db = await obtenerDB();
  const parametros = [...valores(d), d.disponibilidadConfirmadaEn ?? null, d.condicion === 'nuevo' ? d.entregaEstimada ?? null : null];
  const fila = await db
    .prepare(
      `INSERT INTO propiedades (
         slug, titulo, tipo, operacion, comuna, sector, latitud, longitud, precio_valor, precio_moneda, precio_periodo,
         dormitorios, banos, estacionamientos, bodegas, superficie_util, superficie_total, terreno, frente, fondo, piso,
         orientacion, anio, gastos_comunes, etiquetas, resumen, descripcion, caracteristicas,
         destacada, publicada, estado, ilustracion_seed, ilustracion_tono, condicion,
         disponibilidad_confirmada_en, entrega_estimada
       ) VALUES (${parametros.map(() => '?').join(', ')}) RETURNING id`,
    )
    .bind(...parametros)
    .first<{ id: number }>();
  return fila!.id;
}

export async function actualizarPropiedad(id: number, d: DatosPropiedad): Promise<void> {
  const db = await obtenerDB();
  const entregaEstimada = d.condicion === 'nuevo' ? d.entregaEstimada : null;
  await db
    .prepare(
      `UPDATE propiedades SET
         slug = ?, titulo = ?, tipo = ?, operacion = ?, comuna = ?, sector = ?, latitud = ?, longitud = ?, precio_valor = ?, precio_moneda = ?,
         precio_periodo = ?, dormitorios = ?, banos = ?, estacionamientos = ?, bodegas = ?,
         superficie_util = ?, superficie_total = ?, terreno = ?, frente = ?, fondo = ?, piso = ?, orientacion = ?, anio = ?,
         gastos_comunes = ?, etiquetas = ?, resumen = ?, descripcion = ?, caracteristicas = ?,
         destacada = ?, publicada = ?, estado = ?, ilustracion_seed = ?, ilustracion_tono = ?, condicion = ?,
         disponibilidad_confirmada_en = CASE WHEN ? THEN ? ELSE disponibilidad_confirmada_en END,
         entrega_estimada = CASE WHEN ? THEN ? ELSE entrega_estimada END,
         actualizado_en = datetime('now')
       WHERE id = ?`,
    )
    .bind(
      ...valores(d),
      d.disponibilidadConfirmadaEn !== undefined, d.disponibilidadConfirmadaEn ?? null,
      entregaEstimada !== undefined, entregaEstimada ?? null,
      id,
    )
    .run();
}

export async function cambiarEstado(id: number, estado: Estado): Promise<void> {
  const db = await obtenerDB();
  await db
    .prepare(`UPDATE propiedades SET estado = ?, actualizado_en = datetime('now') WHERE id = ?`)
    .bind(estado, id)
    .run();
}

/** Devuelve las claves R2 de las fotos, para borrarlas junto con la ficha. */
export async function eliminarPropiedad(id: number): Promise<string[]> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(`SELECT clave FROM propiedad_fotos WHERE propiedad_id = ?`)
    .bind(id)
    .all<{ clave: string }>();
  // Las fotos caen por ON DELETE CASCADE; las claves se devuelven para que
  // quien llame borre también los objetos de R2 y no queden huérfanos.
  await db.prepare(`DELETE FROM propiedades WHERE id = ?`).bind(id).run();
  return results.map((f) => f.clave);
}

export async function slugEnUso(slug: string, exceptoId?: number): Promise<boolean> {
  const db = await obtenerDB();
  const fila = exceptoId
    ? await db.prepare(`SELECT id FROM propiedades WHERE slug = ? AND id <> ?`).bind(slug, exceptoId).first()
    : await db.prepare(`SELECT id FROM propiedades WHERE slug = ?`).bind(slug).first();
  return !!fila;
}

export function slugificar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}
