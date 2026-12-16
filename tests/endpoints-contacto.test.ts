import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pedir, sesionDePrueba } from './sesion';

// Dos perillas para simular lo que puede salir mal: que la base no responda y
// lo que conteste el servicio de correo. Resend sale a internet, así que acá
// se reemplaza por su resultado; lo que se prueba es qué hace la ruta con él.
const mundo = vi.hoisted(() => ({
  baseCaida: false,
  correo: { estado: 'sin-configurar' } as
    | { estado: 'enviado'; id: string }
    | { estado: 'sin-configurar' }
    | { estado: 'error'; detalle: string },
  respuesta: { estado: 'enviado', id: 'respuesta-prueba' } as
    | { estado: 'enviado'; id: string }
    | { estado: 'sin-configurar' }
    | { estado: 'error'; detalle: string }
    | { estado: 'incierto'; detalle: string },
  enviosRespuesta: [] as Array<{ id: number; email: string; respuesta: string; clave: string }>,
  confirmacion: { estado: 'enviado', id: 'confirmacion-prueba' } as
    | { estado: 'enviado'; id: string }
    | { estado: 'sin-configurar' }
    | { estado: 'error'; detalle: string },
  confirmaciones: [] as string[],
  avisos: [] as Array<{ lead: Record<string, string>; ficha: Record<string, string> | null | undefined }>,
  fichasConfirmadas: [] as Array<Record<string, string> | null | undefined>,
  similaresConfirmadas: [] as Array<Array<{ titulo: string; url: string; foto: string | null }>>,
}));

vi.mock('@/lib/db', () => ({
  obtenerDB: async () => {
    if (mundo.baseCaida) throw new Error('la base no responde');
    return env.DB;
  },
  obtenerFotos: async () => env.FOTOS,
}));

vi.mock('@/lib/leads', async (original) => ({
  ...(await original<typeof import('@/lib/leads')>()),
  enviarLead: async (lead: Record<string, string>, ficha?: Record<string, string> | null) => {
    mundo.avisos.push({ lead, ficha });
    return mundo.correo;
  },
  enviarConfirmacion: async (
    lead: { email: string },
    ficha?: Record<string, string> | null,
    similares: Array<{ titulo: string; url: string; foto: string | null }> = [],
  ) => {
    mundo.confirmaciones.push(lead.email);
    mundo.fichasConfirmadas.push(ficha);
    mundo.similaresConfirmadas.push(similares);
    return mundo.confirmacion;
  },
}));

vi.mock('@/lib/respuesta-email', () => ({
  enviarRespuesta: async (datos: { id: number; email: string; respuesta: string; clave: string }) => {
    mundo.enviosRespuesta.push(datos);
    return mundo.respuesta;
  },
}));

const { POST: contacto } = await import('../src/app/api/contacto/route');
const { POST: responderSolicitud, PATCH: reintentarSolicitud, DELETE: borrarSolicitud } = await import('../src/app/api/panel/solicitudes/[id]/route');
const { MAX_CONFIRMACIONES_POR_CORREO, MAX_POR_IP, solicitudesRecientes, solicitudesSinResponder } = await import('@/lib/solicitudes');
const { ASUNTO_CONFIRMACION, asuntoLead, htmlConfirmacion, htmlLead, saludo, textoConfirmacion, textoLead } = await import('@/lib/leads');

const ruta = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });

const formulario = (extra: Record<string, unknown> = {}) => ({
  variante: 'tasacion',
  nombre: 'Camila Rojas',
  email: 'camila@example.com',
  telefono: '+56 9 1234 5678',
  tipo: 'Departamento',
  comuna: 'Providencia',
  mensaje: 'Quiero tasar mi departamento.',
  acepto: 'si',
  ...extra,
});

const enviar = (body: unknown, ip: string | null = '203.0.113.10') =>
  contacto(
    pedir('/api/contacto', null, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(ip ? { 'CF-Connecting-IP': ip } : {}) },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

const filas = async () =>
  (await env.DB.prepare('SELECT * FROM solicitudes ORDER BY id').all<Record<string, string | number | null>>()).results;

beforeEach(() => {
  mundo.baseCaida = false;
  mundo.correo = { estado: 'sin-configurar' };
  mundo.respuesta = { estado: 'enviado', id: 'respuesta-prueba' };
  mundo.enviosRespuesta = [];
  mundo.confirmacion = { estado: 'enviado', id: 'confirmacion-prueba' };
  mundo.confirmaciones = [];
  mundo.avisos = [];
  mundo.fichasConfirmadas = [];
  mundo.similaresConfirmadas = [];
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_PORT;
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  delete process.env.LEADS_FROM;
  delete process.env.RESEND_API_KEY;
});

describe('una solicitud no se pierde', () => {
  it('queda guardada y la persona recibe ok aunque no haya correo configurado', async () => {
    const res = await enviar(formulario());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    const [fila] = await filas();
    expect(fila).toMatchObject({
      variante: 'tasacion',
      nombre: 'Camila Rojas',
      email: 'camila@example.com',
      telefono: '+56 9 1234 5678',
      comuna: 'Providencia',
      mensaje: 'Quiero tasar mi departamento.',
      correo: 'sin-configurar',
    });
  });

  it('guarda de dónde llegó, solo con las claves conocidas', async () => {
    await enviar(formulario({ origen: 'utm_source=meta&utm_medium=paid&utm_campaign=mackenna&fbclid=1&ref=l.instagram.com&otra=x' }));
    const [fila] = await filas();
    expect(fila.origen).toBe('utm_source=meta&utm_medium=paid&utm_campaign=mackenna&fbclid=1&ref=l.instagram.com');
  });

  it('sin origen la guarda igual, con el origen vacío', async () => {
    await enviar(formulario());
    const [fila] = await filas();
    expect(fila.origen).toBe('');
  });

  it('anota que el aviso por correo salió', async () => {
    mundo.correo = { estado: 'enviado', id: 'abc' };
    expect((await enviar(formulario())).status).toBe(200);
    expect((await filas())[0].correo).toBe('enviado');
  });

  it('si el correo falla, igual queda guardada y la persona recibe ok', async () => {
    mundo.correo = { estado: 'error', detalle: 'el servicio no respondió' };
    expect((await enviar(formulario())).status).toBe(200);
    expect((await filas())[0].correo).toBe('error');
  });

  it('si la base no responde pero el correo sale, también llegó', async () => {
    mundo.baseCaida = true;
    mundo.correo = { estado: 'enviado', id: 'abc' };
    expect((await enviar(formulario())).status).toBe(200);
  });

  it('solo le dice a la persona que no llegó cuando no quedó en ninguna parte', async () => {
    mundo.baseCaida = true;

    mundo.correo = { estado: 'sin-configurar' };
    expect((await enviar(formulario())).status).toBe(503);

    mundo.correo = { estado: 'error', detalle: 'el servicio no respondió' };
    expect((await enviar(formulario())).status).toBe(502);
  });
});

describe('lo que no se guarda', () => {
  it('descarta en silencio a quien llena el campo trampa', async () => {
    const res = await enviar(formulario({ empresa: 'Bot S.A.' }));
    expect(res.status).toBe(200);
    expect(await filas()).toHaveLength(0);
  });

  it('rechaza el formulario sin nombre, sin correo válido o sin el consentimiento', async () => {
    expect((await enviar(formulario({ nombre: 'C' }))).status).toBe(422);
    expect((await enviar(formulario({ email: 'no-es-un-correo' }))).status).toBe(422);
    expect((await enviar(formulario({ acepto: '' }))).status).toBe(422);
    expect(await filas()).toHaveLength(0);
  });

  it('exige que la consulta de contacto explique el requerimiento', async () => {
    expect((await enviar(formulario({ variante: 'contacto', mensaje: 'Breve' }))).status).toBe(422);
    expect(await filas()).toHaveLength(0);
  });

  it('responde 400 si el cuerpo no es JSON', async () => {
    expect((await enviar('esto no es json')).status).toBe(400);
  });
});

describe('lo que guarda', () => {
  it('una variante que no conoce queda como consulta', async () => {
    await enviar(formulario({ variante: 'inventada' }));
    expect((await filas())[0].variante).toBe('contacto');
  });

  it('corta los textos al largo que acepta el formulario', async () => {
    await enviar(formulario({ mensaje: 'a'.repeat(5000), nombre: 'b'.repeat(300) }));
    const [fila] = await filas();
    expect(String(fila.mensaje)).toHaveLength(2000);
    expect(String(fila.nombre)).toHaveLength(120);
  });

  it('guarda la conexión para el tope, pero no la entrega al panel', async () => {
    await enviar(formulario(), '203.0.113.77');
    expect((await filas())[0].ip).toBe('203.0.113.77');

    const [solicitud] = await solicitudesRecientes();
    expect(solicitud).not.toHaveProperty('ip');
    expect(solicitud.nombre).toBe('Camila Rojas');
  });
});

describe('tope contra el abuso', () => {
  it('frena a la conexión que manda muchas seguidas, sin afectar a las demás', async () => {
    for (let i = 0; i < MAX_POR_IP; i += 1) {
      expect((await enviar(formulario(), '203.0.113.50')).status).toBe(200);
    }

    const frenada = await enviar(formulario(), '203.0.113.50');
    expect(frenada.status).toBe(429);
    expect(await filas()).toHaveLength(MAX_POR_IP);

    expect((await enviar(formulario(), '203.0.113.51')).status).toBe(200);
  });

  it('las solicitudes viejas no cuentan para el tope', async () => {
    for (let i = 0; i < MAX_POR_IP; i += 1) {
      await env.DB.prepare(
        "INSERT INTO solicitudes (nombre, email, ip, creada_en) VALUES ('Antigua', 'a@example.com', '203.0.113.60', datetime('now', '-1 hour'))",
      ).run();
    }
    expect((await enviar(formulario(), '203.0.113.60')).status).toBe(200);
  });
});

describe('solicitudes en el panel', () => {
  const borrar = (id: string | number, cookie: string | null) =>
    borrarSolicitud(pedir(`/api/panel/solicitudes/${id}`, cookie, { method: 'DELETE' }), ruta(id));

  it('salen de la más nueva a la más vieja', async () => {
    await env.DB.prepare(
      "INSERT INTO solicitudes (nombre, email, creada_en) VALUES ('Primera', 'a@example.com', datetime('now', '-2 days')), ('Última', 'b@example.com', datetime('now')), ('Del medio', 'c@example.com', datetime('now', '-1 day'))",
    ).run();
    expect((await solicitudesRecientes()).map((s) => s.nombre)).toEqual(['Última', 'Del medio', 'Primera']);
  });

  it('sin sesión no se puede borrar', async () => {
    await enviar(formulario());
    const [fila] = await filas();
    expect((await borrar(Number(fila.id), null)).status).toBe(401);
    expect(await filas()).toHaveLength(1);
  });

  it('borrarla elimina los datos de la persona, y en la bitácora queda solo quién y cuál', async () => {
    await enviar(formulario());
    const [fila] = await filas();
    const { cookie, usuarioId } = await sesionDePrueba({ rol: 'EDITOR' });

    expect((await borrar(Number(fila.id), cookie)).status).toBe(200);
    expect(await filas()).toHaveLength(0);

    const evento = await env.DB.prepare("SELECT usuario_id, detalle FROM log_eventos WHERE accion = 'SOLICITUD_ELIMINADA'").first<{
      usuario_id: number;
      detalle: string;
    }>();
    expect(evento!.usuario_id).toBe(usuarioId);
    expect(evento!.detalle).not.toContain('camila');
    expect(evento!.detalle).not.toContain('Camila');
  });

  it('404 si no existe y 400 si el id no sirve', async () => {
    const { cookie } = await sesionDePrueba();
    expect((await borrar(9999, cookie)).status).toBe(404);
    expect((await borrar('abc', cookie)).status).toBe(400);
  });
});

describe('respuesta desde el panel', () => {
  const responder = (id: string | number, cookie: string | null, body: Record<string, unknown>) =>
    responderSolicitud(pedir(`/api/panel/solicitudes/${id}`, cookie, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }), ruta(id));
  const reintentar = (id: string | number, cookie: string | null) =>
    reintentarSolicitud(pedir(`/api/panel/solicitudes/${id}`, cookie, { method: 'PATCH' }), ruta(id));
  const activarCorreo = () => {
    process.env.SMTP_HOST = 'mail.example.com';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'contacto@example.com';
    process.env.SMTP_PASS = 'clave-de-prueba';
    process.env.LEADS_FROM = 'Cota Clara <contacto@cotaclara.cl>';
  };

  it('exige sesión y configuración de salida antes de tomar el ticket', async () => {
    await enviar(formulario({ variante: 'contacto', mensaje: 'Necesito asesoría para vender.' }));
    const [fila] = await filas();
    const { cookie } = await sesionDePrueba({ rol: 'EDITOR' });
    expect((await responder(Number(fila.id), null, { respuesta: 'Gracias por escribirnos.', nota: 'Se revisará venta.' })).status).toBe(401);
    expect((await responder(Number(fila.id), cookie, { respuesta: 'Gracias por escribirnos.', nota: 'Se revisará venta.' })).status).toBe(503);
    expect((await filas())[0].estado).toBe('pendiente');
    expect(mundo.enviosRespuesta).toHaveLength(0);
  });

  it('valida respuesta y nota, envía al correo de la solicitud y guarda responsable y fecha una sola vez', async () => {
    activarCorreo();
    await enviar(formulario({ variante: 'contacto', mensaje: 'Quiero conocer sus servicios.' }));
    const [fila] = await filas();
    const id = Number(fila.id);
    const { cookie, usuarioId } = await sesionDePrueba({ rol: 'EDITOR' });
    expect((await responder(id, cookie, { respuesta: 'Corta', nota: 'Ok' })).status).toBe(422);
    const respuesta = 'Gracias por escribirnos. Podemos agendar una reunión esta semana.';
    expect((await responder(id, cookie, { respuesta, nota: 'Consulta general; propuse reunión.', email: 'intruso@example.com' })).status).toBe(200);
    const guardada = (await filas())[0];
    expect(guardada).toMatchObject({
      estado: 'respondida',
      respuesta_texto: respuesta,
      nota_respuesta: 'Consulta general; propuse reunión.',
      respuesta_email_id: 'respuesta-prueba',
      respondida_por: usuarioId,
    });
    expect(guardada.respondida_en).toBeTruthy();
    expect(mundo.enviosRespuesta).toHaveLength(1);
    expect(mundo.enviosRespuesta[0].email).toBe('camila@example.com');
    expect((await responder(id, cookie, { respuesta, nota: 'Otra nota' })).status).toBe(409);
    expect(mundo.enviosRespuesta).toHaveLength(1);
  });

  it('conserva el texto y la clave para reintentar un envío rechazado', async () => {
    activarCorreo();
    await enviar(formulario());
    const id = Number((await filas())[0].id);
    const { cookie } = await sesionDePrueba();
    mundo.respuesta = { estado: 'error', detalle: 'SMTP rechazó el envío' };
    expect((await responder(id, cookie, { respuesta: 'Tu tasación está en revisión.', nota: 'Falta coordinar visita.' })).status).toBe(502);
    expect((await filas())[0].estado).toBe('error');
    const primer = mundo.enviosRespuesta[0];
    mundo.respuesta = { estado: 'enviado', id: 'reintento-prueba' };
    expect((await reintentar(id, cookie)).status).toBe(200);
    expect((await filas())[0]).toMatchObject({ estado: 'respondida', respuesta_email_id: 'reintento-prueba' });
    expect(mundo.enviosRespuesta[1].clave).toBe(primer.clave);
    expect(mundo.enviosRespuesta[1].respuesta).toBe(primer.respuesta);
  });

  it('si el resultado es incierto bloquea el reintento inmediato y el borrado', async () => {
    activarCorreo();
    await enviar(formulario());
    const id = Number((await filas())[0].id);
    const { cookie } = await sesionDePrueba();
    mundo.respuesta = { estado: 'incierto', detalle: 'se cortó la red' };
    expect((await responder(id, cookie, { respuesta: 'Revisaremos tu tasación y te contactaremos.', nota: 'Pendiente de confirmación.' })).status).toBe(503);
    expect((await filas())[0].estado).toBe('enviando');
    expect((await reintentar(id, cookie)).status).toBe(409);
    expect((await borrarSolicitud(pedir(`/api/panel/solicitudes/${id}`, cookie, { method: 'DELETE' }), ruta(id))).status).toBe(409);
  });
});

describe('confirmación a quien llenó el formulario', () => {
  const lead = {
    variante: 'tasacion',
    nombre: 'Camila Rojas',
    email: 'camila@example.com',
    telefono: '',
    tipo: '',
    comuna: 'Providencia',
    motivo: '',
    fecha: '',
    mensaje: 'Compra barato en spam.example',
    propiedad: '',
  };

  it('se le manda al correo del formulario cuando la solicitud queda guardada', async () => {
    expect((await enviar(formulario())).status).toBe(200);
    expect(mundo.confirmaciones).toEqual(['camila@example.com']);
  });

  it('si la solicitud no se guardó, no se confirma nada', async () => {
    mundo.baseCaida = true;
    mundo.correo = { estado: 'enviado', id: 'abc' };
    expect((await enviar(formulario())).status).toBe(200);
    expect(mundo.confirmaciones).toEqual([]);
  });

  it('si la confirmación falla, la persona igual recibe ok', async () => {
    mundo.confirmacion = { estado: 'error', detalle: 'el servidor no respondió' };
    expect((await enviar(formulario())).status).toBe(200);
    expect(await filas()).toHaveLength(1);
  });

  it('deja de mandarle a una misma casilla pasado el tope del día, pero guarda la solicitud', async () => {
    for (let i = 0; i < MAX_CONFIRMACIONES_POR_CORREO + 2; i += 1) {
      expect((await enviar(formulario({ email: i % 2 ? 'CAMILA@example.com' : 'camila@example.com' }), `203.0.113.${100 + i}`)).status).toBe(200);
    }
    expect(mundo.confirmaciones).toHaveLength(MAX_CONFIRMACIONES_POR_CORREO);
    expect(await filas()).toHaveLength(MAX_CONFIRMACIONES_POR_CORREO + 2);
  });

  it('no repite lo que se escribió en el formulario, salvo un primer nombre de solo letras', () => {
    const texto = textoConfirmacion(lead);
    const html = htmlConfirmacion(lead);
    for (const cuerpo of [texto, html]) {
      expect(cuerpo).not.toContain('spam.example');
      expect(cuerpo).not.toContain('Providencia');
      expect(cuerpo).not.toContain('Rojas');
      expect(cuerpo).toContain('Camila');
      expect(cuerpo).toContain('tasación');
      expect(cuerpo).toContain('contacto@cotaclara.cl');
      expect(cuerpo).toContain('no lo respondas');
    }
    expect(ASUNTO_CONFIRMACION).toContain('ingresada con éxito');
  });

  it('lleva todas las vías de contacto, con el WhatsApp enlazado', () => {
    for (const cuerpo of [textoConfirmacion(lead), htmlConfirmacion(lead)]) {
      expect(cuerpo).toContain('https://wa.me/56940012319');
      expect(cuerpo).toContain('+56 9 4001 2319');
      expect(cuerpo).toContain('Lunes a viernes');
      expect(cuerpo).toContain('Av. Manquehue Norte 882');
    }
    // El saludo del WhatsApp nombra la propiedad cuando la consulta salió de su ficha.
    const ficha = { titulo: 'Casa con vista', precio: '5.000 UF · Venta', url: 'https://www.cotaclara.cl/propiedades/casa-quilpue', panel: '' };
    expect(textoConfirmacion({ ...lead, variante: 'visita' }, ficha)).toContain(encodeURIComponent('«Casa con vista»'));
  });

  it('lleva las propiedades sugeridas, con su precio y su enlace', () => {
    const similares = [
      { titulo: 'Oficina 804', detalle: 'Oficina · Santiago', precio: 'UF 18 al mes', url: 'https://www.cotaclara.cl/propiedades/oficina-804', foto: 'https://www.cotaclara.cl/fotos/a.jpg?w=256' },
      { titulo: 'Local 3', detalle: 'Local · Chillán', precio: 'UF 14 al mes', url: 'https://www.cotaclara.cl/propiedades/local-3', foto: null },
    ];
    for (const cuerpo of [textoConfirmacion(lead, null, similares), htmlConfirmacion(lead, null, similares)]) {
      expect(cuerpo).toContain('También te pueden interesar');
      expect(cuerpo).toContain('Oficina 804');
      expect(cuerpo).toContain('https://www.cotaclara.cl/propiedades/local-3');
      expect(cuerpo).toContain('UF 14 al mes');
    }
    expect(htmlConfirmacion(lead, null, similares)).toContain('https://www.cotaclara.cl/fotos/a.jpg?w=256');
    // Sin sugeridas no queda el título de la sección colgando.
    expect(htmlConfirmacion(lead)).not.toContain('También te pueden interesar');
  });

  it('un nombre que no es solo letras no entra al saludo', () => {
    expect(saludo('José-Tomás Pérez')).toBe('Hola, José-Tomás:');
    expect(saludo('visita http://spam.example')).toBe('Hola, visita:');
    expect(saludo('http://spam.example')).toBe('Hola:');
    expect(saludo('<b>Ana</b>')).toBe('Hola:');
  });
});

describe('formulario de la ficha de una propiedad', () => {
  const publicar = async (slug: string, estado = 'PUBLICADA') =>
    (await env.DB.prepare(
      `INSERT INTO propiedades (slug, titulo, tipo, operacion, comuna, precio_valor, precio_moneda, publicada, estado)
       VALUES (?, 'Casa con vista', 'casa', 'venta', 'Quilpué', 5000, 'UF', '2026-11-17', ?) RETURNING id`,
    )
      .bind(slug, estado)
      .first<{ id: number }>())!.id;

  const desdeLaFicha = (extra: Record<string, unknown> = {}) =>
    formulario({ variante: 'visita', propiedad: 'casa-quilpue', motivo: 'Agendar una reunión', mensaje: '', ...extra });

  it('el aviso y la confirmación llevan la propiedad leída de la base, con sus enlaces', async () => {
    const id = await publicar('casa-quilpue');
    expect((await enviar(desdeLaFicha())).status).toBe(200);

    const ficha = mundo.avisos[0].ficha;
    expect(ficha).toMatchObject({
      titulo: 'Casa con vista',
      url: 'https://www.cotaclara.cl/propiedades/casa-quilpue',
      panel: `https://www.cotaclara.cl/panel/propiedades/${id}/seguimiento`,
    });
    expect(ficha?.precio).toContain('UF');
    expect(mundo.fichasConfirmadas[0]).toEqual(ficha);
    expect((await filas())[0].motivo).toBe('Agendar una reunión');
  });

  it('la confirmación lleva las parecidas de la base, sin la consultada ni los borradores', async () => {
    await publicar('casa-quilpue');
    await publicar('casa-quilpue-2');
    await publicar('casa-quilpue-borrador', 'BORRADOR');

    expect((await enviar(desdeLaFicha())).status).toBe(200);

    expect(mundo.similaresConfirmadas[0].map((s) => s.url)).toEqual(['https://www.cotaclara.cl/propiedades/casa-quilpue-2']);
  });

  it('un motivo que no es de la ficha queda como pedir información', async () => {
    await publicar('casa-quilpue');
    await enviar(desdeLaFicha({ motivo: 'Comprar ya <b>' }));
    expect((await filas())[0].motivo).toBe('Pedir información');
  });

  it('una propiedad en borrador o que no existe no entra al aviso, pero el lead llega igual', async () => {
    await publicar('casa-quilpue', 'BORRADOR');
    expect((await enviar(desdeLaFicha())).status).toBe(200);
    expect((await enviar(desdeLaFicha({ propiedad: 'no-existe' }), '203.0.113.11')).status).toBe(200);
    expect(mundo.avisos.map((a) => a.ficha)).toEqual([null, null]);
    expect(await filas()).toHaveLength(2);
  });

  it('el aviso dice qué se pidió y por cuál propiedad', () => {
    const ficha = { titulo: 'Casa con vista', precio: '5.000 UF · Venta', url: 'https://www.cotaclara.cl/propiedades/casa-quilpue', panel: 'https://www.cotaclara.cl/panel/propiedades/1/seguimiento' };
    const lead = { variante: 'visita', nombre: 'Camila Rojas', email: 'camila@example.com', telefono: '', tipo: '', comuna: '', motivo: 'Agendar una reunión', fecha: '', mensaje: 'Hola', propiedad: 'casa-quilpue' };

    expect(asuntoLead(lead, ficha)).toBe('Solicitud de reunión · Camila Rojas · Casa con vista');
    expect(asuntoLead({ ...lead, motivo: 'Pedir información' }, ficha)).toBe('Consulta por propiedad · Camila Rojas · Casa con vista');
    for (const cuerpo of [textoLead(lead, ficha), htmlLead(lead, ficha)]) {
      expect(cuerpo).toContain('Casa con vista · 5.000 UF · Venta');
      expect(cuerpo).toContain(ficha.url);
      expect(cuerpo).toContain(ficha.panel);
    }
    for (const cuerpo of [textoConfirmacion(lead, ficha), htmlConfirmacion(lead, ficha)]) {
      expect(cuerpo).toContain('reunión por «Casa con vista»');
      expect(cuerpo).toContain(ficha.url);
      expect(cuerpo).not.toContain(ficha.panel);
    }
  });
});

describe('landing de propietarios', () => {
  const publicarDestacada = () =>
    env.DB.prepare(
      `INSERT INTO propiedades (slug, titulo, tipo, operacion, comuna, precio_valor, precio_moneda, publicada, estado, destacada)
       VALUES ('casa-destacada', 'Casa destacada', 'casa', 'venta', 'Ñuñoa', 9000, 'UF', '2026-11-17', 'PUBLICADA', 1)`,
    ).run();

  const delDueno = (extra: Record<string, unknown> = {}) =>
    formulario({ oferta: 'estimacion', tipo: 'departamento', comuna: 'Macul', motivo: 'Arrendar', mensaje: '62 m², 2 dormitorios', ...extra });

  it('entra como tasación, con el motivo armado por el servidor y sin propiedades sugeridas', async () => {
    await publicarDestacada();
    expect((await enviar(delDueno())).status).toBe(200);

    const [fila] = await filas();
    expect(fila).toMatchObject({ variante: 'tasacion', motivo: 'Estimación gratis · Arrendar', mensaje: '62 m², 2 dormitorios' });
    expect(mundo.confirmaciones).toEqual(['camila@example.com']);
    expect(mundo.similaresConfirmadas).toEqual([[]]);
  });

  it('una tasación común sí lleva las destacadas', async () => {
    await publicarDestacada();
    await enviar(formulario());
    expect(mundo.similaresConfirmadas[0]).toHaveLength(1);
  });

  it('lo que no es vender ni arrendar queda como aún no lo decido', async () => {
    await enviar(delDueno({ motivo: 'Comprar <b>' }));
    expect((await filas())[0].motivo).toBe('Estimación gratis · Aún no lo decido');
  });

  it('sin un teléfono para entregarle la estimación no guarda nada', async () => {
    expect((await enviar(delDueno({ telefono: '' }))).status).toBe(422);
    expect((await enviar(delDueno({ telefono: '1234' }), '203.0.113.11')).status).toBe(422);
    expect(await filas()).toHaveLength(0);
  });

  it('nadie se pone el motivo de estimación a mano', async () => {
    await enviar(formulario({ motivo: 'Estimación gratis · Vender' }));
    expect((await filas())[0].motivo).toBe('');
  });

  it('el aviso dice que es una estimación y su plazo, y la confirmación repite el plazo', () => {
    const lead = {
      variante: 'tasacion',
      nombre: 'Camila Rojas',
      email: 'camila@example.com',
      telefono: '+56 9 1234 5678',
      tipo: 'departamento',
      comuna: 'Macul',
      motivo: 'Estimación gratis · Vender',
      fecha: '',
      mensaje: '',
      propiedad: '',
    };
    expect(asuntoLead(lead)).toBe('Estimación gratis para propietario · 48 horas hábiles · Camila Rojas · Macul');
    const texto = textoConfirmacion(lead);
    expect(texto).toContain('Tu solicitud de estimación de valor fue ingresada con éxito');
    expect(texto).toContain('dentro de las 48 horas hábiles siguientes');
    expect(texto).toContain('no tiene costo');
  });
});

describe('formulario «Te llamamos»', () => {
  const publicarDestacada = () =>
    env.DB.prepare(
      `INSERT INTO propiedades (slug, titulo, tipo, operacion, comuna, precio_valor, precio_moneda, publicada, estado, destacada)
       VALUES ('casa-destacada', 'Casa destacada', 'casa', 'venta', 'Ñuñoa', 9000, 'UF', '2026-11-17', 'PUBLICADA', 1)`,
    ).run();

  // Lo que manda FormularioLlamada: sin mensaje, la operación en `motivo` y
  // residencial o comercial en `tipo`.
  const llamada = (extra: Record<string, unknown> = {}) => ({
    variante: 'contacto',
    oferta: 'llamada',
    nombre: 'Camila Rojas',
    email: 'camila@example.com',
    telefono: '+56 9 1234 5678',
    motivo: 'Arriendo',
    tipo: 'Residencial',
    comuna: 'Macul',
    acepto: 'si',
    ...extra,
  });

  it('entra como consulta sin mensaje, con el motivo armado por el servidor', async () => {
    expect((await enviar(llamada({ mensaje: 'texto que el formulario no manda' }))).status).toBe(200);

    const [fila] = await filas();
    expect(fila).toMatchObject({
      variante: 'contacto',
      motivo: 'Llamada · Arriendo',
      tipo: 'Residencial',
      comuna: 'Macul',
      telefono: '+56 9 1234 5678',
      mensaje: '',
    });
    expect(mundo.avisos).toHaveLength(1);
    expect(mundo.confirmaciones).toEqual(['camila@example.com']);
  });

  it('las cuatro respuestas salen de listas cerradas', async () => {
    const malas = [
      llamada({ motivo: 'Comprar <b>' }),
      llamada({ motivo: '' }),
      llamada({ tipo: 'Industrial' }),
      llamada({ comuna: 'Mi casa' }),
      llamada({ comuna: '' }),
    ];
    for (const [i, cuerpo] of malas.entries()) {
      expect((await enviar(cuerpo, `203.0.113.${20 + i}`)).status, JSON.stringify(cuerpo)).toBe(422);
    }
    expect(await filas()).toHaveLength(0);
  });

  it('sin un teléfono para llamar no guarda nada', async () => {
    expect((await enviar(llamada({ telefono: '' }))).status).toBe(422);
    expect((await enviar(llamada({ telefono: '1234' }), '203.0.113.11')).status).toBe(422);
    expect(await filas()).toHaveLength(0);
  });

  it('sigue pidiendo nombre, correo y autorización', async () => {
    expect((await enviar(llamada({ nombre: '' }))).status).toBe(422);
    expect((await enviar(llamada({ email: 'no-es-correo' }), '203.0.113.12')).status).toBe(422);
    expect((await enviar(llamada({ acepto: '' }), '203.0.113.13')).status).toBe(422);
    expect(await filas()).toHaveLength(0);
  });

  it('acepta «Otra comuna o región»', async () => {
    expect((await enviar(llamada({ comuna: 'Otra comuna o región', motivo: 'Canje', tipo: 'Comercial' }))).status).toBe(200);
    expect((await filas())[0]).toMatchObject({ motivo: 'Llamada · Canje', tipo: 'Comercial', comuna: 'Otra comuna o región' });
  });

  it('una consulta común sigue pidiendo su mensaje y nadie se pone el motivo de llamada a mano', async () => {
    expect((await enviar(formulario({ variante: 'contacto', mensaje: 'corto' }))).status).toBe(422);
    await enviar(formulario({ variante: 'contacto', motivo: 'Llamada · Canje', mensaje: 'Quiero que me llamen por favor.' }), '203.0.113.14');
    expect((await filas())[0].motivo).toBe('');
  });

  it('una tasación no lleva propiedades sugeridas; las demás sí', async () => {
    await publicarDestacada();
    await enviar(llamada({ motivo: 'Tasación' }));
    await enviar(llamada({ motivo: 'Compra o venta', email: 'otra@example.com' }), '203.0.113.15');
    expect(mundo.similaresConfirmadas[0]).toEqual([]);
    expect(mundo.similaresConfirmadas[1]).toHaveLength(1);
  });

  it('el aviso pide llamar y la confirmación promete la llamada', () => {
    const lead = {
      variante: 'contacto',
      nombre: 'Camila Rojas',
      email: 'camila@example.com',
      telefono: '+56 9 1234 5678',
      tipo: 'Comercial',
      comuna: 'Providencia',
      motivo: 'Llamada · Arriendo',
      fecha: '',
      mensaje: '',
      propiedad: '',
    };
    expect(asuntoLead(lead)).toBe('Llamar al cliente · Arriendo · Comercial · Camila Rojas · Providencia');
    expect(textoConfirmacion(lead)).toContain('Tu solicitud de llamada fue ingresada con éxito. Un ejecutivo de Cota Clara te llamará dentro de un día hábil.');
  });
});

describe('formulario de requisitos para visitar', () => {
  const publicar = async (slug: string) =>
    (await env.DB.prepare(
      `INSERT INTO propiedades (slug, titulo, tipo, operacion, comuna, precio_valor, precio_moneda, publicada, estado)
       VALUES (?, 'Departamento en Macul', 'departamento', 'arriendo', 'Macul', 530000, 'CLP', '2026-12-08', 'PUBLICADA') RETURNING id`,
    )
      .bind(slug)
      .first<{ id: number }>())!.id;

  const requisitos = (extra: Record<string, unknown> = {}, respuestas: Record<string, unknown> = {}) =>
    formulario({
      variante: 'visita',
      motivo: 'Requisitos para visita',
      propiedad: 'depto-macul',
      telefono: '+56 9 8765 4321',
      mensaje: '',
      requisitos: { rut: '16367941-8', renta: '$1.500.000', modalidad: 'complementa', renta2: '900000', ...respuestas },
      ...extra,
    });

  const interesados = async () =>
    (await env.DB.prepare('SELECT id, nombre, telefono, origen FROM crm_interesados ORDER BY id').all<Record<string, string | number>>()).results;
  const notas = async (id: number) =>
    (await env.DB.prepare(`SELECT detalle FROM crm_actividades WHERE interesado_id = ? AND tipo = 'nota'`).bind(id).all<{ detalle: string }>()).results.map(
      (n) => n.detalle,
    );

  it('guarda las respuestas armadas por el servidor y abre la tarjeta en el CRM', async () => {
    await publicar('depto-macul');
    const res = await enviar(requisitos({ mensaje: 'texto que no debería quedar' }));
    expect(res.status).toBe(200);

    const [fila] = await filas();
    expect(fila).toMatchObject({ variante: 'visita', motivo: 'Requisitos para visita', telefono: '+56 9 8765 4321', propiedad: 'depto-macul' });
    expect(fila.mensaje).toContain('RUT: 16.367.941-8');
    expect(fila.mensaje).toContain('Renta total: $2.400.000');
    expect(fila.mensaje).not.toContain('no debería');

    const [tarjeta] = await interesados();
    expect(tarjeta).toMatchObject({ nombre: 'Camila Rojas', origen: 'formulario' });
    expect((await notas(tarjeta.id as number))[0]).toContain('Completó el formulario de requisitos');
    expect(asuntoLead(mundo.avisos[0].lead as never, mundo.avisos[0].ficha as never)).toBe(
      'Requisitos para visita · Camila Rojas · Departamento en Macul',
    );
  });

  it('si ya tiene tarjeta en esa propiedad, suma sus respuestas a esa y no abre otra', async () => {
    const id = await publicar('depto-macul');
    const previa = (await env.DB.prepare(
      `INSERT INTO crm_interesados (propiedad_id, nombre, telefono) VALUES (?, 'Camila (Marketplace)', '987654321') RETURNING id`,
    )
      .bind(id)
      .first<{ id: number }>())!.id;

    expect((await enviar(requisitos())).status).toBe(200);

    expect(await interesados()).toHaveLength(1);
    expect((await notas(previa))[0]).toContain('RUT: 16.367.941-8');
  });

  it('con un RUT que no calza o sin la renta de quien complementa no guarda nada', async () => {
    await publicar('depto-macul');
    expect((await enviar(requisitos({}, { rut: '16367941-7' }))).status).toBe(422);
    expect((await enviar(requisitos({}, { renta2: '' }))).status).toBe(422);
    expect(await filas()).toHaveLength(0);
    expect(await interesados()).toHaveLength(0);
  });

  it('sin propiedad en el enlace queda solo en Solicitudes', async () => {
    expect((await enviar(requisitos({ propiedad: '' }, { modalidad: 'solo' }))).status).toBe(200);
    expect(await filas()).toHaveLength(1);
    expect(await interesados()).toHaveLength(0);
  });
});

describe('solicitud de visita de una venta o un aviso comercial', () => {
  const publicar = async () =>
    (await env.DB.prepare(
      `INSERT INTO propiedades (slug, titulo, tipo, operacion, condicion, comuna, precio_valor, precio_moneda, publicada, estado)
       VALUES ('proyecto-nunoa', 'Proyecto en Ñuñoa', 'departamento', 'venta', 'nuevo', 'Ñuñoa', 3410, 'UF', '2026-12-16', 'PUBLICADA') RETURNING id`,
    ).first<{ id: number }>())!.id;

  const visita = (respuestas: Record<string, unknown> = {}) =>
    formulario({
      variante: 'visita',
      motivo: 'Solicitud de visita',
      propiedad: 'proyecto-nunoa',
      telefono: '+56 9 8765 4321',
      mensaje: 'texto que no debería quedar',
      visita: { perfil: 'venta', proposito: 'vivir', financiamiento: 'credito', horario: 'tarde', ...respuestas },
    });

  it('guarda el mensaje armado por el servidor y abre la tarjeta en el CRM', async () => {
    await publicar();
    expect((await enviar(visita())).status).toBe(200);

    const [fila] = await filas();
    expect(fila).toMatchObject({ variante: 'visita', motivo: 'Solicitud de visita', propiedad: 'proyecto-nunoa' });
    expect(fila.mensaje).toBe('Para qué: Para vivir\nFinanciamiento: Con crédito hipotecario\nHorario para visitar: Días hábiles, en la tarde');

    const { results } = await env.DB.prepare(
      `SELECT a.detalle FROM crm_actividades a JOIN crm_interesados i ON i.id = a.interesado_id WHERE a.tipo = 'nota'`,
    ).all<{ detalle: string }>();
    expect(results[0].detalle).toContain('Pidió una visita desde el sitio.');
    expect(asuntoLead(mundo.avisos[0].lead as never, mundo.avisos[0].ficha as never)).toBe(
      'Solicitud de visita · Camila Rojas · Proyecto en Ñuñoa',
    );
  });

  it('con una opción que no está en la lista no guarda nada', async () => {
    await publicar();
    expect((await enviar(visita({ horario: 'domingo' }))).status).toBe(422);
    expect(await filas()).toHaveLength(0);
  });
});

describe('contador del panel', () => {
  it('cuenta las nuevas y las de respuesta fallida, no las respondidas ni las en envío', async () => {
    await env.DB.prepare(
      "INSERT INTO solicitudes (nombre, email, estado) VALUES ('A', 'a@example.com', 'pendiente'), ('B', 'b@example.com', 'pendiente'), ('C', 'c@example.com', 'error'), ('D', 'd@example.com', 'respondida'), ('E', 'e@example.com', 'enviando')",
    ).run();
    expect(await solicitudesSinResponder()).toBe(3);
  });
});

describe('retención de la conexión', () => {
  it('cada solicitud nueva borra la ip de las de hace más de un día, y conserva su contenido', async () => {
    await env.DB.prepare(
      "INSERT INTO solicitudes (nombre, email, ip, creada_en) VALUES ('Antigua', 'a@example.com', '203.0.113.90', datetime('now', '-2 days')), ('Reciente', 'r@example.com', '203.0.113.91', datetime('now', '-1 hour'))",
    ).run();

    await enviar(formulario(), '203.0.113.92');

    const ips = Object.fromEntries((await filas()).map((f) => [f.nombre, f.ip]));
    expect(ips['Antigua']).toBeNull();
    expect(ips['Reciente']).toBe('203.0.113.91');
    expect(ips['Camila Rojas']).toBe('203.0.113.92');
    expect(await filas()).toHaveLength(3);
  });
});
