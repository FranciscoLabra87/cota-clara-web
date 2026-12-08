import { site } from '@/data/site';
import { calendarioEvento } from '@/features/agenda/calendario';
import { visitaPorClave } from '@/features/agenda/servidor';
import { errorJson } from '@/lib/auth';

// El archivo de calendario de una visita, para el enlace del correo. La clave
// es la que se generó al reservar: no se adivina y solo sirve para esa visita.
// Es lo único público de la agenda, y entrega el título, el día y la comuna,
// nada de los datos de la persona.

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const clave = new URL(request.url).searchParams.get('clave')?.trim() ?? '';
  if (!clave || clave.length > 80) return errorJson('Referencia no válida', 400);

  const visita = await visitaPorClave(clave);
  if (!visita || visita.estado === 'cancelada') return errorJson('No encontramos esa visita', 404);

  const ics = calendarioEvento({ ...visita, detalle: `Visita coordinada con ${site.nombre}. ${site.telefono}` });
  if (!ics) return errorJson('No pudimos armar el calendario', 500);

  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="visita-cota-clara.ics"',
      'Cache-Control': 'no-store',
    },
  });
}
