import { errorJson, json } from '@/lib/auth';
import { esTipoManual, MAX_DETALLE } from '@/features/crm/modelo';
import { ErrorCrm, registrarActividad } from '@/features/crm/servidor';
import { exigirEquipoApi, idDeRuta } from '@/lib/panel-api';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

// Anota una llamada, una visita física, un mensaje o una nota. Quién la hizo
// sale de la sesión, no del formulario.
export async function POST(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Interesado no válido', 400);

  let entrada: unknown;
  try {
    entrada = await request.json();
  } catch {
    return errorJson('Solicitud inválida', 400);
  }
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return errorJson('Solicitud inválida', 400);
  const body = entrada as Record<string, unknown>;

  if (!esTipoManual(body.tipo)) return errorJson('Elige qué quieres registrar', 422);
  const detalle = typeof body.detalle === 'string' ? body.detalle.trim() : '';
  if (detalle.length > MAX_DETALLE) return errorJson(`La observación pasa de ${MAX_DETALLE} caracteres`, 422);

  try {
    const actividadId = await registrarActividad(id, body.tipo, detalle, acceso.sesion.usuario_id);
    return json({ ok: true, id: actividadId }, 201);
  } catch (e) {
    if (e instanceof ErrorCrm) return errorJson(e.message, e.status);
    throw e;
  }
}
