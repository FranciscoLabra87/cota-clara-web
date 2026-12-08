import { ahoraEnChile } from '@/features/agenda/modelo';
import { diasDisponibles, propiedadParaVisita } from '@/features/agenda/servidor';
import { ANTELACION_HORAS, DURACION, VENTANA_DIAS } from '@/features/agenda/reservas';
import { errorJson, json } from '@/lib/auth';

// Los días y las horas libres de una propiedad, para el segundo paso de la
// reserva. Solo lee, así que no tiene tope propio: lo que escribe es
// /api/reservas, y ese exige la llave que entrega el primer paso.

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get('propiedad')?.trim() ?? '';
  if (!slug || slug.length > 120) return errorJson('Propiedad no válida', 400);

  const propiedad = await propiedadParaVisita(slug);
  if (!propiedad) return errorJson('No encontramos esa propiedad', 404);

  const ahora = ahoraEnChile();
  return json(
    {
      ok: true,
      hoy: ahora.fecha,
      duracion: DURACION,
      antelacionHoras: ANTELACION_HORAS,
      ventanaDias: VENTANA_DIAS,
      dias: await diasDisponibles(propiedad.id, ahora),
    },
    200,
    // El calendario cambia con cada reserva: nunca se guarda en caché.
    { 'Cache-Control': 'no-store' },
  );
}
