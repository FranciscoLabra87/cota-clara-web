import { validarEvento } from '@/features/agenda/modelo';
import { actualizarEvento } from '@/features/agenda/servidor';
import { errorJson, json } from '@/lib/auth';
import { exigirEquipoApi, idDeRuta } from '@/lib/panel-api';

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Evento no válido', 400);
  const body = await request.json().catch(() => undefined);
  if (body === undefined) return errorJson('Solicitud inválida', 400);
  const validacion = validarEvento(body);
  if (!validacion.ok) return errorJson(validacion.error, 422);

  const evento = await actualizarEvento(id, validacion.datos);
  if (!evento) return errorJson('No encontramos el evento', 404);
  return json({ ok: true, evento });
}
