import { tituloPropiedad, type TipoPropiedad } from '@/data/properties';
import { site } from '@/data/site';
import { hashToken } from '@/lib/crypto';
import { obtenerDB } from '@/lib/db';
import { urlFoto } from '@/lib/propiedades';
import {
  enlaceMeta, esEnteroPositivoMeta, esFormatoMeta, esPlataformaMeta, instantesMeta,
  MAX_FOTOS_META, MAX_TEXTO_META, nombresMeta, validarEnsayoMeta, ZONA_META,
  type BorradorMeta, type ContenidoMeta, type DestinoMeta, type FotoMeta, type PlataformaMeta, type PropiedadMeta,
} from './meta-modelo';

export class ErrorMeta extends Error {
  constructor(message: string, readonly status = 422) {
    super(message);
  }
}

type FilaPropiedad = { id: number; tipo: TipoPropiedad; comuna: string; titulo: string };
type FilaContenido = Omit<ContenidoMeta, 'fotos' | 'destinos' | 'propiedadTitulo'> & {
  propiedadTipo: TipoPropiedad | null;
  propiedadComuna: string | null;
  propiedadTitulo: string | null;
  fotosJson: string;
  destinosJson: string;
};
type FilaFoto = { id: number; clave: string; alt: string };

const MAX_LISTA = 150;
// Una lectura y un batch por contenido, además de la consulta inicial y la sesión.
const MAX_PROCESAR = 20;

export function plataformasDeMeta(valor: unknown): PlataformaMeta[] {
  if (!Array.isArray(valor) || !valor.length || new Set(valor).size !== valor.length || !valor.every(esPlataformaMeta)) {
    throw new ErrorMeta('Selecciona al menos un destino válido.');
  }
  return valor;
}

export function leerBorradorMeta(body: Record<string, unknown>): BorradorMeta {
  const { formato, propiedadId, fotoIds } = body;
  const titulo = typeof body.titulo === 'string' ? body.titulo.trim() : '';
  if (!titulo || titulo.length > 120) throw new ErrorMeta('Escribe un título interno de hasta 120 caracteres.');
  if (!esFormatoMeta(formato)) throw new ErrorMeta('Selecciona un formato válido.');
  if (typeof body.texto !== 'string' || body.texto.length > MAX_TEXTO_META) throw new ErrorMeta('Revisa el texto de la publicación.');
  if (propiedadId !== null && !esEnteroPositivoMeta(propiedadId)) throw new ErrorMeta('Selecciona una propiedad válida.');
  if (!Array.isArray(fotoIds) || fotoIds.length > MAX_FOTOS_META || new Set(fotoIds).size !== fotoIds.length || !fotoIds.every(esEnteroPositivoMeta)) {
    throw new ErrorMeta(`Elige hasta ${MAX_FOTOS_META} fotos diferentes del inventario.`);
  }
  if (fotoIds.length && !propiedadId) throw new ErrorMeta('Selecciona la propiedad de la que vienen las fotos.');
  if (formato !== 'foto' && formato !== 'carrusel' && fotoIds.length) throw new ErrorMeta('El formato seleccionado no admite fotos en el editor.');
  const enlace = typeof body.enlace === 'string' ? enlaceMeta(body.enlace.trim()) : null;
  if (body.enlace !== null && body.enlace !== '' && (!enlace || formato !== 'enlace')) throw new ErrorMeta('Ingresa un enlace HTTPS válido para el formato Enlace.');
  return { titulo, texto: body.texto.trim(), formato, propiedadId, enlace, fotoIds, plataformas: plataformasDeMeta(body.plataformas) };
}

export function resolverHorarioMeta(horaLocal: unknown, ocurrencia: unknown, ahora = new Date()): string {
  if (typeof horaLocal !== 'string') throw new ErrorMeta('Indica la fecha y hora de Chile continental.');
  const instantes = instantesMeta(horaLocal);
  if (!instantes.length) throw new ErrorMeta('Esa hora no existe en el calendario de Chile continental. Revisa la fecha o elige otra hora.');
  if (instantes.length === 2 && ocurrencia !== 1 && ocurrencia !== 2) {
    throw new ErrorMeta('Esa hora ocurre dos veces por el cambio de horario. Elige la primera o la segunda.');
  }
  if (instantes.length === 1 && ocurrencia !== undefined && ocurrencia !== null && ocurrencia !== 1) {
    throw new ErrorMeta('Revisa la hora seleccionada.');
  }
  const utc = instantes[ocurrencia === 2 ? 1 : 0];
  if (utc <= ahora.toISOString()) throw new ErrorMeta('Selecciona una fecha y hora futura.');
  return utc;
}

const CONSULTA_CONTENIDO = `SELECT c.id, c.revision, c.titulo, c.texto, c.formato, c.enlace,
    c.propiedad_id AS propiedadId, p.titulo AS propiedadTitulo, p.tipo AS propiedadTipo, p.comuna AS propiedadComuna,
    c.autor_id AS autorId, u.nombre AS autor, c.actualizado_en AS actualizadoEn,
    (SELECT json_group_array(json(foto)) FROM (
      SELECT CASE WHEN pf.id IS NULL THEN 'null' ELSE json_object('id',pf.id,'clave',pf.clave,'alt',pf.alt) END AS foto
      FROM gestion_meta_fotos f LEFT JOIN propiedad_fotos pf ON pf.id = f.foto_id
      WHERE f.contenido_id = c.id ORDER BY f.orden
    )) AS fotosJson,
    (SELECT json_group_array(json_object('plataforma',d.plataforma,'estado',d.estado,'programadaUtc',d.programada_utc,
      'ensayadaEn',d.ensayada_en,'motivoRevision',d.motivo_revision))
      FROM gestion_meta_destinos d WHERE d.contenido_id = c.id) AS destinosJson
  FROM gestion_meta_contenidos c
  LEFT JOIN propiedades p ON p.id = c.propiedad_id
  LEFT JOIN usuarios u ON u.id = c.autor_id`;

const fotoDesdeFila = ({ id, clave, alt }: FilaFoto): FotoMeta => ({ id, url: urlFoto(clave), alt });

function contenidoDesdeFila(fila: FilaContenido): ContenidoMeta {
  const { fotosJson, destinosJson, propiedadTitulo, propiedadTipo, propiedadComuna, ...contenido } = fila;
  return {
    ...contenido,
    propiedadTitulo: propiedadTipo && propiedadComuna ? tituloPropiedad({ titulo: propiedadTitulo ?? '', tipo: propiedadTipo, comuna: propiedadComuna }) : null,
    fotos: (JSON.parse(fotosJson) as (FilaFoto | null)[]).map((foto) => foto && fotoDesdeFila(foto)),
    destinos: JSON.parse(destinosJson) as DestinoMeta[],
  };
}

async function obtenerContenido(db: D1Database, id: string): Promise<ContenidoMeta> {
  const fila = await db.prepare(`${CONSULTA_CONTENIDO} WHERE c.id = ?`).bind(id).first<FilaContenido>();
  if (!fila) throw new ErrorMeta('No encontramos el contenido.', 404);
  return contenidoDesdeFila(fila);
}

export async function listarContenidosMeta(propiedadId: number | null = null) {
  const db = await obtenerDB();
  const consulta = `${CONSULTA_CONTENIDO}
    ${propiedadId ? 'WHERE c.propiedad_id = ?' : ''}
    ORDER BY EXISTS (SELECT 1 FROM gestion_meta_destinos d WHERE d.contenido_id = c.id AND d.estado = 'PROGRAMADA') DESC,
      c.actualizado_en DESC, c.id DESC LIMIT ?`;
  const { results } = await db.prepare(consulta).bind(...(propiedadId ? [propiedadId, MAX_LISTA + 1] : [MAX_LISTA + 1])).all<FilaContenido>();
  return { contenidos: results.slice(0, MAX_LISTA).map(contenidoDesdeFila), listaParcial: results.length > MAX_LISTA };
}

export async function listarPropiedadesMeta(): Promise<PropiedadMeta[]> {
  const db = await obtenerDB();
  const { results } = await db.prepare(`SELECT id, tipo, comuna, titulo, resumen, slug, estado
    FROM propiedades ORDER BY actualizado_en DESC, id DESC`).all<FilaPropiedad & { resumen: string; slug: string; estado: string }>();
  return results.map((p) => ({ id: p.id, titulo: tituloPropiedad(p), resumen: p.resumen, enlace: p.estado === 'PUBLICADA' ? `${site.url}/propiedades/${encodeURIComponent(p.slug)}` : null }));
}

export async function fotosDeMeta(propiedadId: number): Promise<FotoMeta[]> {
  const db = await obtenerDB();
  const { results } = await db.prepare('SELECT id, clave, alt FROM propiedad_fotos WHERE propiedad_id = ? ORDER BY orden, id')
    .bind(propiedadId).all<FilaFoto>();
  return results.map(fotoDesdeFila);
}

const ADJUNTOS_VALIDOS = `(? IS NULL OR EXISTS (SELECT 1 FROM propiedades WHERE id = ?))
  AND NOT EXISTS (SELECT 1 FROM json_each(?) elegida WHERE NOT EXISTS (
    SELECT 1 FROM propiedad_fotos WHERE id = elegida.value AND propiedad_id = ?
  ))`;

function parametrosAdjuntos(datos: BorradorMeta) {
  return [datos.propiedadId, datos.propiedadId, JSON.stringify(datos.fotoIds), datos.propiedadId];
}

function adjuntarBorrador(db: D1Database, id: string, mutacionId: string, datos: BorradorMeta) {
  const tipos = JSON.stringify(datos.plataformas);
  const vigente = `EXISTS (SELECT 1 FROM gestion_meta_contenidos WHERE id = ? AND mutacion_id = ?)`;
  return [
    db.prepare(`DELETE FROM gestion_meta_fotos WHERE contenido_id = ? AND ${vigente}`).bind(id, id, mutacionId),
    db.prepare(`INSERT INTO gestion_meta_fotos (contenido_id, foto_id, orden)
      SELECT ?, value, key FROM json_each(?) WHERE ${vigente}`).bind(id, JSON.stringify(datos.fotoIds), id, mutacionId),
    db.prepare(`DELETE FROM gestion_meta_destinos WHERE contenido_id = ? AND plataforma NOT IN (SELECT value FROM json_each(?)) AND ${vigente}`)
      .bind(id, tipos, id, mutacionId),
    db.prepare(`INSERT INTO gestion_meta_destinos (contenido_id, plataforma) SELECT ?, value FROM json_each(?) WHERE ${vigente}
      ON CONFLICT(contenido_id, plataforma) DO NOTHING`).bind(id, tipos, id, mutacionId),
  ];
}

function eventoMeta(db: D1Database, usuarioId: number | null, accion: string, id: string, mutacionId: string, detalle: Record<string, unknown>) {
  return db.prepare(`INSERT INTO log_eventos (usuario_id, accion, detalle)
    SELECT ?, ?, ? FROM gestion_meta_contenidos WHERE id = ? AND mutacion_id = ?`)
    .bind(usuarioId, accion, JSON.stringify({ id, ...detalle }), id, mutacionId);
}

async function recuperarCreacionMeta(db: D1Database, id: string, usuarioId: number, solicitudHash: string) {
  const existente = await db.prepare('SELECT autor_id, solicitud_hash FROM gestion_meta_contenidos WHERE id = ?')
    .bind(id).first<{ autor_id: number | null; solicitud_hash: string }>();
  if (!existente) return null;
  if (existente.autor_id !== usuarioId || existente.solicitud_hash !== solicitudHash) {
    throw new ErrorMeta('La solicitud ya se usó para otro borrador. Revisa el contenido guardado antes de volver a intentarlo.', 409);
  }
  return { creado: false, contenido: await obtenerContenido(db, id) };
}

async function registrarBorradorMeta(
  db: D1Database, id: string, datos: BorradorMeta, usuarioId: number, solicitudHash: string, duplicadoDe?: string,
) {
  const mutacionId = crypto.randomUUID();
  const [insert] = await db.batch([
    db.prepare(`INSERT INTO gestion_meta_contenidos (id, propiedad_id, autor_id, titulo, texto, formato, enlace, solicitud_hash, mutacion_id)
      SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${ADJUNTOS_VALIDOS} ON CONFLICT(id) DO NOTHING`)
      .bind(id, datos.propiedadId, usuarioId, datos.titulo, datos.texto, datos.formato, datos.enlace, solicitudHash, mutacionId, ...parametrosAdjuntos(datos)),
    ...adjuntarBorrador(db, id, mutacionId, datos),
    eventoMeta(db, usuarioId, duplicadoDe ? 'GESTION_META_DUPLICADA' : 'GESTION_META_CREADA', id, mutacionId, { plataformas: datos.plataformas, duplicadoDe }),
  ]);
  if (insert.meta.changes) return { creado: true, contenido: await obtenerContenido(db, id) };
  const repetido = await recuperarCreacionMeta(db, id, usuarioId, solicitudHash);
  if (repetido) return repetido;
  throw new ErrorMeta('La propiedad o alguna de sus fotos dejó de estar disponible.');
}

export async function crearBorradorMeta(id: string, datos: BorradorMeta, usuarioId: number) {
  const db = await obtenerDB();
  const { titulo, texto, formato, propiedadId, enlace, fotoIds, plataformas } = datos;
  const solicitudHash = await hashToken(JSON.stringify({
    tipo: 'crear', titulo, texto, formato, propiedadId, enlace, fotoIds, plataformas: [...plataformas].sort(),
  }));
  return registrarBorradorMeta(db, id, datos, usuarioId, solicitudHash);
}

export async function duplicarBorradorMeta(id: string, origenId: string, usuarioId: number) {
  const db = await obtenerDB();
  const solicitudHash = await hashToken(JSON.stringify({ tipo: 'duplicar', origenId }));
  const repetido = await recuperarCreacionMeta(db, id, usuarioId, solicitudHash);
  if (repetido) return repetido;
  const origen = await obtenerContenido(db, origenId);
  return registrarBorradorMeta(db, id, {
    titulo: `${origen.titulo.slice(0, 110)} (copia)`, texto: origen.texto, formato: origen.formato,
    propiedadId: origen.propiedadId, enlace: origen.enlace,
    fotoIds: origen.fotos.flatMap((foto) => foto ? [foto.id] : []),
    plataformas: origen.destinos.map((destino) => destino.plataforma),
  }, usuarioId, solicitudHash, origenId);
}

const ERROR_CAMBIO = 'El contenido cambió. Actualiza el panel y vuelve a intentarlo.';

export async function editarBorradorMeta(id: string, revision: number, datos: BorradorMeta, usuarioId: number) {
  const db = await obtenerDB();
  const mutacionId = crypto.randomUUID();
  const [update] = await db.batch([
    db.prepare(`UPDATE gestion_meta_contenidos SET propiedad_id = ?, titulo = ?, texto = ?, formato = ?, enlace = ?,
      revision = revision + 1, mutacion_id = ?, actualizado_en = strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id = ? AND revision = ? AND ${ADJUNTOS_VALIDOS}
      AND NOT EXISTS (SELECT 1 FROM gestion_meta_destinos WHERE contenido_id = ? AND estado NOT IN ('BORRADOR','CANCELADA'))`)
      .bind(datos.propiedadId, datos.titulo, datos.texto, datos.formato, datos.enlace, mutacionId, id, revision, ...parametrosAdjuntos(datos), id),
    ...adjuntarBorrador(db, id, mutacionId, datos),
    eventoMeta(db, usuarioId, 'GESTION_META_EDITADA', id, mutacionId, { plataformas: datos.plataformas }),
  ]);
  const contenido = await obtenerContenido(db, id);
  if (update.meta.changes) return contenido;
  if (contenido.revision !== revision) throw new ErrorMeta(ERROR_CAMBIO, 409);
  if (contenido.destinos.some((destino) => destino.estado !== 'BORRADOR' && destino.estado !== 'CANCELADA')) {
    throw new ErrorMeta('Cancela los ensayos pendientes o duplica el contenido para editarlo.', 409);
  }
  throw new ErrorMeta('La propiedad o alguna de sus fotos dejó de estar disponible.');
}

type AccionDestino = 'programar' | 'cancelar' | 'ensayar';

export async function cambiarDestinosMeta(
  id: string, revision: number, plataformas: PlataformaMeta[], accion: AccionDestino, usuarioId: number,
  programadaUtc: string | null = null, ahora = new Date(),
) {
  const db = await obtenerDB();
  const contenido = await obtenerContenido(db, id);
  if (contenido.revision !== revision) throw new ErrorMeta(ERROR_CAMBIO, 409);
  const ahoraUtc = ahora.toISOString();
  if (accion === 'programar' && (!programadaUtc || programadaUtc <= ahoraUtc)) throw new ErrorMeta('Selecciona una fecha y hora futura.');

  for (const plataforma of plataformas) {
    const destino = contenido.destinos.find((d) => d.plataforma === plataforma);
    const estados = accion === 'cancelar' ? ['PROGRAMADA', 'REQUIERE_REVISION'] : ['BORRADOR', 'CANCELADA'];
    if (!destino || !estados.includes(destino.estado)) throw new ErrorMeta(`La acción no está disponible para ${nombresMeta[plataforma]}.`, 409);
    if (accion === 'cancelar') continue;
    const problema = validarEnsayoMeta(contenido, plataforma);
    if (problema) throw new ErrorMeta(`${nombresMeta[plataforma]}. ${problema}`);
  }

  const mutacionId = crypto.randomUUID();
  const estado = accion === 'programar' ? 'PROGRAMADA' : accion === 'cancelar' ? 'CANCELADA' : 'ENSAYADA';
  const [update] = await db.batch([
    db.prepare(`UPDATE gestion_meta_contenidos SET revision = revision + 1, mutacion_id = ?, actualizado_en = ?
      WHERE id = ? AND revision = ? AND (? = 'cancelar' OR NOT EXISTS (
        SELECT 1 FROM gestion_meta_fotos WHERE contenido_id = ? AND foto_id IS NULL
      ))`).bind(mutacionId, ahoraUtc, id, revision, accion, id),
    db.prepare(`UPDATE gestion_meta_destinos SET estado = ?,
      programada_utc = CASE WHEN ? = 'CANCELADA' THEN programada_utc ELSE ? END,
      zona_horaria = CASE WHEN ? = 'CANCELADA' THEN zona_horaria ELSE ? END,
      ensayada_en = ?, motivo_revision = NULL
      WHERE contenido_id = ? AND plataforma IN (SELECT value FROM json_each(?))
      AND EXISTS (SELECT 1 FROM gestion_meta_contenidos WHERE id = ? AND mutacion_id = ?)`)
      .bind(estado, estado, programadaUtc, estado, programadaUtc ? ZONA_META : null, estado === 'ENSAYADA' ? ahoraUtc : null, id, JSON.stringify(plataformas), id, mutacionId),
    eventoMeta(db, usuarioId, `GESTION_META_${estado}`, id, mutacionId, { plataformas, programadaUtc }),
  ]);
  if (!update.meta.changes) throw new ErrorMeta(ERROR_CAMBIO, 409);
  return obtenerContenido(db, id);
}

/** Procesa sólo ensayos locales. Una revisión de contenido y cada destino vencido actúan como precondiciones. */
export async function procesarEnsayosMetaVencidos(db: D1Database, usuarioId: number | null = null, ahora = new Date()) {
  const ahoraUtc = ahora.toISOString();
  const { results } = await db.prepare(`SELECT contenido_id FROM gestion_meta_destinos
    WHERE estado = 'PROGRAMADA' AND programada_utc <= ? GROUP BY contenido_id ORDER BY MIN(programada_utc), contenido_id LIMIT ?`)
    .bind(ahoraUtc, MAX_PROCESAR).all<{ contenido_id: string }>();
  let procesados = 0;
  for (const { contenido_id: id } of results) {
    const contenido = await obtenerContenido(db, id);
    const pendientes = contenido.destinos.filter((d) => d.estado === 'PROGRAMADA' && d.programadaUtc && d.programadaUtc <= ahoraUtc);
    if (!pendientes.length) continue;
    const mutacionId = crypto.randomUUID();
    const cambios = pendientes.map(({ plataforma }) => {
      const motivo = validarEnsayoMeta(contenido, plataforma);
      return db.prepare(`UPDATE gestion_meta_destinos
        SET motivo_revision = COALESCE(?, CASE WHEN EXISTS (SELECT 1 FROM gestion_meta_fotos WHERE contenido_id = ? AND foto_id IS NULL)
          THEN 'Reemplaza las fotos que ya no están en el inventario.' END),
        estado = CASE WHEN COALESCE(?, CASE WHEN EXISTS (SELECT 1 FROM gestion_meta_fotos WHERE contenido_id = ? AND foto_id IS NULL)
          THEN 1 END) IS NULL THEN 'ENSAYADA' ELSE 'REQUIERE_REVISION' END,
        ensayada_en = CASE WHEN ? IS NULL AND NOT EXISTS (SELECT 1 FROM gestion_meta_fotos WHERE contenido_id = ? AND foto_id IS NULL) THEN ? END
        WHERE contenido_id = ? AND plataforma = ? AND estado = 'PROGRAMADA' AND programada_utc <= ?
        AND EXISTS (SELECT 1 FROM gestion_meta_contenidos WHERE id = ? AND mutacion_id = ?)`)
        .bind(motivo, id, motivo, id, motivo, id, ahoraUtc, id, plataforma, ahoraUtc, id, mutacionId);
    });
    const resultado = await db.batch([
      db.prepare('UPDATE gestion_meta_contenidos SET revision = revision + 1, mutacion_id = ?, actualizado_en = ? WHERE id = ? AND revision = ?')
        .bind(mutacionId, ahoraUtc, id, contenido.revision),
      ...cambios,
      eventoMeta(db, usuarioId, 'GESTION_META_AGENDA_PROCESADA', id, mutacionId, { plataformas: pendientes.map((d) => d.plataforma) }),
    ]);
    procesados += resultado.slice(1, 1 + cambios.length).reduce((total, fila) => total + fila.meta.changes, 0);
  }
  return { procesados, loteCompleto: results.length === MAX_PROCESAR };
}
