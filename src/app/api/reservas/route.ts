import { tituloPropiedad } from '@/data/properties';
import { site } from '@/data/site';
import { ahoraEnChile } from '@/features/agenda/modelo';
import { esFecha, esHora } from '@/features/agenda/reservas';
import { claveDeVisita, reservarVisita, type Reserva } from '@/features/agenda/servidor';
import { errorJson, json } from '@/lib/auth';
import { publicadaParaAviso } from '@/lib/propiedades';
import { avisarVisita, escribirAlVisitante, type VisitaCorreo } from '@/lib/reservas-email';

// El segundo paso de la reserva: la persona elige el día y la hora. Los datos
// ya quedaron guardados en el primer paso (/api/contacto), así que si esto
// falla igual se la puede llamar.
//
// La `clave` que entrega el primer paso es lo único que autoriza: no se pide
// sesión, pero tampoco se puede reservar a nombre de otra solicitud.

export const dynamic = 'force-dynamic';

const texto = (valor: unknown, max: number) => (typeof valor === 'string' ? valor.trim().slice(0, max) : '');

/** El nombre y los enlaces de la propiedad salen de la base, nunca del navegador. */
async function correoDe(reserva: Reserva, calendario: string | null): Promise<VisitaCorreo | null> {
  const p = await publicadaParaAviso(reserva.propiedadSlug).catch(() => null);
  if (!p) return null;
  return {
    fecha: reserva.fecha,
    hora: reserva.hora,
    nombre: reserva.visitante.nombre,
    rut: reserva.visitante.rut,
    email: reserva.visitante.email,
    telefono: reserva.visitante.telefono,
    propiedad: tituloPropiedad(p),
    comuna: p.comuna,
    url: `${site.url}/propiedades/${p.slug}`,
    panel: `${site.url}/panel/propiedades/${p.id}/seguimiento`,
    ...(calendario ? { calendario } : {}),
  };
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorJson('Solicitud inválida', 400);

  const clave = texto(body.clave, 80);
  const fecha = texto(body.fecha, 10);
  const hora = texto(body.hora, 5);
  if (!clave) return errorJson('Falta la referencia de tu solicitud', 400);
  if (!esFecha(fecha) || !esHora(hora)) return errorJson('Elige un día y una hora de la lista', 422);

  const resultado = await reservarVisita(clave, fecha, hora, ahoraEnChile());
  if (!resultado.ok) {
    if (resultado.motivo === 'ocupado') {
      return json(
        {
          ok: false,
          motivo: 'ocupado',
          error: `Esa propiedad ya tiene una visita agendada a las ${hora}.`,
          sugerencias: resultado.sugerencias,
        },
        409,
      );
    }
    if (resultado.motivo === 'ya-reservada') return errorJson('Tu visita ya estaba reservada.', 409, { motivo: 'ya-reservada' });
    if (resultado.motivo === 'propiedad') return errorJson('Esa propiedad ya no está disponible.', 404);
    if (resultado.motivo === 'fuera-de-ventana') return errorJson('Elige un horario con al menos un día de anticipación.', 422);
    return errorJson('No pudimos identificar tu solicitud. Vuelve a llenar el formulario.', 404, { motivo: 'clave' });
  }

  // La visita ya está en la agenda. Los correos son el aviso, no el registro:
  // si fallan, la reserva sigue en pie y el panel la muestra igual.
  const claveCalendario = await claveDeVisita(resultado.id).catch(() => null);
  const correo = await correoDe(resultado.reserva, claveCalendario ? `${site.url}/api/reservas/calendario?clave=${claveCalendario}` : null);
  if (correo) {
    const [equipo, visitante] = await Promise.all([
      avisarVisita(correo).catch(() => ({ estado: 'error' as const, detalle: 'excepción' })),
      escribirAlVisitante(correo, false).catch(() => ({ estado: 'error' as const, detalle: 'excepción' })),
    ]);
    // En el log van el id y el estado, nunca los datos de la persona.
    if (equipo.estado !== 'enviado') console.error('[visita] no se pudo avisar al equipo', resultado.id, equipo.estado);
    if (visitante.estado !== 'enviado') console.error('[visita] no se pudo escribirle al visitante', resultado.id, visitante.estado);
  } else {
    console.error('[visita] reservada pero sin datos para el correo', resultado.id);
  }

  console.info('[visita] reservada', resultado.id, fecha, hora);
  return json({ ok: true, fecha, hora, estado: 'pendiente' }, 201);
}
