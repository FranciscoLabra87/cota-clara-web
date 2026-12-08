import { validarEvento } from '@/features/agenda/modelo';
import { crearEvento } from '@/features/agenda/servidor';
import { errorJson, json } from '@/lib/auth';
import { exigirEquipoApi } from '@/lib/panel-api';

export async function POST(request: Request) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const body = await request.json().catch(() => undefined);
  if (body === undefined) return errorJson('Solicitud inválida', 400);
  const validacion = validarEvento(body);
  if (!validacion.ok) return errorJson(validacion.error, 422);

  const evento = await crearEvento(validacion.datos, acceso.sesion.usuario_id);
  return json({ ok: true, evento }, 201);
}
