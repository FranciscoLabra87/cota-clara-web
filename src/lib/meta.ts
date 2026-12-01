import type { Red } from './redes-caption';

/**
 * La puerta única hacia Meta: publicar en la Página de Facebook y en la cuenta
 * de Instagram. Con `fetch` y sin paquete, igual que `correo.ts` con Resend:
 * un SDK de Node no corre en workerd y el Worker ya va justo de tamaño.
 *
 * Nada de esto lanza. Todo devuelve un resultado, porque el que llama necesita
 * guardar el estado de la publicación aunque Meta falle.
 */

/** Se sube de una sola vez acá. Meta mantiene cada versión unos dos años. */
export const VERSION_GRAPH = 'v23.0';
const GRAPH = `https://graph.facebook.com/${VERSION_GRAPH}`;

export type CuentasMeta = { pageId: string; igId: string; token: string };

function cuentas(): CuentasMeta | null {
  const pageId = process.env.META_PAGE_ID?.trim();
  const igId = process.env.META_IG_ID?.trim();
  const token = process.env.META_TOKEN?.trim();
  return pageId && igId && token ? { pageId, igId, token } : null;
}

/** Indica si hay por dónde publicar; no prueba el token contra Meta. */
export function configuracionMeta(): { lista: true } | { lista: false; detalle: string } {
  const faltan = [
    !process.env.META_PAGE_ID?.trim() && 'META_PAGE_ID',
    !process.env.META_IG_ID?.trim() && 'META_IG_ID',
    !process.env.META_TOKEN?.trim() && 'META_TOKEN',
  ].filter(Boolean);
  return faltan.length ? { lista: false, detalle: `Faltan los secretos ${faltan.join(', ')}.` } : { lista: true };
}

/** Lo que se publica: el texto ya armado y las fotos como URLs públicas absolutas. */
export type ContenidoPublicacion = { texto: string; fotos: string[] };

export type PublicacionHecha = {
  ok: true;
  /** El id del post en Meta. */
  id: string;
  /**
   * El contenedor de Instagram que se publicó. Se guarda antes de publicar:
   * si el Worker muere entre el publish y el registro, el reintento puede
   * preguntar por este id en vez de publicar dos veces.
   */
  contenedor?: string;
};

export type FalloPublicacion = { ok: false; error: string; codigo?: number; reintentable: boolean };

export type ResultadoPublicacion = PublicacionHecha | FalloPublicacion;

type ErrorMeta = { message?: string; code?: number; error_subcode?: number; type?: string };

/** Códigos que valen la pena reintentar: transitorios y topes de frecuencia. */
const CODIGOS_REINTENTABLES = new Set([1, 2, 4, 17, 32, 341, 613]);

function fallo(error: string, codigo?: number, http?: number): FalloPublicacion {
  const reintentable = (codigo != null && CODIGOS_REINTENTABLES.has(codigo)) || (http != null && http >= 500);
  return { ok: false, error, codigo, reintentable };
}

/** Una llamada a Graph. Devuelve el JSON o un fallo ya clasificado. */
async function llamar(
  ruta: string,
  token: string,
  cuerpo?: Record<string, string>,
): Promise<{ ok: true; datos: Record<string, unknown> } | { ok: false; fallo: FalloPublicacion }> {
  const url = `${GRAPH}/${ruta}`;
  let res: Response;
  try {
    res = cuerpo
      ? await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ ...cuerpo, access_token: token }),
        })
      : await fetch(`${url}${url.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`);
  } catch (e) {
    return { ok: false, fallo: fallo(`No se pudo contactar a Meta: ${e instanceof Error ? e.message : 'error de red'}`, undefined, 503) };
  }

  let datos: Record<string, unknown>;
  try {
    datos = (await res.json()) as Record<string, unknown>;
  } catch {
    return { ok: false, fallo: fallo(`Meta respondió ${res.status} sin JSON.`, undefined, res.status) };
  }

  if (!res.ok || datos.error) {
    const err = (datos.error ?? {}) as ErrorMeta;
    return { ok: false, fallo: fallo(err.message ?? `Meta respondió ${res.status}.`, err.code, res.status) };
  }
  return { ok: true, datos };
}

/**
 * Facebook: cada foto se sube sin publicar y después se arma un post que las
 * adjunta todas. Meta descarga las fotos desde su URL, así que por el Worker no
 * pasa ni un byte.
 */
export async function publicarEnFacebook(contenido: ContenidoPublicacion): Promise<ResultadoPublicacion> {
  const cuenta = cuentas();
  if (!cuenta) return fallo('Falta la configuración de Meta.');
  if (!contenido.fotos.length) return fallo('Una publicación de Facebook necesita al menos una foto.');

  const adjuntos: string[] = [];
  for (const foto of contenido.fotos) {
    const subida = await llamar(`${cuenta.pageId}/photos`, cuenta.token, { url: foto, published: 'false' });
    if (!subida.ok) return subida.fallo;
    const id = subida.datos.id;
    if (typeof id !== 'string') return fallo('Meta no devolvió el id de una foto.');
    adjuntos.push(id);
  }

  const cuerpo: Record<string, string> = { message: contenido.texto };
  adjuntos.forEach((id, i) => { cuerpo[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id }); });

  const post = await llamar(`${cuenta.pageId}/feed`, cuenta.token, cuerpo);
  if (!post.ok) return post.fallo;
  const id = post.datos.id;
  return typeof id === 'string' ? { ok: true, id } : fallo('Meta no devolvió el id del post.');
}

/**
 * Instagram: un contenedor por foto, un contenedor de carrusel y recién
 * entonces el publish. Con una sola foto el carrusel se salta.
 */
export async function publicarEnInstagram(contenido: ContenidoPublicacion): Promise<ResultadoPublicacion> {
  const cuenta = cuentas();
  if (!cuenta) return fallo('Falta la configuración de Meta.');
  if (!contenido.fotos.length) return fallo('Una publicación de Instagram necesita al menos una foto.');
  if (contenido.fotos.length > 10) return fallo('Un carrusel de Instagram admite hasta 10 fotos.');

  let contenedor: string;

  if (contenido.fotos.length === 1) {
    const uno = await llamar(`${cuenta.igId}/media`, cuenta.token, {
      image_url: contenido.fotos[0],
      caption: contenido.texto,
    });
    if (!uno.ok) return uno.fallo;
    if (typeof uno.datos.id !== 'string') return fallo('Meta no devolvió el contenedor de la foto.');
    contenedor = uno.datos.id;
  } else {
    const hijos: string[] = [];
    for (const foto of contenido.fotos) {
      const hijo = await llamar(`${cuenta.igId}/media`, cuenta.token, {
        image_url: foto,
        is_carousel_item: 'true',
      });
      if (!hijo.ok) return hijo.fallo;
      if (typeof hijo.datos.id !== 'string') return fallo('Meta no devolvió el contenedor de una foto.');
      hijos.push(hijo.datos.id);
    }

    const carrusel = await llamar(`${cuenta.igId}/media`, cuenta.token, {
      media_type: 'CAROUSEL',
      children: hijos.join(','),
      caption: contenido.texto,
    });
    if (!carrusel.ok) return carrusel.fallo;
    if (typeof carrusel.datos.id !== 'string') return fallo('Meta no devolvió el contenedor del carrusel.');
    contenedor = carrusel.datos.id;
  }

  const publicado = await llamar(`${cuenta.igId}/media_publish`, cuenta.token, { creation_id: contenedor });
  // El contenedor viaja también en el fallo: con él se puede averiguar después
  // si el post salió igual, en vez de reintentar a ciegas y duplicar.
  if (!publicado.ok) return { ...publicado.fallo, error: `${publicado.fallo.error} (contenedor ${contenedor})` };
  const id = publicado.datos.id;
  return typeof id === 'string' ? { ok: true, id, contenedor } : fallo('Meta no devolvió el id de la publicación.');
}

export function publicar(red: Red, contenido: ContenidoPublicacion): Promise<ResultadoPublicacion> {
  return red === 'facebook' ? publicarEnFacebook(contenido) : publicarEnInstagram(contenido);
}

export type CuotaInstagram = { usadas: number; tope: number; quedan: number };

/**
 * Cuántas publicaciones quedan en las últimas 24 horas. Hay que preguntarlo:
 * la documentación de Meta dice 50 en una página y 100 en otra, y solo la
 * cuenta sabe cuál le toca.
 */
export async function cuotaInstagram(): Promise<CuotaInstagram | null> {
  const cuenta = cuentas();
  if (!cuenta) return null;

  const res = await llamar(`${cuenta.igId}/content_publishing_limit?fields=quota_usage,config`, cuenta.token);
  if (!res.ok) return null;

  const fila = Array.isArray(res.datos.data) ? (res.datos.data[0] as Record<string, unknown> | undefined) : undefined;
  if (!fila) return null;

  const usadas = Number(fila.quota_usage ?? 0);
  const config = (fila.config ?? {}) as { quota_total?: number };
  const tope = Number(config.quota_total ?? 0);
  if (!Number.isFinite(usadas) || !Number.isFinite(tope) || tope <= 0) return null;

  return { usadas, tope, quedan: Math.max(0, tope - usadas) };
}
