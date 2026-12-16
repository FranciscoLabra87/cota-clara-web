import { motivosFicha, nombreTipo, type Propiedad, tituloPropiedad } from '@/data/properties';
import { site } from '@/data/site';
import { ipDe } from '@/lib/auth';
import { brokerPorCodigo, nombreDeBroker } from '@/lib/brokers';
import { interesadoDesdeSolicitud } from '@/lib/crm';
import { formatPrecio, periodoPrecio } from '@/lib/format';
import { enviarConfirmacion, enviarLead, type FichaLead, type Lead, type SimilarLead } from '@/lib/leads';
import { type PropiedadAdmin, publicadaParaAviso, sugeridasParaCorreo } from '@/lib/propiedades';
import { esLlamada, motivoLlamada, OFERTA_LLAMADA, operacionDeLlamada, validarLlamada } from '@/lib/llamada';
import { limpiarOrigen } from '@/lib/origen';
import { esEstimacion, motivoEstimacion, OFERTA_ESTIMACION } from '@/lib/propietarios';
import { mensajeRequisitos, MOTIVO_REQUISITOS, MOTIVO_VISITA, validarRequisitos, validarVisita } from '@/lib/requisitos';
import { guardarSolicitud, marcarCorreo, superaConfirmaciones, superaElTope } from '@/lib/solicitudes';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const texto = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const json = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status });

/**
 * La confirmación a la persona. Solo sale si la solicitud quedó guardada, que
 * es lo que el correo afirma, y si esa casilla no superó su tope del día. Si
 * la base no deja medir el tope, no se manda: ante la duda, no escribirle a
 * un correo que pudo poner cualquiera.
 */
async function confirmar(lead: Lead, ficha: FichaLead | null, similares: SimilarLead[]): Promise<string> {
  if (await superaConfirmaciones(lead.email).catch(() => true)) return 'omitida';
  return (await enviarConfirmacion(lead, ficha, similares)).estado;
}

/**
 * La propiedad por la que se pregunta, leída de la base con el slug que manda
 * la ficha. Si no existe o no está publicada, el aviso sale igual, solo con el
 * slug: el lead no se pierde por eso.
 */
async function propiedadDe(slug: string): Promise<PropiedadAdmin | null> {
  if (!slug) return null;
  return publicadaParaAviso(slug).catch(() => null);
}

const precioDe = (p: Propiedad) => {
  const periodo = periodoPrecio(p.precio);
  return `${formatPrecio(p.precio)}${periodo ? ` ${periodo}` : ''}`;
};

const fichaDe = (p: PropiedadAdmin): FichaLead => ({
  titulo: tituloPropiedad(p),
  precio: `${precioDe(p)} · ${p.operacion === 'venta' ? 'Venta' : 'Arriendo'}`,
  url: `${site.url}/propiedades/${p.slug}`,
  panel: `${site.url}/panel/propiedades/${p.id}/seguimiento`,
});

/**
 * Las propiedades que van al pie de la confirmación: las parecidas a la
 * consultada, o las destacadas si no se preguntó por ninguna. Si la consulta
 * falla, el correo sale sin ellas: son un agregado, no el mensaje.
 */
async function similaresDe(p: PropiedadAdmin | null): Promise<SimilarLead[]> {
  const referencia = p ? { id: p.id, comuna: p.comuna, condicion: p.condicion, tipo: p.tipo, operacion: p.operacion } : null;
  const lista = await sugeridasParaCorreo(referencia).catch(() => []);
  return lista.map((s) => ({
    titulo: tituloPropiedad(s),
    detalle: [nombreTipo(s.tipo), s.comuna].filter(Boolean).join(' · '),
    precio: precioDe(s),
    // Absolutas y reducidas: el correo se abre fuera del sitio y la tarjeta
    // muestra la foto a 120 px.
    url: `${site.url}/propiedades/${s.slug}`,
    foto: s.imagenes?.[0] ? `${site.url}${s.imagenes[0]}?w=256` : null,
  }));
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Solicitud inválida' }, 400);
  }

  // Campo trampa para bots: si viene completo, se descarta sin avisar.
  if (texto(body.empresa)) return json({ ok: true });

  const lead: Lead = {
    variante: texto(body.variante, 20),
    nombre: texto(body.nombre, 120),
    email: texto(body.email, 160),
    telefono: texto(body.telefono, 40),
    tipo: texto(body.tipo, 40),
    comuna: texto(body.comuna, 60),
    motivo: texto(body.motivo, 60),
    fecha: texto(body.fecha, 20),
    mensaje: texto(body.mensaje, 2000),
    propiedad: texto(body.propiedad, 120),
  };

  // «Te llamamos» es una consulta sin mensaje: lo que pide son sus cuatro respuestas.
  const llamada = lead.variante === 'contacto' && texto(body.oferta, 20) === OFERTA_LLAMADA;

  if (
    lead.nombre.length < 2 ||
    !EMAIL.test(lead.email) ||
    !texto(body.acepto) ||
    (lead.variante === 'contacto' && !llamada && lead.mensaje.length < 10)
  ) {
    return json({ ok: false, error: 'Faltan datos obligatorios' }, 422);
  }

  if (llamada) {
    // El formulario genérico para que un ejecutivo llame: operación,
    // residencial o comercial y comuna salen de listas cerradas, y sin
    // teléfono no hay a quién llamar.
    const errores = validarLlamada({ operacion: lead.motivo, segmento: lead.tipo, comuna: lead.comuna, telefono: lead.telefono });
    const primero = Object.values(errores)[0];
    if (primero) return json({ ok: false, error: primero }, 422);
    lead.motivo = motivoLlamada(lead.motivo);
    lead.fecha = '';
    lead.mensaje = '';
  } else if (lead.variante === 'contacto' && esLlamada(lead)) {
    // Ese motivo solo lo pone el servidor: si viene escrito a mano, no vale.
    lead.motivo = '';
  } else if (lead.variante === 'visita' && lead.motivo === MOTIVO_REQUISITOS) {
    // El formulario de requisitos para visitar: sus respuestas se validan acá
    // y quedan como el mensaje, armadas por el servidor, nunca como vinieron.
    const requisitos = validarRequisitos(body.requisitos, lead.telefono);
    if (!requisitos.ok) return json({ ok: false, error: requisitos.error }, 422);
    lead.mensaje = mensajeRequisitos(requisitos.datos);
    lead.fecha = '';
  } else if (lead.variante === 'visita' && lead.motivo === MOTIVO_VISITA) {
    // La visita de una venta o de un aviso comercial: el mismo formulario por
    // pasos, con otras preguntas. El mensaje también lo arma el servidor.
    const visita = validarVisita(body.visita, lead.telefono);
    if (!visita.ok) return json({ ok: false, error: visita.error }, 422);
    lead.mensaje = visita.mensaje;
    lead.fecha = '';
  } else if (lead.variante === 'visita' && !(motivosFicha as readonly string[]).includes(lead.motivo)) {
    // Desde la ficha solo hay dos motivos; cualquier otra cosa es pedir información.
    lead.motivo = motivosFicha[0];
  } else if (lead.variante === 'tasacion' && texto(body.oferta, 20) === OFERTA_ESTIMACION) {
    // La landing de propietarios: el motivo lo arma el servidor con la lista
    // cerrada, y sin teléfono no hay cómo entregar la estimación prometida.
    if (lead.telefono.replace(/\D/g, '').length < 8) return json({ ok: false, error: 'Falta un teléfono de contacto' }, 422);
    lead.motivo = motivoEstimacion(lead.motivo);
    lead.fecha = '';
  } else if (lead.variante === 'tasacion' && esEstimacion(lead)) {
    // Ese motivo solo lo pone el servidor: si viene escrito a mano, no vale.
    lead.motivo = '';
  }

  const ip = ipDe(request);

  // El código del broker viaja en su enlace de difusión y lo reenvía el
  // formulario. Se resuelve contra la base: si no existe, no está activo o no
  // es un broker, la solicitud entra igual, sin dueño.
  const brokerId = await brokerPorCodigo(body.broker).catch(() => null);

  // Si la base no responde, el tope no se puede medir: se sigue adelante y el
  // correo queda como único camino.
  if (await superaElTope(ip).catch(() => false)) {
    return json({ ok: false, error: 'Recibimos varias solicitudes seguidas. Inténtalo de nuevo en unos minutos.' }, 429);
  }

  // Primero se guarda y después se avisa. El correo puede fallar o no estar
  // configurado; la solicitud no puede depender de eso.
  let id: number | null = null;
  try {
    id = await guardarSolicitud(lead, ip, brokerId, limpiarOrigen(body.origen));
  } catch (e) {
    console.error('[lead] no se pudo guardar:', e instanceof Error ? e.message : 'error desconocido');
  }

  // Una visita pedida desde una ficha entra también al CRM de esa propiedad.
  // Si eso falla, la solicitud igual quedó guardada: no se corta la respuesta.
  if (id !== null) {
    await interesadoDesdeSolicitud(id, lead).catch((e) =>
      console.error('[lead] no se pudo pasar al CRM:', e instanceof Error ? e.message : 'error desconocido'),
    );
  }

  // El aviso con todos los datos va al equipo y la confirmación a la persona.
  // Salen en paralelo.
  const propiedad = await propiedadDe(lead.propiedad);
  const ficha = propiedad ? fichaDe(propiedad) : null;
  // Las sugeridas solo las lleva la confirmación, así que no se consultan si
  // esa no va a salir. Tampoco a un dueño que pidió su estimación o una
  // tasación: busca saber cuánto vale lo suyo, no comprar.
  const tasaLoSuyo = esEstimacion(lead) || (esLlamada(lead) && operacionDeLlamada(lead.motivo) === 'Tasación');
  const similares = id !== null && !tasaLoSuyo ? await similaresDe(propiedad) : [];
  // El nombre del broker va solo en el aviso al equipo, nunca en la confirmación.
  const broker = brokerId !== null ? await nombreDeBroker(brokerId).catch(() => null) : null;
  const [envio, confirmacion] = await Promise.all([
    enviarLead(lead, ficha, broker),
    id !== null ? confirmar(lead, ficha, similares) : 'sin-guardar',
  ]);
  if (id !== null) await marcarCorreo(id, envio.estado).catch(() => {});

  // En el log van el id y el estado, nunca los datos de la persona.
  if (envio.estado === 'error') console.error('[lead] no se pudo enviar el aviso por correo', id ?? 'sin guardar');
  if (confirmacion === 'error') console.error('[lead] no se pudo enviar la confirmación', id);
  if (confirmacion === 'omitida') console.warn('[lead] confirmación omitida por el tope de ese correo', id);
  if (envio.estado === 'sin-configurar') console.warn('[lead] falta configurar SMTP: la solicitud queda solo en el panel');

  // Guardada o avisada por correo: de cualquiera de las dos formas llegó.
  if (id !== null || envio.estado === 'enviado') {
    console.info('[lead] recibida', id ?? 'sin guardar', envio.estado, confirmacion);
    return json({ ok: true });
  }

  // Ni guardada ni avisada: recién ahí se le dice a la persona que no llegó.
  if (envio.estado === 'sin-configurar') {
    return json({ ok: false, error: 'El formulario no está disponible temporalmente' }, 503);
  }
  return json({ ok: false, error: 'No pudimos enviar tu solicitud' }, 502);
}
