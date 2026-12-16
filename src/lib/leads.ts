import { MOTIVO_REUNION } from '@/data/properties';
import { mapaHref, site, whatsappHref } from '@/data/site';
import { enviarCorreo } from './correo';
import { esLlamada, operacionDeLlamada } from './llamada';
import { esEstimacion, PLAZO_ESTIMACION } from './propietarios';
import { MOTIVO_REQUISITOS, MOTIVO_VISITA } from './requisitos';

export type Lead = {
  variante: string;
  nombre: string;
  email: string;
  telefono: string;
  tipo: string;
  comuna: string;
  motivo: string;
  fecha: string;
  mensaje: string;
  propiedad: string;
};

/**
 * La propiedad consultada desde su ficha, leída de la base a partir del slug.
 * El formulario solo manda el slug: el nombre, el precio y los enlaces salen
 * de acá, nunca de lo que escribió la persona.
 */
export type FichaLead = {
  titulo: string;
  precio: string;
  url: string;
  panel: string;
};

/**
 * Una propiedad parecida a la consultada, para el pie de la confirmación.
 * Igual que FichaLead, sale entera de la base: título, precio y foto nunca
 * vienen del navegador. Las URL son absolutas porque el correo se abre fuera
 * del sitio.
 */
export type SimilarLead = {
  titulo: string;
  detalle: string;
  precio: string;
  url: string;
  foto: string | null;
};

const TITULO_SIMILARES = 'También te pueden interesar';

export type EnvioLead =
  | { estado: 'enviado'; id: string }
  | { estado: 'sin-configurar' }
  | { estado: 'error'; detalle: string };

// Los clientes de correo no soportan variables CSS: aquí los colores van en duro.
const AZUL = '#0B2F4A';
const TERRACOTA = '#C65A32';
const CARBON = '#222222';
const GRIS = '#E6E6E6';

const ETIQUETAS: Record<keyof Lead, string> = {
  variante: 'Formulario',
  nombre: 'Nombre',
  email: 'Correo',
  telefono: 'Teléfono',
  tipo: 'Tipo de propiedad',
  comuna: 'Comuna',
  motivo: 'Motivo',
  fecha: 'Fecha preferida',
  mensaje: 'Mensaje',
  propiedad: 'Propiedad',
};

// Orden de lectura en el correo; `variante` va en el asunto, no en la tabla.
const ORDEN: (keyof Lead)[] = ['nombre', 'email', 'telefono', 'propiedad', 'tipo', 'comuna', 'motivo', 'fecha', 'mensaje'];

const TITULOS: Record<string, string> = {
  tasacion: 'Solicitud de tasación',
  visita: 'Consulta por propiedad',
  contacto: 'Consulta desde el sitio',
};

const esReunion = (lead: Lead) => lead.variante === 'visita' && lead.motivo === MOTIVO_REUNION;
const esRequisitos = (lead: Lead) => lead.variante === 'visita' && lead.motivo === MOTIVO_REQUISITOS;
const esVisita = (lead: Lead) => lead.variante === 'visita' && lead.motivo === MOTIVO_VISITA;

const escapar = (valor: string) =>
  valor.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// El broker que trajo la solicitud va como una fila más del aviso al equipo,
// al final: es dato nuestro, no de la persona que escribió.
const llenos = (lead: Lead, ficha?: FichaLead | null, broker?: string | null) =>
  [
    ...ORDEN.map(
      (clave) => [ETIQUETAS[clave], clave === 'propiedad' && ficha ? `${ficha.titulo} · ${ficha.precio}` : lead[clave]] as const,
    ),
    ...(broker ? ([['Broker', broker]] as const) : []),
  ].filter(([, valor]) => valor);

export function asuntoLead(lead: Lead, ficha?: FichaLead | null) {
  const titulo = esRequisitos(lead)
    ? MOTIVO_REQUISITOS
    : esVisita(lead)
      ? MOTIVO_VISITA
      : esEstimacion(lead)
      ? `Estimación gratis para propietario · ${PLAZO_ESTIMACION}`
      : esLlamada(lead)
        ? ['Llamar al cliente', operacionDeLlamada(lead.motivo), lead.tipo].filter(Boolean).join(' · ')
        : esReunion(lead)
        ? 'Solicitud de reunión'
        : (TITULOS[lead.variante] ?? 'Nuevo contacto');
  const detalle = ficha?.titulo || lead.propiedad || lead.comuna;
  return detalle ? `${titulo} · ${lead.nombre} · ${detalle}` : `${titulo} · ${lead.nombre}`;
}

export function textoLead(lead: Lead, ficha?: FichaLead | null, broker?: string | null) {
  const filas = llenos(lead, ficha, broker).map(([etiqueta, valor]) => `${etiqueta}: ${valor}`);
  const enlaces = ficha ? ['', `Ver la propiedad: ${ficha.url}`, `Seguimiento en el panel: ${ficha.panel}`] : [];
  return [asuntoLead(lead, ficha), '', ...filas, ...enlaces, '', `Responde este correo para contestarle directo a ${lead.nombre}.`].join('\n');
}

export function htmlLead(lead: Lead, ficha?: FichaLead | null, broker?: string | null) {
  const filas = llenos(lead, ficha, broker)
    .map(
      ([etiqueta, valor]) => `<tr>
        <th align="left" style="padding:10px 16px 10px 0;border-bottom:1px solid ${GRIS};color:${AZUL};font-weight:600;vertical-align:top;white-space:nowrap">${escapar(etiqueta)}</th>
        <td style="padding:10px 0;border-bottom:1px solid ${GRIS};color:${CARBON};vertical-align:top">${escapar(valor).replace(/\n/g, '<br>')}</td>
      </tr>`,
    )
    .join('');
  const enlaces = ficha
    ? `<p style="margin:20px 0 0">
        <a href="${escapar(ficha.url)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;background:${TERRACOTA};color:#ffffff;text-decoration:none;font-weight:600">Ver la propiedad</a>
        <a href="${escapar(ficha.panel)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;border:1px solid ${AZUL};color:${AZUL};text-decoration:none;font-weight:600">Seguimiento en el panel</a>
      </p>`
    : '';

  return `<!doctype html>
<html lang="es-CL">
  <body style="margin:0;padding:24px;background:#f6f6f6;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:${CARBON}">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-top:4px solid ${TERRACOTA};padding:24px">
      <p style="margin:0 0 4px;color:${AZUL};font-size:18px;font-weight:700">${escapar(asuntoLead(lead, ficha))}</p>
      <p style="margin:0 0 20px;color:${CARBON};opacity:.7">Llegó desde ${escapar(site.url)}</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${filas}</table>
      ${enlaces}
      <p style="margin:20px 0 0;color:${CARBON};opacity:.7">Responde este correo para contestarle directo a ${escapar(lead.nombre)}.</p>
    </div>
  </body>
</html>`;
}

const CORREO_INFORMACIONES = 'informaciones@cotaclara.cl';

const destinos = () =>
  (process.env.LEADS_TO || site.email)
    .split(',')
    .map((valor) => valor.trim())
    .filter(Boolean);

// ─── Confirmación a quien llenó el formulario ───
//
// Sale del mismo remitente que todo lo automático (LEADS_FROM, info@cotaclara.cl),
// que es el «no responder». Reply-To va a contacto@ igual: si la persona
// contesta de todos modos, su correo no se pierde.
//
// El formulario es público y cualquiera puede escribir el correo de otro, así
// que este mensaje no repite nada de lo que se escribió: ni el mensaje ni la
// comuna, y del nombre solo el primero, y solo si son letras. Si no, alguien
// podría usar el formulario para mandarle su texto a terceros desde nuestro
// servidor. El nombre de la propiedad sí va, porque sale de la base.

const QUE_SE_PIDIO: Record<string, string> = {
  tasacion: 'Tu solicitud de tasación',
  visita: 'Tu consulta por la propiedad',
  contacto: 'Tu solicitud de información',
};

export const ASUNTO_CONFIRMACION = 'Tu solicitud fue ingresada con éxito · Cota Clara';

/** El primer nombre, solo si son letras (con tilde, apóstrofo o guion). */
export function saludo(nombre: string) {
  const primero = nombre.trim().split(/\s+/)[0] ?? '';
  return /^\p{L}[\p{L}'’-]{1,29}$/u.test(primero) ? `Hola, ${primero}:` : 'Hola:';
}

function queSePidio(lead: Lead, ficha?: FichaLead | null) {
  if (esRequisitos(lead)) return ficha ? `Tu ficha para visitar «${ficha.titulo}»` : 'Tu ficha para visitar una propiedad';
  if (esVisita(lead)) return ficha ? `Tu solicitud de visita a «${ficha.titulo}»` : 'Tu solicitud de visita';
  if (lead.variante === 'visita' && ficha) {
    return esReunion(lead) ? `Tu solicitud de reunión por «${ficha.titulo}»` : `Tu consulta por «${ficha.titulo}»`;
  }
  if (esReunion(lead)) return 'Tu solicitud de reunión';
  if (esEstimacion(lead)) return 'Tu solicitud de estimación de valor';
  if (esLlamada(lead)) return 'Tu solicitud de llamada';
  return QUE_SE_PIDIO[lead.variante] ?? 'Tu solicitud de información';
}

const parrafosConfirmacion = (lead: Lead, ficha?: FichaLead | null) =>
  esEstimacion(lead)
    ? [
        `${queSePidio(lead, ficha)} fue ingresada con éxito. Te contactaremos dentro de un día hábil para confirmar los datos de tu propiedad, y te enviaremos la estimación dentro de las ${PLAZO_ESTIMACION} siguientes.`,
        'La estimación no tiene costo ni te compromete a publicar con nosotros.',
      ]
    : esLlamada(lead)
      ? [`${queSePidio(lead, ficha)} fue ingresada con éxito. Un ejecutivo de Cota Clara te llamará dentro de un día hábil.`]
      : [`${queSePidio(lead, ficha)} fue ingresada con éxito. Nuestro equipo la revisará y te contactaremos dentro de un día hábil.`];

const NO_RESPONDER = 'Este es un correo automático, por favor no lo respondas.';

// ─── Cabecera de marca ───
//
// Los clientes de correo no soportan SVG, así que el símbolo del logo va como
// PNG servido por el sitio (lo genera scripts/logo-correo.mjs). Si el cliente
// bloquea las imágenes, la banda azul y el nombre escrito igual se ven: el
// logo es un adorno, nunca el único portador del remitente.
const LOGO_CORREO = `${site.url}/images/correo/logo-cota-clara.png`;

/** Las vías para apurar la respuesta. Todas salen de site.ts. */
const contactos = (ficha?: FichaLead | null) => {
  const saludoWhatsApp = ficha ? `Hola, escribo por «${ficha.titulo}» que vi en el sitio.` : 'Hola, acabo de escribirles desde el sitio.';
  return [
    { etiqueta: 'WhatsApp', valor: site.telefono, href: whatsappHref(saludoWhatsApp) },
    { etiqueta: 'Teléfono', valor: site.telefono, href: `tel:${site.telefonoHref}` },
    { etiqueta: 'Correo', valor: site.email, href: `mailto:${site.email}` },
    { etiqueta: 'Horario', valor: site.horario, href: null },
    { etiqueta: 'Oficina', valor: `${site.calle}, ${site.edificio}, ${site.comuna}`, href: mapaHref },
  ];
};

export function textoConfirmacion(lead: Lead, ficha?: FichaLead | null, similares: SimilarLead[] = []) {
  const contacto = contactos(ficha).map(({ etiqueta, valor, href }) => `${etiqueta}: ${valor}${href?.startsWith('https') ? ` (${href})` : ''}`);
  const otras = similares.length
    ? ['', TITULO_SIMILARES, '', ...similares.flatMap((p) => [`${p.titulo} · ${p.detalle}`, `${p.precio} — ${p.url}`, ''])]
    : [];
  return [
    saludo(lead.nombre),
    '',
    ...parrafosConfirmacion(lead, ficha).flatMap((p) => [p, '']),
    ...(ficha ? [`Ver la propiedad: ${ficha.url}`, ''] : []),
    'Si quieres agregar algo o apurar la respuesta:',
    ...contacto,
    ...otras,
    '',
    `${site.nombre} · ${site.bajada}`,
    site.lema,
    site.url,
    '',
    NO_RESPONDER,
  ].join('\n');
}

const htmlCabecera = () => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:${AZUL}">
        <tr>
          <td style="padding:20px 24px;width:39px"><img src="${LOGO_CORREO}" width="39" height="40" alt="" style="display:block;width:39px;height:40px;border:0"></td>
          <td style="padding:20px 24px 20px 0;border-left:1px solid rgba(255,255,255,.5)">
            <span style="display:block;padding-left:16px;color:#ffffff;font-size:20px;font-weight:700;letter-spacing:.05em">${escapar(site.nombre)}</span>
            <span style="display:block;padding-left:16px;color:#ffffff;font-size:11px;letter-spacing:.18em;text-transform:uppercase;opacity:.85">${escapar(site.bajada)}</span>
          </td>
        </tr>
      </table>`;

const htmlContacto = (ficha?: FichaLead | null) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">
        ${contactos(ficha)
          .map(
            ({ etiqueta, valor, href }) => `<tr>
          <th align="left" style="padding:6px 16px 6px 0;color:${AZUL};font-weight:600;vertical-align:top;white-space:nowrap">${escapar(etiqueta)}</th>
          <td style="padding:6px 0;color:${CARBON};vertical-align:top">${
            href ? `<a href="${escapar(href)}" style="color:${CARBON}">${escapar(valor)}</a>` : escapar(valor)
          }</td>
        </tr>`,
          )
          .join('')}
      </table>`;

const htmlSimilares = (similares: SimilarLead[]) =>
  similares.length
    ? `<p style="margin:24px 0 12px;padding-top:16px;border-top:1px solid ${GRIS};color:${AZUL};font-weight:700">${escapar(TITULO_SIMILARES)}</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">
        ${similares
          .map(
            (p) => `<tr>
          <td style="padding:8px 12px 8px 0;width:120px">${
            // Sin alto fijo: los clientes de correo ignoran object-fit y una
            // foto que no sea 4:3 saldría estirada. La celda va igual cuando
            // no hay foto, para que las filas no se desalineen entre sí.
            p.foto
              ? `<a href="${escapar(p.url)}"><img src="${escapar(p.foto)}" width="120" alt="" style="display:block;width:120px;height:auto;border:0"></a>`
              : `<span style="display:block;width:120px;height:90px;background:${GRIS}"></span>`
          }</td>
          <td style="padding:8px 0;vertical-align:top">
            <a href="${escapar(p.url)}" style="color:${AZUL};font-weight:600;text-decoration:none">${escapar(p.titulo)}</a>
            <span style="display:block;color:${CARBON};opacity:.7;font-size:14px">${escapar(p.detalle)}</span>
            <span style="display:block;color:${TERRACOTA};font-weight:600">${escapar(p.precio)}</span>
          </td>
        </tr>`,
          )
          .join('')}
      </table>`
    : '';

export function htmlConfirmacion(lead: Lead, ficha?: FichaLead | null, similares: SimilarLead[] = []) {
  const parrafos = parrafosConfirmacion(lead, ficha)
    .map((p) => `<p style="margin:0 0 16px">${escapar(p)}</p>`)
    .join('');
  const boton = ficha
    ? `<p style="margin:0 0 16px"><a href="${escapar(ficha.url)}" style="display:inline-block;padding:10px 16px;background:${TERRACOTA};color:#ffffff;text-decoration:none;font-weight:600">Ver la propiedad</a></p>`
    : '';
  return `<!doctype html>
<html lang="es-CL">
  <body style="margin:0;padding:24px;background:#f6f6f6;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:${CARBON}">
    <div style="max-width:560px;margin:0 auto;background:#ffffff">
      ${htmlCabecera()}
      <div style="padding:24px">
        <p style="margin:0 0 16px;color:${AZUL};font-size:18px;font-weight:700">${escapar(saludo(lead.nombre))}</p>
        ${parrafos}
        ${boton}
        <p style="margin:24px 0 8px;padding-top:16px;border-top:1px solid ${GRIS};color:${AZUL};font-weight:700">Si quieres agregar algo o apurar la respuesta</p>
        ${htmlContacto(ficha)}
        ${htmlSimilares(similares)}
        <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid ${GRIS};color:${AZUL};font-weight:700">${escapar(site.nombre)} · ${escapar(site.bajada)}</p>
        <p style="margin:0;color:${CARBON};font-style:italic">${escapar(site.lema)}</p>
        <p style="margin:0"><a href="${escapar(site.url)}" style="color:${AZUL}">${escapar(site.url.replace(/^https:\/\//, ''))}</a></p>
        <p style="margin:20px 0 0;font-size:13px;color:${CARBON};opacity:.7">${escapar(NO_RESPONDER)}</p>
      </div>
    </div>
  </body>
</html>`;
}

/** Le confirma a la persona que su solicitud quedó ingresada. */
export async function enviarConfirmacion(lead: Lead, ficha?: FichaLead | null, similares: SimilarLead[] = []): Promise<EnvioLead> {
  const envio = await enviarCorreo({
    to: lead.email,
    replyTo: site.email,
    subject: ASUNTO_CONFIRMACION,
    text: textoConfirmacion(lead, ficha, similares),
    html: htmlConfirmacion(lead, ficha, similares),
    // Para que los buzones no le contesten con su propia respuesta automática.
    headers: { 'Auto-Submitted': 'auto-generated' },
  });
  if (envio.estado === 'incierto') return { estado: 'error', detalle: `Confirmación sin confirmar: ${envio.detalle}` };
  return envio;
}

export async function enviarLead(lead: Lead, ficha?: FichaLead | null, broker?: string | null): Promise<EnvioLead> {
  // La solicitud se guarda en D1 antes de llegar acá. El correo es un aviso
  // al equipo (por Resend o el SMTP del hosting), nunca el registro principal.
  const esConsulta = lead.variante === 'contacto' || lead.variante === 'visita';
  const envio = await enviarCorreo({
    to: esConsulta ? CORREO_INFORMACIONES : destinos(),
    replyTo: lead.email,
    subject: asuntoLead(lead, ficha),
    text: textoLead(lead, ficha, broker),
    html: htmlLead(lead, ficha, broker),
  });
  if (envio.estado === 'incierto') return { estado: 'error', detalle: `Aviso sin confirmar: ${envio.detalle}` };
  return envio;
}
