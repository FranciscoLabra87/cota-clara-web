import { obtenerCtx, obtenerFotos, obtenerImagenes } from '@/lib/db';
import { anchoPedido, claveDerivada, type AnchoFoto } from '@/lib/foto-url';
import { claveValida } from '@/lib/imagenes';

// Entrega las fotos guardadas en R2. El bucket no es público: todo pasa por
// acá, así que la clave que llega por URL se valida contra el mismo formato
// que genera claveFoto() antes de tocar el bucket.
//
// Con ?w= devuelve la foto reducida a ese ancho en WEBP, que es lo que pide
// el cargador de next/image. La reducida se genera una sola vez con el
// binding IMAGES y queda guardada en R2 bajo derivadas/<ancho>/…: las visitas
// siguientes la leen del bucket y no vuelven a transformar nada, que es lo
// que Cloudflare cobra. Si algo falla, se entrega el original y listo.

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ clave: string[] }> };

// Las claves del panel llevan UUID y las importadas un hash de contenido: en
// ambos casos el archivo es inmutable, y la reducida de un inmutable también.
const INMUTABLE = 'public, max-age=31536000, immutable';

/** La reducida guardada, o null si todavía no existe. */
async function reducidaGuardada(bucket: R2Bucket, clave: string, ancho: AnchoFoto) {
  const objeto = await bucket.get(claveDerivada(clave, ancho));
  if (!objeto) return null;
  return { cuerpo: objeto.body as ReadableStream, etag: objeto.httpEtag };
}

/**
 * Genera la reducida y la deja en R2 para las próximas visitas. Devuelve null
 * ante cualquier problema (sin binding, formato que el transformador no lee,
 * foto rota): quien llama entrega el original.
 */
async function generarReducida(bucket: R2Bucket, clave: string, ancho: AnchoFoto) {
  const imagenes = await obtenerImagenes();
  if (!imagenes) return null;

  const original = await bucket.get(clave);
  if (!original?.body) return null;

  try {
    const salida = await imagenes
      .input(original.body)
      // scale-down para no agrandar una foto chica: las importadas vienen de
      // 800 px y pedirles 1.920 solo las dejaría borrosas y más pesadas.
      .transform({ width: ancho, fit: 'scale-down' })
      .output({ format: 'image/webp', quality: 78 });

    const bytes = await salida.response().arrayBuffer();
    // El guardado no bloquea la respuesta: esta visita ya tiene sus bytes.
    const ctx = await obtenerCtx();
    ctx.waitUntil(
      bucket
        .put(claveDerivada(clave, ancho), bytes, {
          httpMetadata: { contentType: 'image/webp', cacheControl: INMUTABLE },
        })
        .catch(() => undefined),
    );
    return bytes;
  } catch {
    return null;
  }
}

function conCabeceras(cuerpo: BodyInit | null, tipo: string, etag: string | null, request: Request) {
  const cabeceras = new Headers();
  cabeceras.set('Content-Type', tipo);
  cabeceras.set('X-Content-Type-Options', 'nosniff');
  cabeceras.set('Cache-Control', INMUTABLE);
  if (etag) cabeceras.set('ETag', etag);
  if (etag && request.headers.get('If-None-Match') === etag) {
    return new Response(null, { status: 304, headers: cabeceras });
  }
  return new Response(cuerpo, { headers: cabeceras });
}

export async function GET(request: Request, { params }: Params) {
  const clave = (await params).clave.join('/');
  if (!claveValida(clave)) return new Response('No encontrada', { status: 404 });

  const bucket = await obtenerFotos();
  const ancho = anchoPedido(new URL(request.url).searchParams.get('w'));

  if (ancho) {
    const guardada = await reducidaGuardada(bucket, clave, ancho);
    if (guardada) return conCabeceras(guardada.cuerpo, 'image/webp', guardada.etag, request);

    const recien = await generarReducida(bucket, clave, ancho);
    if (recien) return conCabeceras(recien, 'image/webp', null, request);
    // Sin reducida se sigue de largo y se entrega el original.
  }

  const objeto = await bucket.get(clave);
  if (!objeto) return new Response('No encontrada', { status: 404 });

  const cabeceras = new Headers();
  objeto.writeHttpMetadata(cabeceras);
  // El tipo lo fijó el servidor al subir, tras mirar los bytes reales.
  cabeceras.set('Content-Type', objeto.httpMetadata?.contentType ?? 'application/octet-stream');
  cabeceras.set('X-Content-Type-Options', 'nosniff');
  cabeceras.set('ETag', objeto.httpEtag);
  cabeceras.set('Cache-Control', INMUTABLE);

  if (request.headers.get('If-None-Match') === objeto.httpEtag) {
    return new Response(null, { status: 304, headers: cabeceras });
  }

  return new Response(objeto.body, { headers: cabeceras });
}
