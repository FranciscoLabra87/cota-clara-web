import { tituloPropiedad } from '@/data/properties';
import { site } from '@/data/site';
import { esEstadoVisita, type EventoAgenda } from '@/features/agenda/modelo';
import { esFecha, esHora } from '@/features/agenda/reservas';
import { cambiarEstadoVisita, claveDeVisita, eventoPorId, reagendarVisita } from '@/features/agenda/servidor';
import { errorJson, json } from '@/lib/auth';
import { exigirEquipoApi, idDeRuta } from '@/lib/panel-api';
import { publicadaParaAviso } from '@/lib/propiedades';
import { escribirAlVisitante, type VisitaCorreo } from '@/lib/reservas-email';

// Las acciones del equipo sobre una visita reservada: confirmarla, marcarla
// realizada, cancelarla o moverla de hora. Dos formas en el mismo endpoint:
// { estado } cambia el estado y { fecha, hora } la reagenda.

type Params = { params: Promise<{ id: string }> };

/** Los datos del correo al visitante. El nombre de la propiedad sale de la base. */
async function correoDe(visita: EventoAgenda, calendario: string | null): Promise<VisitaCorreo | null> {
  if (!visita.email) return null;
  const p = visita.propiedadSlug ? await publicadaParaAviso(visita.propiedadSlug).catch(() => null) : null;
  return {
    fecha: visita.fecha,
    hora: visita.hora,
    nombre: visita.visitante,
    rut: visita.rut,
    email: visita.email,
    telefono: visita.telefono,
    propiedad: p ? tituloPropiedad(p) : visita.titulo.replace(/^Visita · /, ''),
    comuna: p?.comuna ?? visita.lugar,
    url: p ? `${site.url}/propiedades/${p.slug}` : site.url,
    panel: p ? `${site.url}/panel/propiedades/${p.id}/seguimiento` : `${site.url}/panel/agenda`,
    ...(calendario ? { calendario } : {}),
  };
}

export async function POST(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Visita no válida', 400);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorJson('Solicitud inválida', 400);

  const existente = await eventoPorId(id);
  if (!existente || existente.tipo !== 'visita') return errorJson('No encontramos esa visita', 404);

  // Reagendar: la misma medida de choque que el formulario público, sin exigir
  // la antelación de un día. El equipo coordina por teléfono y manda.
  if (body.fecha !== undefined || body.hora !== undefined) {
    const fecha = typeof body.fecha === 'string' ? body.fecha.trim() : '';
    const hora = typeof body.hora === 'string' ? body.hora.trim() : '';
    if (!esFecha(fecha) || !esHora(hora)) return errorJson('Revisa la fecha y la hora de la visita', 422);

    const resultado = await reagendarVisita(id, fecha, hora);
    if (!resultado.ok) {
      if (resultado.motivo === 'ocupado') return errorJson('Esa propiedad ya tiene una visita a esa hora', 409);
      return errorJson('No encontramos esa visita', 404);
    }
    return json({ ok: true, visita: resultado.visita });
  }

  if (!esEstadoVisita(body.estado)) return errorJson('Estado no válido', 422);
  const visita = await cambiarEstadoVisita(id, body.estado, acceso.sesion.usuario_id);
  if (!visita) return errorJson('No encontramos esa visita', 404);

  // Al confirmar se le escribe al visitante con su enlace al calendario. Si el
  // correo falla, la visita ya quedó confirmada: no se deshace por eso.
  if (body.estado === 'confirmada') {
    const clave = await claveDeVisita(id).catch(() => null);
    const correo = await correoDe(visita, clave ? `${site.url}/api/reservas/calendario?clave=${clave}` : null);
    const envio = correo ? await escribirAlVisitante(correo, true).catch(() => ({ estado: 'error' as const })) : null;
    // En el log van el id y el estado, nunca los datos de la persona.
    if (envio && envio.estado !== 'enviado') console.error('[visita] no se pudo confirmar por correo', id, envio.estado);
    return json({ ok: true, visita, correo: envio?.estado ?? 'sin-destinatario' });
  }

  return json({ ok: true, visita });
}
