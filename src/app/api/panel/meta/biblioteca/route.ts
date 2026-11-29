import { errorJson, json } from '@/lib/auth';
import { exigirGestionApi } from '@/lib/gestion/acceso';
import { fotosDeMeta } from '@/lib/gestion/meta';
import { esEnteroPositivoMeta } from '@/lib/gestion/meta-modelo';

export async function GET(request: Request) {
  const acceso = await exigirGestionApi(request, 'meta');
  if (!acceso.ok) return acceso.respuesta;
  const propiedadId = Number(new URL(request.url).searchParams.get('propiedad'));
  if (!esEnteroPositivoMeta(propiedadId)) return errorJson('Propiedad inválida.', 400);
  return json({ fotos: await fotosDeMeta(propiedadId) });
}
