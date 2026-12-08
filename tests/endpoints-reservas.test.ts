import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { comoJson, pedir, sesionDePrueba } from './sesion';

// La reserva de visitas de punta a punta contra la D1 de miniflare: el primer
// paso guarda los datos y entrega la llave, el segundo cuelga la visita de la
// agenda, y el panel la confirma, la reagenda o la cancela.
//
// Los correos salen a internet por Resend, así que acá se reemplazan por su
// resultado: lo que se prueba es a quién se le escribe y cuándo.
const mundo = vi.hoisted(() => ({
  avisos: [] as Array<{ fecha: string; hora: string; propiedad: string; email: string; rut: string }>,
  alVisitante: [] as Array<{ email: string; confirmada: boolean; calendario?: string }>,
}));

vi.mock('@/lib/db', () => ({
  obtenerDB: async () => env.DB,
  obtenerFotos: async () => env.FOTOS,
}));

vi.mock('@/lib/leads', async (original) => ({
  ...(await original<typeof import('@/lib/leads')>()),
  enviarLead: async () => ({ estado: 'enviado', id: 'aviso' }),
  enviarConfirmacion: async () => ({ estado: 'enviado', id: 'confirmacion' }),
}));

vi.mock('@/lib/reservas-email', async (original) => ({
  ...(await original<typeof import('@/lib/reservas-email')>()),
  avisarVisita: async (visita: { fecha: string; hora: string; propiedad: string; email: string; rut: string }) => {
    mundo.avisos.push(visita);
    return { estado: 'enviado', id: 'aviso-visita' };
  },
  escribirAlVisitante: async (visita: { email: string; calendario?: string }, confirmada: boolean) => {
    mundo.alVisitante.push({ email: visita.email, confirmada, calendario: visita.calendario });
    return { estado: 'enviado', id: 'visita' };
  },
}));

const { POST: contacto } = await import('../src/app/api/contacto/route');
const { POST: reservar } = await import('../src/app/api/reservas/route');
const { GET: disponibilidad } = await import('../src/app/api/reservas/disponibilidad/route');
const { GET: calendario } = await import('../src/app/api/reservas/calendario/route');
const { POST: accionVisita } = await import('../src/app/api/panel/agenda/[id]/visita/route');
const { listarEventos } = await import('@/features/agenda/servidor');
const { sumarDias } = await import('@/features/agenda/reservas');
const { ahoraEnChile } = await import('@/features/agenda/modelo');

const ruta = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });
const SLUG = 'casa-quilpue';

async function nuevaPropiedad(slug = SLUG, estado = 'PUBLICADA') {
  const fila = await env.DB.prepare(
    `INSERT INTO propiedades (slug, titulo, tipo, operacion, comuna, precio_valor, precio_moneda, estado, publicada)
     VALUES (?, 'Casa con vista', 'casa', 'venta', 'Quilpué', 5000, 'UF', ?, '2026-11-17') RETURNING id`,
  )
    .bind(slug, estado)
    .first<{ id: number }>();
  return fila!.id;
}

const datos = (extra: Record<string, unknown> = {}) => ({
  nombre: 'Camila Rojas',
  rut: '16.367.941-8',
  email: 'camila@example.com',
  telefono: '+56 9 1234 5678',
  acepto: 'si',
  variante: 'visita',
  motivo: 'Agendar una reunión',
  propiedad: SLUG,
  ...extra,
});

/** El primer paso: guarda los datos y devuelve la llave del segundo. */
async function primerPaso(extra: Record<string, unknown> = {}) {
  const res = await contacto(pedir('/api/contacto', null, comoJson(datos(extra))));
  const cuerpo = (await res.json()) as { ok: boolean; clave?: string };
  return { res, ...cuerpo };
}

/** Un día hábil con horas libres, para no depender de la fecha en que corra la prueba. */
async function primerDiaLibre(propiedadId: number) {
  const res = await disponibilidad(pedir(`/api/reservas/disponibilidad?propiedad=${SLUG}`, null));
  const cuerpo = (await res.json()) as { dias: Array<{ fecha: string; bloques: string[] }> };
  void propiedadId;
  return cuerpo.dias[0];
}

describe('el primer paso guarda los datos', () => {
  it('guarda el RUT, deja el interesado en el CRM y entrega la llave una sola vez', async () => {
    await nuevaPropiedad();
    const { res, ok, clave } = await primerPaso();
    expect(res.status).toBe(200);
    expect(ok).toBe(true);
    expect(clave).toMatch(/^[0-9a-f]{32,}$/);

    const fila = await env.DB.prepare(`SELECT nombre, rut, reserva_clave FROM solicitudes`).first<{
      nombre: string;
      rut: string;
      reserva_clave: string;
    }>();
    expect(fila).toMatchObject({ nombre: 'Camila Rojas', rut: '16.367.941-8', reserva_clave: clave });
    expect(await env.DB.prepare(`SELECT COUNT(*) AS n FROM crm_interesados`).first<{ n: number }>()).toMatchObject({ n: 1 });
  });

  it('descarta un RUT mal escrito sin perder el contacto', async () => {
    await nuevaPropiedad();
    const { ok } = await primerPaso({ rut: '12.345.678-9' });
    expect(ok).toBe(true);
    expect(await env.DB.prepare(`SELECT rut FROM solicitudes`).first<{ rut: string }>()).toMatchObject({ rut: '' });
  });

  it('no entrega llave cuando el formulario no viene de una ficha', async () => {
    const { ok, clave } = await primerPaso({ propiedad: '' });
    expect(ok).toBe(true);
    expect(clave).toBeUndefined();
  });
});

describe('la disponibilidad', () => {
  it('solo la publica una ficha viva y nunca se guarda en caché', async () => {
    await nuevaPropiedad();
    const res = await disponibilidad(pedir(`/api/reservas/disponibilidad?propiedad=${SLUG}`, null));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const cuerpo = (await res.json()) as { dias: Array<{ fecha: string; bloques: string[] }>; antelacionHoras: number };
    expect(cuerpo.dias.length).toBeGreaterThan(0);
    expect(cuerpo.antelacionHoras).toBe(24);
    expect(cuerpo.dias[0].fecha > ahoraEnChile().fecha).toBe(true);
  });

  it('responde 404 por un borrador, una dada de baja o una que no existe', async () => {
    await nuevaPropiedad('casa-borrador', 'BORRADOR');
    const id = await nuevaPropiedad('casa-de-baja');
    await env.DB.prepare(`UPDATE propiedades SET baja_en = datetime('now') WHERE id = ?`).bind(id).run();
    for (const slug of ['casa-borrador', 'casa-de-baja', 'no-existe']) {
      expect((await disponibilidad(pedir(`/api/reservas/disponibilidad?propiedad=${slug}`, null))).status).toBe(404);
    }
    expect((await disponibilidad(pedir('/api/reservas/disponibilidad', null))).status).toBe(400);
  });
});

describe('el segundo paso reserva la hora', () => {
  it('deja la visita pendiente, mueve el CRM y escribe a los dos lados', async () => {
    const propiedadId = await nuevaPropiedad();
    const { clave } = await primerPaso();
    const dia = await primerDiaLibre(propiedadId);

    const res = await reservar(pedir('/api/reservas', null, comoJson({ clave, fecha: dia.fecha, hora: dia.bloques[0] })));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ ok: true, estado: 'pendiente' });

    const visitas = await listarEventos();
    expect(visitas).toMatchObject([
      {
        tipo: 'visita',
        estado: 'pendiente',
        fecha: dia.fecha,
        hora: dia.bloques[0],
        duracion: 30,
        propiedadId,
        visitante: 'Camila Rojas',
        rut: '16.367.941-8',
        email: 'camila@example.com',
      },
    ]);

    // El interesado queda en «Visita agendada», con su registro.
    expect(await env.DB.prepare(`SELECT etapa FROM crm_interesados`).first()).toMatchObject({ etapa: 'agendada' });
    expect(await env.DB.prepare(`SELECT COUNT(*) AS n FROM crm_actividades WHERE tipo = 'etapa'`).first<{ n: number }>()).toMatchObject({ n: 1 });

    // Un correo al equipo y el acuse a la persona, que todavía no es confirmación.
    expect(mundo.avisos.at(-1)).toMatchObject({ fecha: dia.fecha, hora: dia.bloques[0], propiedad: 'Casa con vista', rut: '16.367.941-8' });
    expect(mundo.alVisitante.at(-1)).toMatchObject({ email: 'camila@example.com', confirmada: false });
  });

  it('quema la llave: con la misma no se reserva dos veces', async () => {
    const propiedadId = await nuevaPropiedad();
    const { clave } = await primerPaso();
    const dia = await primerDiaLibre(propiedadId);
    await reservar(pedir('/api/reservas', null, comoJson({ clave, fecha: dia.fecha, hora: dia.bloques[0] })));

    const otra = await reservar(pedir('/api/reservas', null, comoJson({ clave, fecha: dia.fecha, hora: dia.bloques[2] })));
    expect(otra.status).toBe(404);
    expect(await listarEventos()).toHaveLength(1);
  });

  it('con una llave inventada no reserva nada', async () => {
    await nuevaPropiedad();
    const res = await reservar(pedir('/api/reservas', null, comoJson({ clave: 'a'.repeat(64), fecha: '2027-01-11', hora: '10:00' })));
    expect(res.status).toBe(404);
    expect(await listarEventos()).toHaveLength(0);
  });

  it('rechaza la hora tomada y ofrece las más cercanas', async () => {
    const propiedadId = await nuevaPropiedad();
    const primera = await primerPaso();
    const dia = await primerDiaLibre(propiedadId);
    const [tomada, siguiente] = dia.bloques;
    await reservar(pedir('/api/reservas', null, comoJson({ clave: primera.clave, fecha: dia.fecha, hora: tomada })));

    const segunda = await primerPaso({ email: 'otro@example.com' });
    const choque = await reservar(pedir('/api/reservas', null, comoJson({ clave: segunda.clave, fecha: dia.fecha, hora: tomada })));
    expect(choque.status).toBe(409);
    const cuerpo = (await choque.json()) as { motivo: string; error: string; sugerencias: Array<{ fecha: string; hora: string }> };
    expect(cuerpo.motivo).toBe('ocupado');
    expect(cuerpo.error).toContain(tomada);
    // La media hora siguiente es la primera que se ofrece.
    expect(cuerpo.sugerencias[0]).toEqual({ fecha: dia.fecha, hora: siguiente });

    // Y entra sin problema.
    const buena = await reservar(pedir('/api/reservas', null, comoJson({ clave: segunda.clave, fecha: dia.fecha, hora: siguiente })));
    expect(buena.status).toBe(201);
    expect(await listarEventos()).toHaveLength(2);
  });

  it('no deja reservar fuera de la grilla ni sin un día de anticipación', async () => {
    const propiedadId = await nuevaPropiedad();
    const dia = await primerDiaLibre(propiedadId);
    for (const cuerpo of [
      { fecha: ahoraEnChile().fecha, hora: '18:00' },
      { fecha: dia.fecha, hora: '10:15' },
      { fecha: dia.fecha, hora: '09:00' },
      { fecha: sumarDias(dia.fecha, 365), hora: '10:00' },
    ]) {
      const { clave } = await primerPaso();
      const res = await reservar(pedir('/api/reservas', null, comoJson({ clave, ...cuerpo })));
      expect(res.status).toBe(422);
    }
    expect(await listarEventos()).toHaveLength(0);
  });
});

describe('el panel maneja la visita', () => {
  async function visitaReservada() {
    const propiedadId = await nuevaPropiedad();
    const { clave } = await primerPaso();
    const dia = await primerDiaLibre(propiedadId);
    await reservar(pedir('/api/reservas', null, comoJson({ clave, fecha: dia.fecha, hora: dia.bloques[0] })));
    const [visita] = await listarEventos();
    return { visita, dia, propiedadId };
  }

  it('confirma, escribe al visitante con su calendario y mueve el CRM', async () => {
    const { visita } = await visitaReservada();
    const equipo = await sesionDePrueba({ rol: 'EDITOR' });
    const res = await accionVisita(
      pedir(`/api/panel/agenda/${visita.id}/visita`, equipo.cookie, comoJson({ estado: 'confirmada' })),
      ruta(visita.id),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, visita: { estado: 'confirmada' } });
    expect(await env.DB.prepare(`SELECT etapa FROM crm_interesados`).first()).toMatchObject({ etapa: 'confirmada' });

    const ultimo = mundo.alVisitante.at(-1)!;
    expect(ultimo.confirmada).toBe(true);
    expect(ultimo.calendario).toContain('/api/reservas/calendario?clave=');

    // Ese enlace entrega el .ics y no exige sesión.
    const clave = new URL(ultimo.calendario!).searchParams.get('clave')!;
    const ics = await calendario(pedir(`/api/reservas/calendario?clave=${clave}`, null));
    expect(ics.status).toBe(200);
    expect(ics.headers.get('Content-Type')).toContain('text/calendar');
    expect(await ics.text()).toContain('BEGIN:VEVENT');
  });

  it('marca realizada y deja la visita en el historial del interesado', async () => {
    const { visita } = await visitaReservada();
    const equipo = await sesionDePrueba({ rol: 'EDITOR' });
    await accionVisita(pedir(`/api/panel/agenda/${visita.id}/visita`, equipo.cookie, comoJson({ estado: 'realizada' })), ruta(visita.id));
    expect(await env.DB.prepare(`SELECT etapa FROM crm_interesados`).first()).toMatchObject({ etapa: 'visito' });
    expect(await env.DB.prepare(`SELECT COUNT(*) AS n FROM crm_actividades WHERE tipo = 'visita'`).first<{ n: number }>()).toMatchObject({ n: 1 });
  });

  it('al cancelar libera la hora y el calendario público deja de entregarla', async () => {
    const { visita, dia, propiedadId } = await visitaReservada();
    const equipo = await sesionDePrueba({ rol: 'EDITOR' });
    await accionVisita(pedir(`/api/panel/agenda/${visita.id}/visita`, equipo.cookie, comoJson({ estado: 'cancelada' })), ruta(visita.id));

    const libre = await primerDiaLibre(propiedadId);
    expect(libre.fecha).toBe(dia.fecha);
    expect(libre.bloques).toContain(dia.bloques[0]);

    await env.DB.prepare(`UPDATE agenda_eventos SET clave = 'clave-cancelada' WHERE id = ?`).bind(visita.id).run();
    expect((await calendario(pedir('/api/reservas/calendario?clave=clave-cancelada', null))).status).toBe(404);
  });

  it('reagenda con la misma medida de choque', async () => {
    const { visita, dia } = await visitaReservada();
    const equipo = await sesionDePrueba({ rol: 'EDITOR' });
    const url = `/api/panel/agenda/${visita.id}/visita`;

    const tarde = dia.bloques.at(-1)!;
    const movida = await accionVisita(pedir(url, equipo.cookie, comoJson({ fecha: dia.fecha, hora: tarde })), ruta(visita.id));
    expect(movida.status).toBe(200);
    expect((await listarEventos())[0]).toMatchObject({ hora: tarde });

    // Otra visita a la misma propiedad no puede caer encima.
    const segunda = await primerPaso({ email: 'otro@example.com' });
    await reservar(pedir('/api/reservas', null, comoJson({ clave: segunda.clave, fecha: dia.fecha, hora: dia.bloques[0] })));
    const choque = await accionVisita(pedir(url, equipo.cookie, comoJson({ fecha: dia.fecha, hora: dia.bloques[0] })), ruta(visita.id));
    expect(choque.status).toBe(409);
    expect((await listarEventos()).find((e) => e.id === visita.id)).toMatchObject({ hora: tarde });
  });

  it('solo el equipo mueve una visita, y nunca un evento del equipo por esta puerta', async () => {
    const { visita } = await visitaReservada();
    const broker = await sesionDePrueba({ rol: 'BROKER' });
    const equipo = await sesionDePrueba({ rol: 'EDITOR' });
    const url = `/api/panel/agenda/${visita.id}/visita`;
    expect((await accionVisita(pedir(url, null, comoJson({ estado: 'confirmada' })), ruta(visita.id))).status).toBe(401);
    expect((await accionVisita(pedir(url, broker.cookie, comoJson({ estado: 'confirmada' })), ruta(visita.id))).status).toBe(403);
    expect((await accionVisita(pedir(url, equipo.cookie, comoJson({ estado: 'inventado' })), ruta(visita.id))).status).toBe(422);

    const evento = await env.DB.prepare(
      `INSERT INTO agenda_eventos (titulo, fecha, hora) VALUES ('Reunión interna', '2027-01-11', '09:00') RETURNING id`,
    ).first<{ id: number }>();
    const ajeno = await accionVisita(
      pedir(`/api/panel/agenda/${evento!.id}/visita`, equipo.cookie, comoJson({ estado: 'confirmada' })),
      ruta(evento!.id),
    );
    expect(ajeno.status).toBe(404);
  });
});
