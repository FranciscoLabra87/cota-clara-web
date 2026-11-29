import { errorJson, json } from '@/lib/auth';
import { exigirGestionApi } from '@/lib/gestion/acceso';
import { leerCambioDifusion, leerDifusion, registrarDifusion } from '@/lib/gestion/difusion-datos';

type Ruta = { params: Promise<{ id: string }> };

async function idDifusion(params: Ruta['params']) {
  const { id } = await params;
  return /^\d{1,15}$/.test(id) && Number(id) > 0 ? Number(id) : null;
}

export async function GET(request: Request, { params }: Ruta) {
  const acceso = await exigirGestionApi(request, 'difusion');
  if (!acceso.ok) return acceso.respuesta;
  const id = await idDifusion(params);
  if (!id) return errorJson('Identificador de propiedad inválido.', 400);
  try {
    const resultado = await leerDifusion(id);
    return resultado ? json(resultado) : errorJson('No existe esa propiedad.', 404);
  } catch {
    return errorJson('El inventario de difusión no está disponible.', 503);
  }
}

export async function POST(request: Request, { params }: Ruta) {
  const acceso = await exigirGestionApi(request, 'difusion', { escritura: true, soloAdmin: true });
  if (!acceso.ok) return acceso.respuesta;
  const id = await idDifusion(params);
  if (!id) return errorJson('Identificador de propiedad inválido.', 400);
  if (Number(request.headers.get('Content-Length')) > 8192) return errorJson('La solicitud es demasiado grande.', 413);

  let cambio;
  try {
    const cuerpo = await request.text();
    if (cuerpo.length > 8192) return errorJson('La solicitud es demasiado grande.', 413);
    cambio = leerCambioDifusion(JSON.parse(cuerpo));
  } catch {
    return errorJson('Solicitud inválida.', 400);
  }
  if (!cambio) return errorJson('Revisa la acción, los canales o el enlace del aviso.', 422);

  try {
    const resultado = await registrarDifusion(id, acceso.sesion.usuario_id, cambio);
    if (!resultado.ok) return errorJson(resultado.error, resultado.status, { errores: resultado.errores });
    return json(resultado, resultado.repetido ? 200 : 201);
  } catch {
    return errorJson('No se pudo registrar la actividad de difusión. Vuelve a intentarlo.', 503);
  }
}
