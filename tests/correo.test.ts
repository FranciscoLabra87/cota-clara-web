import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Resend sale a internet, así que acá se reemplaza fetch por lo que contestaría.
// Lo que se prueba es qué se le pide y qué hace el módulo con la respuesta.
const mundo = vi.hoisted(() => ({ smtp: [] as unknown[] }));

vi.mock('@/lib/db', () => ({ obtenerDB: async () => env.DB }));

vi.mock('@/lib/smtp', () => ({
  configuracionSmtp: () =>
    process.env.SMTP_HOST ? { lista: true } : { lista: false, detalle: 'Faltan variables SMTP: SMTP_HOST' },
  enviarSmtp: async (mensaje: unknown) => {
    mundo.smtp.push(mensaje);
    return { estado: 'enviado', id: 'smtp-1' };
  },
}));

const { configuracionCorreo, enviarCorreo } = await import('@/lib/correo');
const { enviarLead } = await import('@/lib/leads');
const { asuntoAviso, cuando, destinosAgenda, htmlVisitante, textoAviso, textoVisitante } = await import('@/lib/reservas-email');
const { POST: recibirContacto } = await import('@/app/api/contacto/route');

const mensaje = {
  to: 'cliente@example.com',
  subject: 'Asunto',
  text: 'Texto',
  html: '<p>Texto</p>',
  replyTo: 'contacto@cotaclara.cl',
  headers: { 'Auto-Submitted': 'auto-generated' },
};

const responder = (status: number, cuerpo: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(cuerpo), { status }));

beforeEach(() => {
  mundo.smtp = [];
  process.env.RESEND_API_KEY = 're_prueba';
  process.env.LEADS_FROM = 'Cota Clara <info@cotaclara.cl>';
  delete process.env.SMTP_HOST;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  delete process.env.RESEND_API_KEY;
  delete process.env.LEADS_FROM;
  delete process.env.SMTP_HOST;
});

describe('avisos de formularios', () => {
  const lead = {
    variante: 'contacto',
    nombre: 'Camila Rojas',
    rut: '',
    email: 'camila@example.com',
    telefono: '+56 9 1234 5678',
    tipo: '',
    comuna: '',
    motivo: '',
    fecha: '',
    mensaje: 'Quiero saber más sobre sus servicios.',
    propiedad: '',
  };

  it.each(['contacto', 'visita'])('envía la confirmación y el aviso de %s por separado', async (variante) => {
    vi.stubEnv('LEADS_TO', 'avisos@example.com');
    const fetch = responder(200, { id: 'resend-1' });

    const respuesta = await recibirContacto(new Request('https://www.cotaclara.cl/api/contacto', {
      method: 'POST',
      body: JSON.stringify({ ...lead, variante, acepto: 'si' }),
    }));

    expect(await respuesta.json()).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledTimes(2);
    const correos = fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)));
    expect(correos).toEqual(expect.arrayContaining([
      expect.objectContaining({
        to: ['informaciones@cotaclara.cl'],
        reply_to: lead.email,
        text: expect.stringContaining(lead.mensaje),
      }),
      expect.objectContaining({
        to: [lead.email],
        subject: 'Tu solicitud fue ingresada con éxito · Cota Clara',
        text: expect.not.stringContaining(lead.mensaje),
      }),
    ]));
  });

  it('envía el aviso de tasación al destino configurado', async () => {
    vi.stubEnv('LEADS_TO', 'avisos@example.com');
    const fetch = responder(200, { id: 'resend-1' });

    await enviarLead({ ...lead, variante: 'tasacion' });

    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body)).to).toEqual(['avisos@example.com']);
  });
});

describe('por dónde sale', () => {
  it('con clave de Resend sale por Resend, aunque también haya SMTP', async () => {
    process.env.SMTP_HOST = 'host12.example.com';
    responder(200, { id: 'resend-1' });
    expect(configuracionCorreo()).toEqual({ lista: true, via: 'resend' });
    expect(await enviarCorreo(mensaje)).toEqual({ estado: 'enviado', id: 'resend-1' });
    expect(mundo.smtp).toHaveLength(0);
  });

  it('sin clave cae al SMTP del hosting', async () => {
    delete process.env.RESEND_API_KEY;
    process.env.SMTP_HOST = 'host12.example.com';
    expect(configuracionCorreo()).toEqual({ lista: true, via: 'smtp' });
    expect(await enviarCorreo(mensaje)).toEqual({ estado: 'enviado', id: 'smtp-1' });
  });

  it('sin ninguno de los dos no está listo', () => {
    delete process.env.RESEND_API_KEY;
    expect(configuracionCorreo().lista).toBe(false);
  });
});

describe('Resend', () => {
  it('manda remitente, destinatarios, Reply-To y cabeceras con la clave', async () => {
    const fetch = responder(200, { id: 'resend-1' });
    await enviarCorreo({ ...mensaje, messageId: '<solicitud-1@cotaclara.cl>' });

    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer re_prueba');
    expect(JSON.parse(String(init.body))).toEqual({
      from: 'Cota Clara <info@cotaclara.cl>',
      to: ['cliente@example.com'],
      subject: 'Asunto',
      text: 'Texto',
      html: '<p>Texto</p>',
      reply_to: 'contacto@cotaclara.cl',
      headers: { 'Auto-Submitted': 'auto-generated', 'X-Cota-Ref': '<solicitud-1@cotaclara.cl>' },
    });
  });

  it('un rechazo 4xx es error, con el motivo de Resend', async () => {
    responder(403, { name: 'validation_error', message: 'The domain is not verified' });
    expect(await enviarCorreo(mensaje)).toEqual({
      estado: 'error',
      detalle: 'Resend 403 validation_error: The domain is not verified',
    });
  });

  it('un 5xx o un corte de red queda incierto, para no duplicar', async () => {
    responder(500, {});
    expect((await enviarCorreo(mensaje)).estado).toBe('incierto');

    vi.restoreAllMocks();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'));
    expect(await enviarCorreo(mensaje)).toEqual({ estado: 'incierto', detalle: 'sin red' });
  });
});


describe('correos de la reserva de visita', () => {
  const visita = {
    fecha: '2026-12-15',
    hora: '10:30',
    nombre: 'Camila Rojas',
    rut: '16.367.941-8',
    email: 'camila@example.com',
    telefono: '+56 9 1234 5678',
    propiedad: 'Casa con vista',
    comuna: 'Quilpué',
    url: 'https://www.cotaclara.cl/propiedades/casa-con-vista',
    panel: 'https://www.cotaclara.cl/panel/propiedades/7/seguimiento',
  };

  afterEach(() => {
    delete process.env.AGENDA_TO;
  });

  it('avisa a los dos socios y deja cambiarlo por variable del Worker', () => {
    expect(destinosAgenda()).toEqual(['gpalma@cotaclara.cl', 'flabra@cotaclara.cl']);
    process.env.AGENDA_TO = ' uno@cotaclara.cl , dos@cotaclara.cl ,';
    expect(destinosAgenda()).toEqual(['uno@cotaclara.cl', 'dos@cotaclara.cl']);
  });

  it('el día y la hora salen en hora de Chile, sin corrimiento', () => {
    expect(cuando(visita)).toBe('martes, 15 de diciembre a las 10:30 h');
    expect(asuntoAviso(visita)).toBe('Visita solicitada · Casa con vista · martes, 15 de diciembre a las 10:30 h');
  });

  it('el aviso al equipo lleva el RUT y el teléfono; el del visitante, no', () => {
    const equipo = textoAviso(visita);
    expect(equipo).toContain('16.367.941-8');
    expect(equipo).toContain('+56 9 1234 5678');
    expect(equipo).toContain(visita.panel);

    const persona = textoVisitante(visita, false);
    expect(persona).not.toContain('16.367.941-8');
    expect(persona).not.toContain(visita.panel);
    expect(persona).toContain('Hola, Camila:');
    expect(persona).toContain('mientras la confirmamos');
  });

  it('solo la confirmación ofrece el calendario', () => {
    expect(textoVisitante(visita, false)).not.toContain('Agregar a tu calendario');
    const confirmada = { ...visita, calendario: 'https://www.cotaclara.cl/api/reservas/calendario?clave=abc' };
    expect(textoVisitante(confirmada, true)).toContain('Agregar a tu calendario: https://www.cotaclara.cl/api/reservas/calendario?clave=abc');
    expect(htmlVisitante(confirmada, true)).toContain('quedó confirmada');
    expect(htmlVisitante(confirmada, false)).not.toContain('clave=abc');
  });

  it('no repite un nombre que no sea de letras, para no usar el correo de relevo', () => {
    expect(textoVisitante({ ...visita, nombre: 'http://spam.example.com mira esto' }, false)).toContain('Hola:');
  });
});
