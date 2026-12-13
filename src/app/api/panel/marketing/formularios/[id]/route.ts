import { errorJson, ipDe, json, registrar } from '@/lib/auth';
import { obtenerDB } from '@/lib/db';
import { asignarFormulario } from '@/lib/marketing';
import { pasarContactosAlCrm } from '@/lib/marketing-meta';
import { exigirEquipoApi } from '@/lib/panel-api';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

// Elige la ficha a cuyo CRM entran los contactos de un formulario de Meta, o
// la quita con `propiedadId: null`. Los contactos que ya estaban guardados
// entran al CRM en el acto, sin esperar a la próxima sincronización.
export async function PUT(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = (await params).id;
  if (!/^\d{1,30}$/.test(id)) return errorJson('Formulario no válido', 400);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorJson('Solicitud inválida', 400);
  }
  const propiedadId = body.propiedadId === null ? null : Number(body.propiedadId);
  if (propiedadId !== null && !(Number.isInteger(propiedadId) && propiedadId > 0)) return errorJson('Ficha no válida', 422);

  const resultado = await asignarFormulario(id, propiedadId);
  if (resultado === 'no-existe') return errorJson('Ese formulario no está sincronizado', 404);
  if (resultado === 'ficha-invalida') return errorJson('Esa ficha no existe o está dada de baja', 422);

  const alCrm = propiedadId === null ? 0 : await pasarContactosAlCrm(await obtenerDB());
  await registrar('MARKETING_FORMULARIO_ASIGNADO', {
    usuarioId: acceso.sesion.usuario_id,
    detalle: { formulario: id, propiedadId, alCrm },
    ip: ipDe(request),
  });
  return json({ ok: true, alCrm });
}
