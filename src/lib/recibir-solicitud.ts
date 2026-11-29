import { tituloPropiedad } from '@/data/properties';
import { site } from '@/data/site';
import { interesadoDesdeSolicitud } from './crm';
import { formatPrecio, periodoPrecio } from './format';
import { enviarConfirmacion, enviarLead, type EnvioLead, type FichaLead, type Lead } from './leads';
import { publicadaParaAviso } from './propiedades';
import { guardarSolicitud, marcarCorreo, superaConfirmaciones, superaElTope } from './solicitudes';
import { stockPublicoPorSlug } from './unidades';
import type { validarLead } from './validar-lead';

type SolicitudValidada = Extract<ReturnType<typeof validarLead>, { ok: true }>;
type ResultadoRecepcion =
  | 'recibida'
  | 'limite-excedido'
  | 'tipologia-no-disponible'
  | 'stock-no-verificable'
  | 'correo-sin-configurar'
  | 'entrega-fallida';

/** Si el tope de confirmaciones no se puede medir, se omite el envío al solicitante. */
async function confirmar(lead: Lead, ficha: FichaLead | null): Promise<EnvioLead['estado'] | 'omitida'> {
  if (await superaConfirmaciones(lead.email).catch(() => true)) return 'omitida';
  return (await enviarConfirmacion(lead, ficha)).estado;
}

/** Cuando la ficha no está publicada o no se puede consultar, el aviso conserva el slug. */
async function fichaDe(slug: string): Promise<FichaLead | null> {
  if (!slug) return null;
  const propiedad = await publicadaParaAviso(slug).catch(() => null);
  if (!propiedad) return null;
  const periodo = periodoPrecio(propiedad.precio);
  return {
    titulo: tituloPropiedad(propiedad),
    precio: `${formatPrecio(propiedad.precio)}${periodo ? ` ${periodo}` : ''} · ${propiedad.operacion === 'venta' ? 'Venta' : 'Arriendo'}`,
    url: `${site.url}/propiedades/${propiedad.slug}`,
    panel: `${site.url}/panel/propiedades/${propiedad.id}/seguimiento`,
  };
}

export async function recibirSolicitud({ lead, contexto }: SolicitudValidada, ip: string | null): Promise<ResultadoRecepcion> {
  // Si D1 no responde, el aviso interno queda como respaldo para recibir solicitudes.
  if (await superaElTope(ip).catch(() => false)) return 'limite-excedido';

  if (contexto.tipologia) {
    try {
      const stock = await stockPublicoPorSlug(lead.propiedad);
      if (!stock?.tipologias.some((tipologia) => tipologia.codigo === contexto.tipologia && tipologia.disponibles > 0)) {
        return 'tipologia-no-disponible';
      }
    } catch {
      return 'stock-no-verificable';
    }
  }

  // El panel, el correo y el CRM reciben el mismo contexto.
  const solicitud = {
    ...lead,
    mensaje: [
      contexto.tipologia && `Tipología solicitada: ${contexto.tipologia}`,
      contexto.operacion && `Operación: ${contexto.operacion === 'venta' ? 'Comprar' : 'Arrendar'}`,
      contexto.precio && `Presupuesto: ${contexto.precio}`,
      lead.mensaje,
    ].filter(Boolean).join('\n'),
  };

  // La confirmación al solicitante depende de una escritura exitosa. Si la
  // escritura falla, el equipo aún recibe el aviso de respaldo.
  const id = await guardarSolicitud(solicitud, ip).catch((error) => {
    console.error('[lead] no se pudo guardar:', error instanceof Error ? error.message : 'error desconocido');
    return null;
  });

  if (id !== null) {
    await interesadoDesdeSolicitud(id, solicitud).catch((error) =>
      console.error('[lead] no se pudo pasar al CRM:', error instanceof Error ? error.message : 'error desconocido'),
    );
  }

  const ficha = await fichaDe(solicitud.propiedad);
  const [envio, confirmacion] = await Promise.all([
    enviarLead(solicitud, ficha),
    id !== null ? confirmar(solicitud, ficha) : 'sin-guardar',
  ]);
  if (id !== null) await marcarCorreo(id, envio.estado).catch(() => {});

  if (envio.estado === 'error') console.error('[lead] no se pudo enviar el aviso por correo', id ?? 'sin guardar');
  if (confirmacion === 'error') console.error('[lead] no se pudo enviar la confirmación', id);
  if (confirmacion === 'omitida') console.warn('[lead] confirmación omitida por el tope de ese correo', id);
  if (envio.estado === 'sin-configurar') console.warn('[lead] falta configurar SMTP: la solicitud queda solo en el panel');

  if (id !== null || envio.estado === 'enviado') {
    console.info('[lead] recibida', id ?? 'sin guardar', envio.estado, confirmacion);
    return 'recibida';
  }
  return envio.estado === 'sin-configurar' ? 'correo-sin-configurar' : 'entrega-fallida';
}
