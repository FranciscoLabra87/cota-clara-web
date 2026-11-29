import { json } from '@/lib/auth';
import { obtenerDB } from '@/lib/db';
import { exigirGestionApi } from '@/lib/gestion/acceso';
import { procesarEnsayosMetaVencidos } from '@/lib/gestion/meta';

export async function POST(request: Request) {
  const acceso = await exigirGestionApi(request, 'meta', { escritura: true });
  if (!acceso.ok) return acceso.respuesta;
  return json(await procesarEnsayosMetaVencidos(await obtenerDB(), acceso.sesion.usuario_id));
}
