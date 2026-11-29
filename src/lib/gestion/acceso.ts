import { getCloudflareContext } from '@opennextjs/cloudflare';
import { notFound } from 'next/navigation';
import { errorJson, esAdmin } from '@/lib/auth';
import { exigirSesion } from '@/lib/guardias';
import { exigirSesionApi } from '@/lib/panel-api';

const variables = {
  difusion: 'GESTION_DIFUSION_HABILITADA',
  meta: 'GESTION_META_HABILITADA',
} as const;

type ModuloGestion = keyof typeof variables;
type VariablesGestion = Partial<Record<(typeof variables)[ModuloGestion], string>>;

export async function modulosGestion() {
  const contexto = await getCloudflareContext({ async: true });
  const env: CloudflareEnv & VariablesGestion = contexto.env;
  const habilitado = (variable: (typeof variables)[ModuloGestion]) => {
    const valor = env[variable] ?? (process.env.NODE_ENV === 'development' ? process.env[variable] : undefined);
    return valor === 'true';
  };
  return { difusion: habilitado(variables.difusion), meta: habilitado(variables.meta) };
}

export async function gestionHabilitada(modulo: ModuloGestion) {
  return (await modulosGestion())[modulo];
}

export async function exigirGestionPagina(modulo: ModuloGestion) {
  const sesion = await exigirSesion();
  if (!(await gestionHabilitada(modulo))) notFound();
  return sesion;
}

export async function exigirGestionApi(
  request: Request,
  modulo: ModuloGestion,
  { escritura = false, soloAdmin = false }: { escritura?: boolean; soloAdmin?: boolean } = {},
): ReturnType<typeof exigirSesionApi> {
  const acceso = await exigirSesionApi(request);
  if (!acceso.ok) return acceso;
  if (!(await gestionHabilitada(modulo))) {
    return { ok: false, respuesta: errorJson('Módulo deshabilitado', 404) };
  }
  if (soloAdmin && !esAdmin(acceso.sesion.rol)) {
    return { ok: false, respuesta: errorJson('Esta acción requiere una cuenta de administrador', 403) };
  }
  if (escritura && request.headers.get('Origin') !== new URL(request.url).origin) {
    return { ok: false, respuesta: errorJson('Origen de solicitud no permitido', 403) };
  }
  return acceso;
}
