import { errorJson, ipDe, json, registrar } from '@/lib/auth';
import { actualizarLead, borrarLead, cambiarEstadoLead, ErrorLead, esEstadoLead, validarLead } from '@/lib/agenda-leads';
import { exigirEquipoApi, idDeRuta } from '@/lib/panel-api';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

// Con solo `estado` lo cambia de estado; con el resto, guarda lo editado.
export async function PATCH(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Lead no válido', 400);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorJson('Solicitud inválida', 400);
  }

  try {
    if (Object.keys(body).length === 1 && 'estado' in body) {
      if (!esEstadoLead(body.estado)) return errorJson('El estado no es válido', 422);
      await cambiarEstadoLead(id, body.estado);
      return json({ ok: true });
    }

    const validacion = validarLead(body);
    if (!validacion.ok) return errorJson(validacion.error, 422);
    await actualizarLead(id, validacion.datos);
    return json({ ok: true });
  } catch (e) {
    if (e instanceof ErrorLead) return errorJson(e.message, e.status);
    throw e;
  }
}

// Cualquiera del equipo lo puede borrar: la agenda es de trabajo, no un registro.
export async function DELETE(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Lead no válido', 400);

  try {
    await borrarLead(id);
    await registrar('LEAD_BORRADO', { usuarioId: acceso.sesion.usuario_id, detalle: { id }, ip: ipDe(request) });
    return json({ ok: true });
  } catch (e) {
    if (e instanceof ErrorLead) return errorJson(e.message, e.status);
    throw e;
  }
}
