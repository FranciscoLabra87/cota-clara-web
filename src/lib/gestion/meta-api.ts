import { errorJson } from '@/lib/auth';
import { ErrorMeta } from './meta';

export async function cuerpoMeta(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ErrorMeta('Solicitud inválida.', 400);
  return body as Record<string, unknown>;
}

export function errorDeMeta(error: unknown): Response {
  if (error instanceof ErrorMeta) return errorJson(error.message, error.status);
  throw error;
}
