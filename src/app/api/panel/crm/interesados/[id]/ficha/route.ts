import { errorJson, json } from '@/lib/auth';
import { filaActividad, tareasAbiertasDeInteresados, type HistorialFicha } from '@/features/crm/filas';
import { actividadesDeInteresado, ErrorCrm, interesadoPorId } from '@/features/crm/servidor';
import { exigirEquipoApi, idDeRuta } from '@/lib/panel-api';
import { listarTareas } from '@/lib/tareas';

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Interesado no válido', 400);

  try {
    const [, actividades, tareas] = await Promise.all([
      interesadoPorId(id),
      actividadesDeInteresado(id),
      listarTareas({ interesadoId: id }),
    ]);
    const historial: HistorialFicha = {
      actividades: actividades.map(filaActividad),
      tareas: tareasAbiertasDeInteresados(tareas),
    };
    return json(historial);
  } catch (e) {
    if (e instanceof ErrorCrm) return errorJson(e.message, e.status);
    throw e;
  }
}
