import { errorJson, ipDe, json, registrar } from '@/lib/auth';
import { exigirSesionApi, idDeRuta } from '@/lib/panel-api';
import { darDeBaja, propiedadPorId, reactivarPropiedad } from '@/lib/propiedades';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * Da de baja o reactiva una propiedad. Reactivarla la deja en BORRADOR, no
 * publicada: volver al sitio es una decisión aparte.
 */
export async function POST(request: Request, { params }: Params) {
  const acceso = await exigirSesionApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Propiedad no válida', 400);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorJson('Solicitud inválida', 400);
  }

  if (typeof body.baja !== 'boolean') return errorJson('Indica si la propiedad queda de baja o activa', 422);

  const propiedad = await propiedadPorId(id);
  if (!propiedad) return errorJson('No existe esa propiedad', 404);

  const deBaja = !!propiedad.bajaEn;
  if (body.baja === deBaja) {
    return errorJson(deBaja ? 'Esa propiedad ya está dada de baja' : 'Esa propiedad ya está activa', 409);
  }

  if (body.baja) await darDeBaja(id);
  else await reactivarPropiedad(id);

  await registrar(body.baja ? 'PROPIEDAD_DADA_DE_BAJA' : 'PROPIEDAD_REACTIVADA', {
    usuarioId: acceso.sesion.usuario_id,
    detalle: { id, slug: propiedad.slug },
    ip: ipDe(request),
  });

  return json({ ok: true, baja: body.baja });
}
