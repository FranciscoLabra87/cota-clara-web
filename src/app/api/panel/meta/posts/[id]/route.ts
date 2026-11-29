import { errorJson, json } from '@/lib/auth';
import { exigirGestionApi } from '@/lib/gestion/acceso';
import { cambiarDestinosMeta, editarBorradorMeta, leerBorradorMeta, plataformasDeMeta, resolverHorarioMeta } from '@/lib/gestion/meta';
import { cuerpoMeta, errorDeMeta } from '@/lib/gestion/meta-api';
import { esEnteroPositivoMeta, esIdMeta } from '@/lib/gestion/meta-modelo';

type Contexto = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Contexto) {
  const acceso = await exigirGestionApi(request, 'meta', { escritura: true });
  if (!acceso.ok) return acceso.respuesta;
  try {
    const { id } = await params;
    if (!esIdMeta(id)) return errorJson('Contenido inválido.', 400);
    const body = await cuerpoMeta(request);
    if (!esEnteroPositivoMeta(body.revision)) return errorJson('Revisión inválida.', 400);
    const contenido = await editarBorradorMeta(id, body.revision, leerBorradorMeta(body), acceso.sesion.usuario_id);
    return json({ contenido });
  } catch (error) {
    return errorDeMeta(error);
  }
}

export async function POST(request: Request, { params }: Contexto) {
  const acceso = await exigirGestionApi(request, 'meta', { escritura: true });
  if (!acceso.ok) return acceso.respuesta;
  try {
    const { id } = await params;
    if (!esIdMeta(id)) return errorJson('Contenido inválido.', 400);
    const { accion, revision, plataformas, horaLocal, ocurrencia } = await cuerpoMeta(request);
    if (!esEnteroPositivoMeta(revision)) return errorJson('Revisión inválida.', 400);
    if (accion !== 'programar' && accion !== 'cancelar' && accion !== 'ensayar') return errorJson('Acción inválida.', 400);
    const ahora = new Date();
    const fecha = accion === 'programar' ? resolverHorarioMeta(horaLocal, ocurrencia, ahora) : null;
    const contenido = await cambiarDestinosMeta(id, revision, plataformasDeMeta(plataformas), accion, acceso.sesion.usuario_id, fecha, ahora);
    return json({ contenido });
  } catch (error) {
    return errorDeMeta(error);
  }
}
