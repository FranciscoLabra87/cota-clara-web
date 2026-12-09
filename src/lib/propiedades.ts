import type { Condicion, Operacion, Propiedad, ResumenStock, TipoPropiedad } from '@/data/properties';
import { obtenerDB } from './db';
import { filtrarPropiedades, filtrosVacios } from './filters';
import { resumenesStock } from './unidades';

// Inventario en D1. El sitio público solo ve las PUBLICADA; el panel ve todo.

export type Estado = 'BORRADOR' | 'PUBLICADA';

/**
 * Lo que ve el panel: la propiedad, su id, su estado, su fecha de baja (null si
 * sigue activa) y cuántas fotos tiene.
 *
 * `fotosTotal` existe porque los listados traen solo la portada: `imagenes`
 * ahí tiene a lo más un elemento, así que su largo no sirve para contar. Sale
 * de la columna desnormalizada, no de contar filas en propiedad_fotos.
 */
export type PropiedadAdmin = Propiedad & { id: number; estado: Estado; bajaEn: string | null; fotosTotal: number };

type Fila = {
  id: number;
  slug: string;
  titulo: string;
  tipo: TipoPropiedad;
  operacion: Operacion;
  condicion: Condicion;
  video_clave: string | null;
  folleto_clave: string | null;
  comuna: string;
  sector: string;
  latitud: number | null;
  longitud: number | null;
  precio_valor: number;
  precio_moneda: 'UF' | 'CLP';
  precio_periodo: string | null;
  precio_desde: number;
  dormitorios: number;
  banos: number;
  estacionamientos: number;
  bodegas: number;
  superficie_util: number;
  superficie_total: number;
  terreno: number | null;
  frente: number | null;
  fondo: number | null;
  piso: number | null;
  orientacion: string;
  anio: number;
  gastos_comunes: number | null;
  etiquetas: string;
  resumen: string;
  descripcion: string;
  caracteristicas: string;
  destacada: number;
  publicada: string;
  estado: Estado;
  baja_en: string | null;
  ilustracion_seed: number;
  ilustracion_tono: 'dia' | 'atardecer';
  portada_clave: string | null;
  portada_alt: string;
  fotos_total: number;
};

const COLUMNAS = `id, slug, titulo, tipo, operacion, condicion, video_clave, folleto_clave, comuna, sector, latitud, longitud, precio_valor, precio_moneda, precio_periodo, precio_desde,
  dormitorios, banos, estacionamientos, bodegas, superficie_util, superficie_total, terreno, frente, fondo, piso,
  orientacion, anio, gastos_comunes, etiquetas, resumen, descripcion, caracteristicas,
  destacada, publicada, estado, baja_en, ilustracion_seed, ilustracion_tono,
  portada_clave, portada_alt, fotos_total`;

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

const CLAVE_FOLLETO = /^folletos-propiedades\/[a-z0-9]+(?:-[a-z0-9]+)*\/[0-9a-f]{12}\.pdf$/;

export const urlVideoPropiedad = (slug: string) => `/videos-propiedades/${slug}`;

function claveFolletoValida(clave: string | null | undefined, slug: string): clave is string {
  return !!clave && CLAVE_FOLLETO.test(clave) && clave.startsWith(`folletos-propiedades/${slug}/`);
}

function aPropiedad(f: Fila, fotos: Foto[], stock: ResumenStock | undefined, publica: boolean): PropiedadAdmin {
  return {
    id: f.id,
    estado: f.estado,
    bajaEn: f.baja_en,
    fotosTotal: f.fotos_total,
    ...(stock ? { stock } : {}),
    slug: f.slug,
    titulo: f.titulo,
    tipo: f.tipo,
    operacion: f.operacion,
    condicion: f.condicion,
    ...(f.video_clave && CLAVE_VIDEO.test(f.video_clave) ? { video: urlVideoPropiedad(f.slug) } : {}),
    ...(claveFolletoValida(f.folleto_clave, f.slug) ? { folleto: `/folletos-propiedades/${f.slug}` } : {}),
    comuna: f.comuna,
    sector: publica ? '' : f.sector,
    ...(!publica && f.latitud != null && f.longitud != null ? { latitud: f.latitud, longitud: f.longitud } : {}),
    precio: {
      valor: f.precio_valor,
      moneda: f.precio_moneda,
      ...(f.precio_periodo === 'mes' ? { periodo: 'mes' as const } : {}),
      ...(f.precio_desde === 1 ? { desde: true } : {}),
    },
    dormitorios: f.dormitorios,
    banos: f.banos,
    estacionamientos: f.estacionamientos,
    bodegas: f.bodegas,
    superficieUtil: f.superficie_util,
    superficieTotal: f.superficie_total,
    ...(f.terreno == null ? {} : { terreno: f.terreno }),
    ...(f.frente == null ? {} : { frente: f.frente }),
    ...(f.fondo == null ? {} : { fondo: f.fondo }),
    ...(f.piso == null ? {} : { piso: f.piso }),
    orientacion: f.orientacion,
    anio: f.anio,
    ...(f.gastos_comunes == null ? {} : { gastosComunes: f.gastos_comunes }),
    etiquetas: lista(f.etiquetas),
    resumen: f.resumen,
    descripcion: lista(f.descripcion),
    caracteristicas: lista(f.caracteristicas),
    destacada: !!f.destacada,
    publicada: f.publicada,
    ilustracion: { seed: f.ilustracion_seed, tono: f.ilustracion_tono },
    ...(fotos.length ? { imagenes: fotos.map((x) => x.src) } : {}),
    // Los textos alternativos van en paralelo a `imagenes` y no dentro, para no
    // tocar todo lo que ya recorre el arreglo de URLs. Una foto sin alt escrito
    // queda con '' y la galería arma el suyo.
    ...(fotos.some((x) => x.alt) ? { altImagenes: fotos.map((x) => x.alt) } : {}),
  };
}

// Una sola consulta para las fotos de todas las propiedades del listado, en
// vez de una por ficha.
type Foto = { src: string; alt: string };

async function fotosPorPropiedad(ids: number[]): Promise<Map<number, Foto[]>> {
  const mapa = new Map<number, Foto[]>();
  if (!ids.length) return mapa;

  const db = await obtenerDB();
  const huecos = ids.map(() => '?').join(',');
  const { results } = await db
    .prepare(`SELECT propiedad_id, clave, alt FROM propiedad_fotos WHERE propiedad_id IN (${huecos}) ORDER BY orden, id`)
    .bind(...ids)
    .all<{ propiedad_id: number; clave: string; alt: string }>();

  for (const fila of results) {
    const actuales = mapa.get(fila.propiedad_id) ?? [];
    actuales.push({ src: urlFoto(fila.clave), alt: (fila.alt ?? '').trim() });
    mapa.set(fila.propiedad_id, actuales);
  }
  return mapa;
}

/** La portada desnormalizada: cero o una foto, sin tocar propiedad_fotos. */
const portadaDe = (f: Fila): Foto[] => (f.portada_clave ? [{ src: urlFoto(f.portada_clave), alt: f.portada_alt }] : []);

/**
 * Con `galeria` trae todas las fotos de cada propiedad; sin ella, solo la
 * portada, leída de las columnas desnormalizadas.
 *
 * La galería la necesitan la ficha y el panel de una propiedad, que son de a
 * una. Los listados, la portada del sitio, las vitrinas y las sugeridas de los
 * correos muestran una sola foto por tarjeta, y para armarla leían todas las
 * fotos de todo el inventario: 1.156 filas por render, medido contra la D1
 * real. Ver db/migrations/20261208_portada.sql.
 */
async function hidratar(filas: Fila[], { publica = false, galeria = false } = {}): Promise<PropiedadAdmin[]> {
  // El stock se consulta solo para los proyectos: una propiedad usada nunca
  // tiene unidades, así que preguntar por ella sería una consulta regalada.
  const proyectos = filas.filter((f) => f.condicion === 'nuevo').map((f) => f.id);
  const [fotos, stock] = await Promise.all([
    galeria ? fotosPorPropiedad(filas.map((f) => f.id)) : null,
    resumenesStock(proyectos),
  ]);
  return filas.map((f) => aPropiedad(f, fotos ? (fotos.get(f.id) ?? []) : portadaDe(f), stock.get(f.id), publica));
}

// ─── Portada desnormalizada ───
//
// Las columnas portada_clave, portada_alt y fotos_total son una copia de lo
// que dice propiedad_fotos. Esta es la única sentencia que las escribe, y
// corre después de cada cambio en las fotos de una propiedad: subir, borrar y
// reordenar. Es idempotente, así que repetirla no hace daño.
const SQL_PORTADA = `UPDATE propiedades SET
     portada_clave = (SELECT clave FROM propiedad_fotos WHERE propiedad_id = propiedades.id ORDER BY orden, id LIMIT 1),
     portada_alt   = COALESCE((SELECT alt FROM propiedad_fotos WHERE propiedad_id = propiedades.id ORDER BY orden, id LIMIT 1), ''),
     fotos_total   = (SELECT COUNT(*) FROM propiedad_fotos WHERE propiedad_id = propiedades.id)
   WHERE id = ?`;

/** Vuelve a calcular la portada y el conteo de fotos de una propiedad. */
export async function recalcularPortada(id: number): Promise<void> {
  const db = await obtenerDB();
  await db.prepare(SQL_PORTADA).bind(id).run();
}

/**
 * La misma sentencia, para sumarla a un lote que ya se está armando. Así el
 * reordenamiento y el recálculo entran en la misma transacción y la portada no
 * puede quedar apuntando a la foto que estaba primera antes.
 */
export async function sentenciaPortada(id: number) {
  const db = await obtenerDB();
  return db.prepare(SQL_PORTADA).bind(id);
}

// ─── Lecturas del sitio público ───

/** Inventario publicado, con filtros opcionales por segmento y tipo. */
export async function propiedadesPublicadas(condicion?: Condicion, tipo?: TipoPropiedad): Promise<Propiedad[]> {
  const db = await obtenerDB();
  const filtros = ["estado = 'PUBLICADA'", 'baja_en IS NULL'];
  const valores: string[] = [];
  if (condicion) {
    filtros.push('condicion = ?');
    valores.push(condicion);
  }
  if (tipo) {
    filtros.push('tipo = ?');
    valores.push(tipo);
  }
  const consulta = db.prepare(`SELECT ${COLUMNAS} FROM propiedades WHERE ${filtros.join(' AND ')} ORDER BY publicada DESC, id DESC`);
  const { results } = await (valores.length ? consulta.bind(...valores) : consulta).all<Fila>();
  return hidratar(results, { publica: true });
}

export async function propiedadesDestacadas(): Promise<Propiedad[]> {
  const todas = await propiedadesPublicadas();
  return todas.filter((p) => p.destacada);
}

/**
 * Para la portada: hasta `cuantas` del segmento, con el mismo criterio que
 * abre el listado. Primero las destacadas, después las que tienen foto,
 * después los tipos por su rango y al final por fecha.
 */
export function vitrina(lista: Propiedad[], condicion: Condicion, cuantas = 3): Propiedad[] {
  return filtrarPropiedades(
    lista.filter((p) => p.condicion === condicion),
    filtrosVacios,
  ).slice(0, cuantas);
}

export async function propiedadPorSlug(slug: string): Promise<Propiedad | null> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT ${COLUMNAS} FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA' AND baja_en IS NULL`)
    .bind(slug)
    .first<Fila>();
  if (!fila) return null;
  return (await hidratar([fila], { publica: true, galeria: true }))[0];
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
    .prepare(`SELECT video_clave FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA' AND baja_en IS NULL`)
    .bind(slug)
    .first<{ video_clave: string | null }>();
  const clave = fila?.video_clave?.trim();
  return clave && CLAVE_VIDEO.test(clave) ? clave : null;
}

/** Sirve el folleto solo mientras la propiedad siga publicada. */
export async function folletoPublicadoPorSlug(slug: string): Promise<string | null> {
  if (!SLUG_PUBLICO.test(slug)) return null;
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT folleto_clave FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA' AND baja_en IS NULL`)
    .bind(slug)
    .first<{ folleto_clave: string | null }>();
  const clave = fila?.folleto_clave;
  return claveFolletoValida(clave, slug) ? clave : null;
}

/** La propiedad publicada que alguien consultó desde su ficha, para armar el aviso del lead. Sin fotos. */
export async function publicadaParaAviso(slug: string): Promise<PropiedadAdmin | null> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT ${COLUMNAS} FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA' AND baja_en IS NULL`)
    .bind(slug)
    .first<Fila>();
  return fila ? aPropiedad(fila, [], undefined, true) : null;
}

/** Lo que define «parecida»: la propiedad que alguien consultó desde su ficha. */
export type Referencia = Pick<PropiedadAdmin, 'comuna' | 'condicion' | 'tipo' | 'operacion'> & { id: number };

/**
 * Las propiedades que van al pie de la confirmación del formulario. Con una
 * referencia son las parecidas: misma operación, y de su comuna o de su misma
 * línea, prefiriendo la comuna y después el tipo. Sin referencia (contacto o
 * tasación, que no preguntan por una ficha) son las destacadas.
 *
 * Se piden más de las necesarias para poder dejar arriba las que tienen foto:
 * en un correo una tarjeta sin imagen se nota.
 */
export async function sugeridasParaCorreo(referencia: Referencia | null, cuantas = 3): Promise<Propiedad[]> {
  const db = await obtenerDB();
  const base = `SELECT ${COLUMNAS} FROM propiedades WHERE estado = 'PUBLICADA' AND baja_en IS NULL`;
  const consulta = referencia
    ? db
        .prepare(
          `${base} AND id <> ? AND operacion = ? AND (comuna = ? OR condicion = ?)
           ORDER BY (comuna = ?) DESC, (tipo = ?) DESC, destacada DESC, publicada DESC, id DESC LIMIT ?`,
        )
        .bind(referencia.id, referencia.operacion, referencia.comuna, referencia.condicion, referencia.comuna, referencia.tipo, cuantas * 4)
    : db.prepare(`${base} AND destacada = 1 ORDER BY publicada DESC, id DESC LIMIT ?`).bind(cuantas * 4);

  const { results } = await consulta.all<Fila>();
  const propiedades = await hidratar(results, { publica: true });
  const conFoto = propiedades.filter((p) => p.imagenes?.length);
  return [...conFoto, ...propiedades.filter((p) => !p.imagenes?.length)].slice(0, cuantas);
}

export async function slugsPublicados(): Promise<{ slug: string; publicada: string }[]> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(`SELECT slug, publicada FROM propiedades WHERE estado = 'PUBLICADA' AND baja_en IS NULL ORDER BY publicada DESC`)
    .all<{ slug: string; publicada: string }>();
  return results;
}

// ─── Lecturas del panel ───

/**
 * El inventario para el panel. Trae solo la portada de cada propiedad, como
 * los listados públicos.
 *
 * `galeria` existe para una sola pantalla: /panel/redes arma el caption y
 * elige las fotos en el navegador, así que necesita el arreglo completo. Es de
 * un administrador cada tanto, no una página pública, y ahí el costo de leer
 * todas las fotos del inventario da igual.
 */
export async function propiedadesDelPanel({ incluirBajas = false, galeria = false } = {}): Promise<PropiedadAdmin[]> {
  const db = await obtenerDB();
  // Por defecto las dadas de baja no vienen: el CRM, las tareas, las fichas y
  // los proyectos trabajan sobre el inventario vivo. Solo la pantalla de
  // propiedades las pide, que es desde donde se reactivan.
  const filtro = incluirBajas ? '' : 'WHERE baja_en IS NULL';
  const { results } = await db
    .prepare(`SELECT ${COLUMNAS} FROM propiedades ${filtro} ORDER BY (baja_en IS NOT NULL), actualizado_en DESC, id DESC`)
    .all<Fila>();
  return hidratar(results, { galeria });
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
  return (await hidratar([fila], { galeria: true }))[0];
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
  const fila = await db
    .prepare(
      `INSERT INTO propiedades (
         slug, titulo, tipo, operacion, comuna, sector, latitud, longitud, precio_valor, precio_moneda, precio_periodo,
         dormitorios, banos, estacionamientos, bodegas, superficie_util, superficie_total, terreno, frente, fondo, piso,
         orientacion, anio, gastos_comunes, etiquetas, resumen, descripcion, caracteristicas,
         destacada, publicada, estado, ilustracion_seed, ilustracion_tono, condicion
       ) VALUES (${valores(d).map(() => '?').join(', ')}) RETURNING id`,
    )
    .bind(...valores(d))
    .first<{ id: number }>();
  return fila!.id;
}

export async function actualizarPropiedad(id: number, d: DatosPropiedad): Promise<void> {
  const db = await obtenerDB();
  await db
    .prepare(
      `UPDATE propiedades SET
         slug = ?, titulo = ?, tipo = ?, operacion = ?, comuna = ?, sector = ?, latitud = ?, longitud = ?, precio_valor = ?, precio_moneda = ?,
         precio_periodo = ?, dormitorios = ?, banos = ?, estacionamientos = ?, bodegas = ?,
         superficie_util = ?, superficie_total = ?, terreno = ?, frente = ?, fondo = ?, piso = ?, orientacion = ?, anio = ?,
         gastos_comunes = ?, etiquetas = ?, resumen = ?, descripcion = ?, caracteristicas = ?,
         destacada = ?, publicada = ?, estado = ?, ilustracion_seed = ?, ilustracion_tono = ?, condicion = ?,
         actualizado_en = datetime('now')
       WHERE id = ?`,
    )
    .bind(...valores(d), id)
    .run();
}

export async function cambiarEstado(id: number, estado: Estado): Promise<void> {
  const db = await obtenerDB();
  await db
    .prepare(`UPDATE propiedades SET estado = ?, actualizado_en = datetime('now') WHERE id = ?`)
    .bind(estado, id)
    .run();
}

/** Destacar ordena la propiedad primero en las vitrinas de la portada y en el listado. */
export async function cambiarDestacada(id: number, destacada: boolean): Promise<void> {
  const db = await obtenerDB();
  await db
    .prepare(`UPDATE propiedades SET destacada = ?, actualizado_en = datetime('now') WHERE id = ?`)
    .bind(destacada ? 1 : 0, id)
    .run();
}

/**
 * Baja lógica. Saca la propiedad del sitio y del inventario corriente, pero
 * conserva la fila con sus fotos, su CRM, sus visitas y sus fichas, así se
 * puede reactivar sin volver a cargar nada. Despublicarla es parte de la baja:
 * si quedara PUBLICADA seguiría apareciendo en cualquier consulta que mire
 * solo el estado.
 */
export async function darDeBaja(id: number): Promise<void> {
  const db = await obtenerDB();
  await db
    .prepare(
      `UPDATE propiedades SET baja_en = datetime('now'), estado = 'BORRADOR', actualizado_en = datetime('now')
       WHERE id = ? AND baja_en IS NULL`,
    )
    .bind(id)
    .run();
}

/** La deja disponible otra vez, en BORRADOR: volver a publicarla es un segundo paso, a propósito. */
export async function reactivarPropiedad(id: number): Promise<void> {
  const db = await obtenerDB();
  await db
    .prepare(`UPDATE propiedades SET baja_en = NULL, actualizado_en = datetime('now') WHERE id = ?`)
    .bind(id)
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
