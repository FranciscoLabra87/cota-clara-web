import { errorJson, ipDe, json, registrar } from '@/lib/auth';
import { exigirEquipoApi, idDeRuta } from '@/lib/panel-api';
import { cambiarDestacada, propiedadPorId } from '@/lib/propiedades';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * Marca o desmarca una propiedad como destacada, sin pasar por el formulario
 * completo: es lo que usan el botón de la fila y la acción en lote del tablero.
 */
export async function POST(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Propiedad no válida', 400);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorJson('Solicitud inválida', 400);
  }

  if (typeof body.destacada !== 'boolean') return errorJson('Indica si la propiedad queda destacada o no', 422);

  const propiedad = await propiedadPorId(id);
  if (!propiedad) return errorJson('No existe esa propiedad', 404);
  if (propiedad.bajaEn) return errorJson('Esa propiedad está dada de baja. Reactívala antes de destacarla.', 409);

  await cambiarDestacada(id, body.destacada);
  await registrar(body.destacada ? 'PROPIEDAD_DESTACADA' : 'PROPIEDAD_SIN_DESTACAR', {
    usuarioId: acceso.sesion.usuario_id,
    detalle: { id, slug: propiedad.slug },
    ip: ipDe(request),
  });

  return json({ ok: true, destacada: body.destacada });
}
