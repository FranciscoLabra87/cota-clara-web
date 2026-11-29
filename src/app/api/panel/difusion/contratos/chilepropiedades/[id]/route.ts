import { errorJson } from '@/lib/auth';
import { exigirGestionApi } from '@/lib/gestion/acceso';
import { muestraChilePropiedades } from '@/lib/gestion/chilepropiedades';
import { leerDifusion } from '@/lib/gestion/difusion-datos';
import { idDeRuta } from '@/lib/panel-api';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const acceso = await exigirGestionApi(request, 'difusion');
  if (!acceso.ok) return acceso.respuesta;

  const id = idDeRuta((await params).id);
  if (!id) return errorJson('Propiedad no encontrada', 404);
  const datos = await leerDifusion(id).catch(() => undefined);
  if (datos === undefined) return errorJson('El inventario de difusión no está disponible', 503);
  if (!datos) return errorJson('Propiedad no encontrada', 404);
  const xml = muestraChilePropiedades(datos.ficha);
  if (!xml) return errorJson('La muestra requiere una ficha publicada con comuna y precio válido', 422);

  return new Response(xml, {
    headers: {
      'Cache-Control': 'no-store',
      'Content-Type': 'application/xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="muestra-chilepropiedades-${id}.xml"`,
    },
  });
}
