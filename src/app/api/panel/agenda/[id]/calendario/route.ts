import { calendarioEvento } from '@/features/agenda/calendario';
import { eventoPorId } from '@/features/agenda/servidor';
import { errorJson } from '@/lib/auth';
import { exigirEquipoApi, idDeRuta } from '@/lib/panel-api';

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Evento no válido', 400);
  const evento = await eventoPorId(id);
  if (!evento) return errorJson('No encontramos el evento', 404);

  const archivo = calendarioEvento(evento);
  if (!archivo) return errorJson('La fecha del evento no es válida', 422);
  return new Response(archivo, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="cota-clara-evento-${id}.ics"`,
    },
  });
}
