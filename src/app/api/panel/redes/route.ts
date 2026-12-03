import { site } from '@/data/site';
import { errorJson, esAdmin, ipDe, json, registrar } from '@/lib/auth';
import { configuracionMeta } from '@/lib/meta';
import { exigirEquipoApi } from '@/lib/panel-api';
import { propiedadPorId } from '@/lib/propiedades';
import { publicarPropiedad } from '@/lib/redes';
import { captionPropiedad, fotosParaRed, redes, tonos, type Red, type Tono } from '@/lib/redes-caption';

export const dynamic = 'force-dynamic';

const esRed = (v: unknown): v is Red => typeof v === 'string' && redes.some((r) => r.value === v);
const esTono = (v: unknown): v is Tono => typeof v === 'string' && tonos.some((t) => t.value === v);

/**
 * Publica una propiedad en una red. Solo ADMIN: esto sale del sistema hacia
 * afuera y no se deshace.
 *
 * El texto y las fotos se arman acá con los datos de la base, nunca con lo que
 * mandó el navegador. La vista previa usa el mismo `captionPropiedad`, así que
 * lo que se vio es lo que sale, pero el navegador no puede dictar el contenido.
 */
export async function POST(request: Request) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;
  if (!esAdmin(acceso.sesion.rol)) return errorJson('Solo un administrador puede publicar en redes', 403);

  const meta = configuracionMeta();
  if (!meta.lista) return errorJson(`No hay conexión a Meta. ${meta.detalle}`, 503);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return errorJson('Solicitud inválida', 400);
  }

  const propiedadId = Number(body.propiedadId);
  if (!Number.isInteger(propiedadId) || propiedadId <= 0) return errorJson('Propiedad no válida', 400);
  if (!esRed(body.red)) return errorJson('Indica una red válida', 422);
  if (!esTono(body.tono)) return errorJson('Indica un tono válido', 422);

  const propiedad = await propiedadPorId(propiedadId);
  if (!propiedad) return errorJson('No existe esa propiedad', 404);
  if (propiedad.bajaEn) return errorJson('Esa propiedad está dada de baja', 409);
  if (propiedad.estado !== 'PUBLICADA') return errorJson('Solo se publican propiedades que ya están en el sitio', 409);

  const opciones = {
    red: body.red,
    tono: body.tono,
    precio: body.precio !== false,
    hashtags: body.hashtags !== false,
  };

  const caption = captionPropiedad(propiedad, opciones);
  if (caption.excede) return errorJson('El texto se pasa del tope de esa red', 422);

  // Meta descarga las fotos por su cuenta, así que tienen que ser URLs
  // públicas del dominio real, no del host de esta petición.
  const fotos = fotosParaRed(propiedad, opciones.red).map((f) => (f.startsWith('http') ? f : `${site.url}${f}`));
  if (!fotos.length) return errorJson('Esa propiedad no tiene fotos', 422);

  const resultado = await publicarPropiedad(
    {
      propiedadId,
      red: opciones.red,
      tono: opciones.tono,
      contenido: { texto: caption.texto, fotos },
      usuarioId: acceso.sesion.usuario_id,
    },
    { permitirRepetir: body.permitirRepetir === true },
  );

  // En la bitácora van los ids y el estado, nunca el texto publicado.
  await registrar(resultado.ok ? 'RED_PUBLICADA' : 'RED_FALLO', {
    usuarioId: acceso.sesion.usuario_id,
    detalle: { propiedadId, red: opciones.red, publicacionId: resultado.publicacionId },
    ip: ipDe(request),
  });

  if (resultado.ok) return json({ ok: true, publicacionId: resultado.publicacionId, postId: resultado.postId });
  return errorJson(resultado.error, resultado.repetida ? 409 : 502, { reintentable: resultado.reintentable });
}
