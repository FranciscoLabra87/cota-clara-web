import { errorJson, json } from '@/lib/auth';
import { exigirGestionApi } from '@/lib/gestion/acceso';
import { crearBorradorMeta, duplicarBorradorMeta, leerBorradorMeta, listarContenidosMeta } from '@/lib/gestion/meta';
import { cuerpoMeta, errorDeMeta } from '@/lib/gestion/meta-api';
import { esEnteroPositivoMeta, esIdMeta } from '@/lib/gestion/meta-modelo';

export async function GET(request: Request) {
  const acceso = await exigirGestionApi(request, 'meta');
  if (!acceso.ok) return acceso.respuesta;
  const valor = new URL(request.url).searchParams.get('propiedad');
  const propiedad = valor === null ? null : Number(valor);
  if (propiedad !== null && !esEnteroPositivoMeta(propiedad)) return errorJson('Propiedad inválida.', 400);
  return json(await listarContenidosMeta(propiedad));
}

export async function POST(request: Request) {
  const acceso = await exigirGestionApi(request, 'meta', { escritura: true });
  if (!acceso.ok) return acceso.respuesta;
  try {
    const body = await cuerpoMeta(request);
    const { id, duplicarId } = body;
    if (!esIdMeta(id)) return errorJson('Identificador de solicitud inválido.', 400);
    if (duplicarId !== undefined && (!esIdMeta(duplicarId) || id === duplicarId)) return errorJson('Contenido de origen inválido.', 400);
    const usuarioId = acceso.sesion.usuario_id;
    const { creado, contenido } = duplicarId === undefined
      ? await crearBorradorMeta(id, leerBorradorMeta(body), usuarioId)
      : await duplicarBorradorMeta(id, duplicarId, usuarioId);
    return json({ contenido }, creado ? 201 : 200);
  } catch (error) {
    return errorDeMeta(error);
  }
}
