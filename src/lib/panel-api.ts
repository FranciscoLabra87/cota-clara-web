import { errorJson, esAdmin, esEquipo, sesionDeRequest, type Sesion } from './auth';

// Los tres chequeos que repite cada endpoint del panel. Devuelve la respuesta
// de error ya armada en vez de lanzarla, para que la ruta decida cuándo cortar.
export async function exigirSesionApi(
  request: Request,
): Promise<{ ok: true; sesion: Sesion } | { ok: false; respuesta: Response }> {
  const sesion = await sesionDeRequest(request);
  if (!sesion) return { ok: false, respuesta: errorJson('No autenticado', 401) };
  if (sesion.password_temporal) {
    return { ok: false, respuesta: errorJson('Primero cambia tu contraseña', 403, { code: 'PASSWORD_CHANGE_REQUIRED' }) };
  }
  return { ok: true, sesion };
}

type Acceso = { ok: true; sesion: Sesion } | { ok: false; respuesta: Response };

/** Como exigirSesionApi, pero cierra la puerta al BROKER, que es externo. */
export async function exigirEquipoApi(request: Request): Promise<Acceso> {
  const acceso = await exigirSesionApi(request);
  if (!acceso.ok) return acceso;
  if (!esEquipo(acceso.sesion.rol)) return { ok: false, respuesta: errorJson('No tienes permiso para esta acción', 403) };
  return acceso;
}

/** Solo administradores. */
export async function exigirAdminApi(request: Request): Promise<Acceso> {
  const acceso = await exigirSesionApi(request);
  if (!acceso.ok) return acceso;
  if (!esAdmin(acceso.sesion.rol)) return { ok: false, respuesta: errorJson('No tienes permiso para esta acción', 403) };
  return acceso;
}

/** Id numérico de la URL. Devuelve null si no sirve. */
export function idDeRuta(valor: string): number | null {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 ? id : null;
}
