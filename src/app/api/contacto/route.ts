import { ipDe } from '@/lib/auth';
import { recibirSolicitud } from '@/lib/recibir-solicitud';
import { validarLead } from '@/lib/validar-lead';

const json = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status });
const MAX_CUERPO = 32 * 1024;

/** El límite se aplica a los bytes leídos, también sin Content-Length. */
async function leerCuerpo(request: Request): Promise<
  | { ok: true; body: unknown }
  | { ok: false; status: 400 | 413 }
> {
  if (Number(request.headers.get('content-length')) > MAX_CUERPO) return { ok: false, status: 413 };
  const lector = request.body?.getReader();
  if (!lector) return { ok: false, status: 400 };
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let texto = '';
  try {
    while (true) {
      const { value, done } = await lector.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_CUERPO) {
        await lector.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      texto += decoder.decode(value, { stream: true });
    }
    texto += decoder.decode();
    return { ok: true, body: JSON.parse(texto) };
  } catch {
    return { ok: false, status: 400 };
  } finally {
    lector.releaseLock();
  }
}

export async function POST(request: Request) {
  const origen = request.headers.get('origin');
  if (origen !== null && origen !== new URL(request.url).origin) {
    return json({ ok: false, error: 'Envía la solicitud desde el formulario del sitio.' }, 403);
  }

  const cuerpo = await leerCuerpo(request);
  if (!cuerpo.ok) {
    return json({ ok: false, error: cuerpo.status === 413 ? 'La solicitud es demasiado grande.' : 'Solicitud inválida' }, cuerpo.status);
  }
  if (!cuerpo.body || typeof cuerpo.body !== 'object' || Array.isArray(cuerpo.body)) return json({ ok: false, error: 'Solicitud inválida' }, 400);
  const body = cuerpo.body as Record<string, unknown>;

  // Campo trampa para bots: si viene completo, se descarta sin avisar.
  if (typeof body.empresa === 'string' && body.empresa.trim()) return json({ ok: true });

  const validacion = validarLead(body);
  if (!validacion.ok) return json({ ok: false, error: 'Revisa los datos del formulario.', errores: validacion.errores }, 422);

  switch (await recibirSolicitud(validacion, ipDe(request))) {
    case 'recibida':
      return json({ ok: true });
    case 'limite-excedido':
      return json({ ok: false, error: 'Recibimos varias solicitudes seguidas. Inténtalo de nuevo en unos minutos.' }, 429);
    case 'tipologia-no-disponible':
      return json({
        ok: false,
        error: 'La tipología ya no está disponible para cotizar.',
        errores: { tipologia: 'Elige otra tipología o pide información sobre el proyecto.' },
      }, 422);
    case 'stock-no-verificable':
      return json({ ok: false, error: 'No pudimos revisar la disponibilidad de la tipología. Intenta nuevamente.' }, 503);
    case 'correo-sin-configurar':
      return json({ ok: false, error: 'El formulario no está disponible temporalmente' }, 503);
    case 'entrega-fallida':
      return json({ ok: false, error: 'No pudimos enviar tu solicitud' }, 502);
  }
}
