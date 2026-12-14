import { errorJson, ipDe, json, registrar } from '@/lib/auth';
import { crearLead, ErrorLead, validarLead } from '@/lib/agenda-leads';
import { exigirEquipoApi } from '@/lib/panel-api';

export const dynamic = 'force-dynamic';

// Suma un lead a la agenda. Solo el equipo: son datos de personas que no
// llegaron por el enlace de ningún broker.
export async function POST(request: Request) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorJson('Solicitud inválida', 400);
  }

  const validacion = validarLead(body);
  if (!validacion.ok) return errorJson(validacion.error, 422);

  try {
    const id = await crearLead(validacion.datos, acceso.sesion.usuario_id);
    // En la bitácora va solo el id, nunca el nombre ni el teléfono.
    await registrar('LEAD_CREADO', { usuarioId: acceso.sesion.usuario_id, detalle: { id }, ip: ipDe(request) });
    return json({ ok: true, id }, 201);
  } catch (e) {
    if (e instanceof ErrorLead) return errorJson(e.message, e.status);
    throw e;
  }
}
