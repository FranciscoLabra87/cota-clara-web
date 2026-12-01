import { getCloudflareContext } from '@opennextjs/cloudflare';

// Acceso a los bindings de Cloudflare. Va aparte de auth.ts para que los
// módulos de datos no arrastren next/headers solo por leer la base.

export async function obtenerDB(): Promise<D1Database> {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

export async function obtenerFotos(): Promise<R2Bucket> {
  const { env } = await getCloudflareContext({ async: true });
  return env.FOTOS;
}

/**
 * El transformador de imágenes de Cloudflare, para generar las versiones
 * reducidas de las fotos. Puede no estar (en `next dev` el binding local no
 * siempre transforma), así que quien lo use tiene que poder seguir sin él.
 */
export async function obtenerImagenes(): Promise<ImagesBinding | null> {
  const { env } = await getCloudflareContext({ async: true });
  return env.IMAGES ?? null;
}

/** El contexto de ejecución, para dejar trabajo corriendo tras la respuesta. */
export async function obtenerCtx(): Promise<ExecutionContext> {
  const { ctx } = await getCloudflareContext({ async: true });
  return ctx;
}
