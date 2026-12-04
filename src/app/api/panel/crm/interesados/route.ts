import { errorJson, ipDe, json, registrar } from '@/lib/auth';
import { esEtapa, validarInteresado } from '@/features/crm/modelo';
import { crearInteresado, ErrorCrm } from '@/features/crm/servidor';
import { exigirEquipoApi, idDeRuta } from '@/lib/panel-api';

export const dynamic = 'force-dynamic';

// Agrega un interesado al tablero de una propiedad. Lo puede hacer cualquiera
// del equipo: el CRM es compartido.
export async function POST(request: Request) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  let entrada: unknown;
  try {
    entrada = await request.json();
  } catch {
    return errorJson('Solicitud inválida', 400);
  }
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) return errorJson('Solicitud inválida', 400);
  const body = entrada as Record<string, unknown>;

  const propiedadId = idDeRuta(String(body.propiedadId ?? ''));
  if (!propiedadId) return errorJson('Propiedad no válida', 400);

  const validacion = validarInteresado(body, { correoObligatorio: true });
  if (!validacion.ok) return errorJson(validacion.error, 422);

  const { etapa } = body;
  if (etapa !== undefined && !esEtapa(etapa)) return errorJson('La etapa no es válida', 422);
  const nota = typeof body.nota === 'string' ? body.nota.trim() : '';

  try {
    const id = await crearInteresado(propiedadId, validacion.datos, acceso.sesion.usuario_id, { etapa, nota });
    // En la bitácora van los ids, no el nombre ni el teléfono del cliente.
    await registrar('CRM_INTERESADO_CREADO', { usuarioId: acceso.sesion.usuario_id, detalle: { id, propiedadId }, ip: ipDe(request) });
    return json({ ok: true, id }, 201);
  } catch (e) {
    if (e instanceof ErrorCrm) return errorJson(e.message, e.status);
    throw e;
  }
}
