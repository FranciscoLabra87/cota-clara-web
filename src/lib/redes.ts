import { obtenerDB } from './db';
import { publicar, type ContenidoPublicacion } from './meta';
import type { Red, Tono } from './redes-caption';

/**
 * El registro de lo que se publicó en redes, sobre D1.
 *
 * Existe para que no salga dos veces el mismo aviso. `media_publish` de Meta
 * no es idempotente: la fila se escribe en 'publicando' ANTES de llamar, con
 * el contenedor apenas se conoce. Si el Worker muere en medio, queda el rastro
 * y el reintento no republica a ciegas.
 */

export type EstadoPublicacion = 'publicando' | 'publicada' | 'error';

export type PublicacionRed = {
  id: number;
  propiedadId: number;
  red: Red;
  estado: EstadoPublicacion;
  tono: string;
  texto: string;
  fotos: string[];
  postId: string | null;
  contenedor: string | null;
  error: string | null;
  usuarioId: number | null;
  creadaEn: string;
  publicadaEn: string | null;
};

type Fila = {
  id: number;
  propiedad_id: number;
  red: Red;
  estado: EstadoPublicacion;
  tono: string;
  texto: string;
  fotos: string;
  post_id: string | null;
  contenedor: string | null;
  error: string | null;
  usuario_id: number | null;
  creada_en: string;
  publicada_en: string | null;
};

function hidratar(f: Fila): PublicacionRed {
  let fotos: string[] = [];
  try {
    const leido = JSON.parse(f.fotos);
    if (Array.isArray(leido)) fotos = leido.filter((x): x is string => typeof x === 'string');
  } catch {
    fotos = [];
  }
  return {
    id: f.id,
    propiedadId: f.propiedad_id,
    red: f.red,
    estado: f.estado,
    tono: f.tono,
    texto: f.texto,
    fotos,
    postId: f.post_id,
    contenedor: f.contenedor,
    error: f.error,
    usuarioId: f.usuario_id,
    creadaEn: f.creada_en,
    publicadaEn: f.publicada_en,
  };
}

const COLUMNAS = `id, propiedad_id, red, estado, tono, texto, fotos, post_id,
  contenedor, error, usuario_id, creada_en, publicada_en`;

/** Lo que ya se mandó de una propiedad, lo más nuevo primero. */
export async function publicacionesDe(propiedadId: number): Promise<PublicacionRed[]> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(`SELECT ${COLUMNAS} FROM redes_publicaciones WHERE propiedad_id = ? ORDER BY id DESC`)
    .bind(propiedadId)
    .all<Fila>();
  return (results ?? []).map(hidratar);
}

/** Todo lo publicado con éxito, para pintar el estado del listado de una vez. */
export async function publicadasPorPropiedad(): Promise<Map<string, string>> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(`SELECT propiedad_id, red, MAX(publicada_en) AS cuando
              FROM redes_publicaciones WHERE estado = 'publicada'
              GROUP BY propiedad_id, red`)
    .all<{ propiedad_id: number; red: Red; cuando: string }>();
  const mapa = new Map<string, string>();
  for (const f of results ?? []) mapa.set(`${f.propiedad_id}:${f.red}`, f.cuando);
  return mapa;
}

/** Si ya salió, con qué fecha. Null si nunca se publicó en esa red. */
export async function yaPublicada(propiedadId: number, red: Red): Promise<string | null> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT publicada_en FROM redes_publicaciones
              WHERE propiedad_id = ? AND red = ? AND estado = 'publicada'
              ORDER BY id DESC LIMIT 1`)
    .bind(propiedadId, red)
    .first<{ publicada_en: string | null }>();
  return fila?.publicada_en ?? null;
}

export type Intento = {
  propiedadId: number;
  red: Red;
  tono: Tono;
  contenido: ContenidoPublicacion;
  usuarioId: number | null;
};

/** Deja el rastro antes de salir a Meta y devuelve el id de la fila. */
export async function anotarIntento(intento: Intento): Promise<number> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`INSERT INTO redes_publicaciones (propiedad_id, red, estado, tono, texto, fotos, usuario_id)
              VALUES (?, ?, 'publicando', ?, ?, ?, ?) RETURNING id`)
    .bind(
      intento.propiedadId,
      intento.red,
      intento.tono,
      intento.contenido.texto,
      JSON.stringify(intento.contenido.fotos),
      intento.usuarioId,
    )
    .first<{ id: number }>();
  if (!fila) throw new Error('No se pudo anotar la publicación');
  return fila.id;
}

export async function marcarPublicada(id: number, postId: string, contenedor?: string): Promise<void> {
  const db = await obtenerDB();
  await db
    .prepare(`UPDATE redes_publicaciones
              SET estado = 'publicada', post_id = ?, contenedor = ?, error = NULL,
                  publicada_en = datetime('now')
              WHERE id = ?`)
    .bind(postId, contenedor ?? null, id)
    .run();
}

export async function marcarError(id: number, error: string): Promise<void> {
  const db = await obtenerDB();
  await db
    .prepare(`UPDATE redes_publicaciones SET estado = 'error', error = ? WHERE id = ?`)
    .bind(error.slice(0, 500), id)
    .run();
}

export type ResultadoEnvio =
  | { ok: true; publicacionId: number; postId: string }
  | { ok: false; publicacionId: number | null; error: string; reintentable: boolean; repetida?: true };

/**
 * Publica una propiedad en una red y deja el registro. Por defecto se niega a
 * repetir: publicar dos veces el mismo aviso es el error que más se nota y el
 * que no se puede deshacer.
 */
export async function publicarPropiedad(
  intento: Intento,
  opciones: { permitirRepetir?: boolean } = {},
): Promise<ResultadoEnvio> {
  if (!opciones.permitirRepetir) {
    const cuando = await yaPublicada(intento.propiedadId, intento.red);
    if (cuando) {
      return {
        ok: false,
        publicacionId: null,
        error: `Esta propiedad ya se publicó en ${intento.red} el ${cuando}.`,
        reintentable: false,
        repetida: true,
      };
    }
  }

  const publicacionId = await anotarIntento(intento);
  const resultado = await publicar(intento.red, intento.contenido);

  if (resultado.ok) {
    await marcarPublicada(publicacionId, resultado.id, resultado.contenedor);
    return { ok: true, publicacionId, postId: resultado.id };
  }

  await marcarError(publicacionId, resultado.error);
  return { ok: false, publicacionId, error: resultado.error, reintentable: resultado.reintentable };
}
