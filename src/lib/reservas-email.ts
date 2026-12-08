import { site } from '@/data/site';
import { enviarCorreo } from './correo';
import { AZUL, CARBON, escapar, GRIS, htmlCabecera, htmlContacto, NO_RESPONDER, saludo, TERRACOTA, type EnvioLead } from './leads';

// Los correos de la reserva de visitas: el aviso a los socios y los dos que
// recibe quien reservó (el acuse y, cuando el equipo confirma, la confirmación
// con su enlace al calendario).
//
// Igual que el resto, salen por la puerta de correo.ts (Resend, o el SMTP del
// hosting si no hay clave) y nunca son el registro: la visita ya quedó en la
// agenda antes de llegar acá.

/**
 * A quién se le avisa de una visita nueva. Son los socios, no la casilla de
 * informaciones: una visita reservada compromete la hora de alguien.
 */
const EQUIPO_POR_DEFECTO = 'gpalma@cotaclara.cl,flabra@cotaclara.cl';

export const destinosAgenda = () =>
  (process.env.AGENDA_TO || EQUIPO_POR_DEFECTO)
    .split(',')
    .map((valor) => valor.trim())
    .filter(Boolean);

export type VisitaCorreo = {
  /** Fecha de Chile, YYYY-MM-DD. */
  fecha: string;
  /** Hora de Chile, HH:MM. */
  hora: string;
  nombre: string;
  rut: string;
  email: string;
  telefono: string;
  propiedad: string;
  comuna: string;
  /** La ficha pública. */
  url: string;
  /** El seguimiento en el panel. Solo va en el aviso al equipo. */
  panel: string;
  /** El calendario de la visita, cuando ya está confirmada. */
  calendario?: string;
};

const DIA = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

/** «lunes 15 de diciembre a las 10:00 h». La fecha ya viene en calendario chileno. */
export function cuando({ fecha, hora }: Pick<VisitaCorreo, 'fecha' | 'hora'>) {
  return `${DIA.format(new Date(`${fecha}T12:00:00Z`))} a las ${hora} h`;
}

const FILAS: (keyof VisitaCorreo)[] = ['nombre', 'rut', 'email', 'telefono'];
const ETIQUETAS: Partial<Record<keyof VisitaCorreo, string>> = {
  nombre: 'Nombre',
  rut: 'RUT',
  email: 'Correo',
  telefono: 'Teléfono',
};

const datos = (visita: VisitaCorreo) =>
  [
    ['Propiedad', visita.propiedad] as const,
    ['Comuna', visita.comuna] as const,
    ['Día y hora', `${cuando(visita)} (hora de Chile)`] as const,
    ...FILAS.map((clave) => [ETIQUETAS[clave] ?? clave, String(visita[clave] ?? '')] as const),
  ].filter(([, valor]) => valor);

// ─── Aviso al equipo ───

export const asuntoAviso = (visita: VisitaCorreo) => `Visita solicitada · ${visita.propiedad} · ${cuando(visita)}`;

export function textoAviso(visita: VisitaCorreo) {
  return [
    asuntoAviso(visita),
    '',
    'Queda pendiente de confirmación: confírmala o reagéndala desde la agenda del panel.',
    '',
    ...datos(visita).map(([etiqueta, valor]) => `${etiqueta}: ${valor}`),
    '',
    `Ver la propiedad: ${visita.url}`,
    `Seguimiento en el panel: ${visita.panel}`,
    `Agenda del panel: ${site.url}/panel/agenda`,
    '',
    `Responde este correo para escribirle directo a ${visita.nombre}.`,
  ].join('\n');
}

export function htmlAviso(visita: VisitaCorreo) {
  const filas = datos(visita)
    .map(
      ([etiqueta, valor]) => `<tr>
        <th align="left" style="padding:10px 16px 10px 0;border-bottom:1px solid ${GRIS};color:${AZUL};font-weight:600;vertical-align:top;white-space:nowrap">${escapar(etiqueta)}</th>
        <td style="padding:10px 0;border-bottom:1px solid ${GRIS};color:${CARBON};vertical-align:top">${escapar(valor)}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="es-CL">
  <body style="margin:0;padding:24px;background:#f6f6f6;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:${CARBON}">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-top:4px solid ${TERRACOTA};padding:24px">
      <p style="margin:0 0 4px;color:${AZUL};font-size:18px;font-weight:700">Visita solicitada</p>
      <p style="margin:0 0 20px;color:${CARBON};opacity:.7">Pendiente de confirmación. Llegó desde ${escapar(site.url)}</p>
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${filas}</table>
      <p style="margin:20px 0 0">
        <a href="${escapar(`${site.url}/panel/agenda`)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;background:${TERRACOTA};color:#ffffff;text-decoration:none;font-weight:600">Confirmar en la agenda</a>
        <a href="${escapar(visita.panel)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;border:1px solid ${AZUL};color:${AZUL};text-decoration:none;font-weight:600">Seguimiento</a>
      </p>
      <p style="margin:20px 0 0;color:${CARBON};opacity:.7">Responde este correo para escribirle directo a ${escapar(visita.nombre)}.</p>
    </div>
  </body>
</html>`;
}

/** Le avisa a los socios que alguien reservó una visita. */
export async function avisarVisita(visita: VisitaCorreo): Promise<EnvioLead> {
  const envio = await enviarCorreo({
    to: destinosAgenda(),
    replyTo: visita.email,
    subject: asuntoAviso(visita),
    text: textoAviso(visita),
    html: htmlAviso(visita),
  });
  if (envio.estado === 'incierto') return { estado: 'error', detalle: `Aviso de visita sin confirmar: ${envio.detalle}` };
  return envio;
}

// ─── Correos a quien reservó ───
//
// Como el resto de los automáticos, no repiten nada de lo que se escribió en
// el formulario salvo el primer nombre (y solo si son letras): el formulario es
// público y cualquiera puede poner el correo de otra persona. El día, la hora y
// el nombre de la propiedad sí van, porque salen de la base.

export const ASUNTO_PENDIENTE = 'Recibimos tu solicitud de visita · Cota Clara';
export const ASUNTO_CONFIRMADA = 'Tu visita quedó confirmada · Cota Clara';

const parrafos = (visita: VisitaCorreo, confirmada: boolean) =>
  confirmada
    ? [
        `Tu visita a «${visita.propiedad}» quedó confirmada para el ${cuando(visita)}, hora de Chile.`,
        'Te esperamos. Si necesitas cambiar el día o la hora, escríbenos o llámanos y lo coordinamos.',
      ]
    : [
        `Recibimos tu solicitud de visita a «${visita.propiedad}» para el ${cuando(visita)}, hora de Chile.`,
        'Queda reservada a tu nombre mientras la confirmamos. Te escribiremos dentro de un día hábil para confirmarte la hora.',
      ];

export function textoVisitante(visita: VisitaCorreo, confirmada: boolean) {
  return [
    saludo(visita.nombre),
    '',
    ...parrafos(visita, confirmada).flatMap((p) => [p, '']),
    `Ver la propiedad: ${visita.url}`,
    ...(confirmada && visita.calendario ? [`Agregar a tu calendario: ${visita.calendario}`] : []),
    '',
    'Si quieres cambiar la hora o agregar algo:',
    `WhatsApp: ${site.telefono}`,
    `Teléfono: ${site.telefono}`,
    `Correo: ${site.email}`,
    `Oficina: ${site.calle}, ${site.edificio}, ${site.comuna}`,
    '',
    `${site.nombre} · ${site.bajada}`,
    site.lema,
    site.url,
    '',
    NO_RESPONDER,
  ].join('\n');
}

export function htmlVisitante(visita: VisitaCorreo, confirmada: boolean) {
  const cuerpo = parrafos(visita, confirmada)
    .map((p) => `<p style="margin:0 0 16px">${escapar(p)}</p>`)
    .join('');
  const calendario =
    confirmada && visita.calendario
      ? `<a href="${escapar(visita.calendario)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;border:1px solid ${AZUL};color:${AZUL};text-decoration:none;font-weight:600">Agregar a tu calendario</a>`
      : '';

  return `<!doctype html>
<html lang="es-CL">
  <body style="margin:0;padding:24px;background:#f6f6f6;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:${CARBON}">
    <div style="max-width:560px;margin:0 auto;background:#ffffff">
      ${htmlCabecera()}
      <div style="padding:24px">
        <p style="margin:0 0 16px;color:${AZUL};font-size:18px;font-weight:700">${escapar(saludo(visita.nombre))}</p>
        ${cuerpo}
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 8px;border-collapse:collapse;background:${GRIS}">
          <tr><td style="padding:14px 18px">
            <span style="display:block;color:${AZUL};font-weight:700">${escapar(visita.propiedad)}</span>
            <span style="display:block;color:${CARBON}">${escapar(cuando(visita))} · hora de Chile</span>
            <span style="display:block;color:${CARBON};opacity:.75">${escapar(visita.comuna)}</span>
          </td></tr>
        </table>
        <p style="margin:16px 0">
          <a href="${escapar(visita.url)}" style="display:inline-block;margin:0 8px 8px 0;padding:10px 16px;background:${TERRACOTA};color:#ffffff;text-decoration:none;font-weight:600">Ver la propiedad</a>
          ${calendario}
        </p>
        <p style="margin:24px 0 8px;padding-top:16px;border-top:1px solid ${GRIS};color:${AZUL};font-weight:700">Si quieres cambiar la hora o agregar algo</p>
        ${htmlContacto(null)}
        <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid ${GRIS};color:${AZUL};font-weight:700">${escapar(site.nombre)} · ${escapar(site.bajada)}</p>
        <p style="margin:0;color:${CARBON};font-style:italic">${escapar(site.lema)}</p>
        <p style="margin:0"><a href="${escapar(site.url)}" style="color:${AZUL}">${escapar(site.url.replace(/^https:\/\//, ''))}</a></p>
        <p style="margin:20px 0 0;font-size:13px;color:${CARBON};opacity:.7">${escapar(NO_RESPONDER)}</p>
      </div>
    </div>
  </body>
</html>`;
}

/** El acuse a quien reservó, o la confirmación cuando el equipo ya la aprobó. */
export async function escribirAlVisitante(visita: VisitaCorreo, confirmada: boolean): Promise<EnvioLead> {
  const envio = await enviarCorreo({
    to: visita.email,
    replyTo: site.email,
    subject: confirmada ? ASUNTO_CONFIRMADA : ASUNTO_PENDIENTE,
    text: textoVisitante(visita, confirmada),
    html: htmlVisitante(visita, confirmada),
    headers: { 'Auto-Submitted': 'auto-generated' },
  });
  if (envio.estado === 'incierto') return { estado: 'error', detalle: `Correo de visita sin confirmar: ${envio.detalle}` };
  return envio;
}
