import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { comoJson, pedir, sesionDePrueba } from './sesion';

vi.mock('@/lib/db', () => ({
  obtenerDB: async () => env.DB,
  obtenerFotos: async () => env.FOTOS,
}));

const agenda = await import('@/lib/agenda-leads');
const { numeroWhatsApp } = await import('@/lib/agenda-leads-estados');
const { POST: crearRuta } = await import('../src/app/api/panel/leads/route');
const { PATCH: cambiarRuta, DELETE: borrarRuta } = await import('../src/app/api/panel/leads/[id]/route');

const ruta = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });
const conMetodo = (metodo: string, body: unknown): RequestInit => ({ ...comoJson(body), method: metodo });

let propiedadId = 0;
beforeEach(async () => {
  const fila = await env.DB.prepare(
    `INSERT INTO propiedades (slug, titulo, tipo, operacion, comuna, precio_valor, precio_moneda, publicada)
     VALUES ('arriendo-home-studio-nunoa', 'Home studio en Ñuñoa', 'departamento', 'arriendo', 'Ñuñoa', 360000, 'CLP', '2026-12-01') RETURNING id`,
  ).first<{ id: number }>();
  propiedadId = fila!.id;
});

const datos = (extra: Record<string, unknown> = {}) => {
  const v = agenda.validarLead({ nombre: 'Margarita', ...extra });
  if (!v.ok) throw new Error(v.error);
  return v.datos;
};

describe('validación', () => {
  it('pide nombre y revisa correo, fecha, canal, estado e ids', () => {
    expect(agenda.validarLead({ nombre: 'x' }).ok).toBe(false);
    expect(agenda.validarLead({ nombre: 'Ana', email: 'no-es-correo' }).ok).toBe(false);
    expect(agenda.validarLead({ nombre: 'Ana', proximo: '2026-13-40' }).ok).toBe(false);
    expect(agenda.validarLead({ nombre: 'Ana', canal: 'paloma' }).ok).toBe(false);
    expect(agenda.validarLead({ nombre: 'Ana', estado: 'perdido' }).ok).toBe(false);
    expect(agenda.validarLead({ nombre: 'Ana', propiedadId: 'abc' }).ok).toBe(false);
  });

  it('lo vacío queda en sus valores por defecto', () => {
    expect(agenda.validarLead({ nombre: ' Ana ', email: '', proximo: '', propiedadId: '', responsableId: '' })).toMatchObject({
      ok: true,
      datos: { nombre: 'Ana', canal: 'marketplace', estado: 'pendiente', proximo: null, propiedadId: null, responsableId: null },
    });
  });

  it('rechaza lo que contestó si es demasiado largo, en vez de cortarlo', () => {
    expect(agenda.validarLead({ nombre: 'Ana', respuestas: 'x'.repeat(agenda.MAX_RESPUESTAS + 1) }).ok).toBe(false);
  });
});

describe('número para WhatsApp', () => {
  it('lleva siempre el 56 de Chile y solo dígitos', () => {
    expect(numeroWhatsApp('926169926')).toBe('56926169926');
    expect(numeroWhatsApp('+56 9 5730 6550')).toBe('56957306550');
    expect(numeroWhatsApp('9 4001 2319')).toBe('56940012319');
    expect(numeroWhatsApp('sin número')).toBeNull();
  });
});

describe('agenda', () => {
  it('lista primero los abiertos por fecha, los sin fecha después, y al final agendados y descartados', async () => {
    const yo = await sesionDePrueba();
    await agenda.crearLead(datos({ nombre: 'Descartada', estado: 'descartado', proximo: '2026-12-01' }), yo.usuarioId);
    await agenda.crearLead(datos({ nombre: 'Sin fecha' }), yo.usuarioId);
    await agenda.crearLead(datos({ nombre: 'Agendada', estado: 'agendado', proximo: '2026-12-02' }), yo.usuarioId);
    await agenda.crearLead(datos({ nombre: 'Mañana', proximo: '2026-12-14' }), yo.usuarioId);
    await agenda.crearLead(datos({ nombre: 'Hoy', estado: 'contactado', proximo: '2026-12-13' }), yo.usuarioId);

    const lista = await agenda.listarLeads();
    expect(lista.map((l) => l.nombre)).toEqual(['Hoy', 'Mañana', 'Sin fecha', 'Agendada', 'Descartada']);
  });

  it('trae el título y el slug de la propiedad y el nombre del responsable', async () => {
    const yo = await sesionDePrueba();
    await agenda.crearLead(datos({ propiedadId, responsableId: yo.usuarioId, telefono: '926169926' }), yo.usuarioId);

    const [lead] = await agenda.listarLeads();
    expect(lead).toMatchObject({
      propiedadTitulo: 'Home studio en Ñuñoa',
      propiedadSlug: 'arriendo-home-studio-nunoa',
      responsableNombre: expect.stringMatching(/^Persona/),
      telefono: '926169926',
    });
  });

  it('no acepta una propiedad que no existe ni un responsable desactivado o broker', async () => {
    const yo = await sesionDePrueba();
    const baja = await sesionDePrueba({ activo: false });
    const broker = await sesionDePrueba({ rol: 'BROKER', codigoBroker: 'ABCD2345' });
    await expect(agenda.crearLead(datos({ propiedadId: 999999 }), yo.usuarioId)).rejects.toMatchObject({ status: 422 });
    await expect(agenda.crearLead(datos({ responsableId: baja.usuarioId }), yo.usuarioId)).rejects.toMatchObject({ status: 422 });
    await expect(agenda.crearLead(datos({ responsableId: broker.usuarioId }), yo.usuarioId)).rejects.toMatchObject({ status: 422 });

    const ids = (await agenda.responsablesAgenda()).map((u) => u.id);
    expect(ids).toContain(yo.usuarioId);
    expect(ids).not.toContain(broker.usuarioId);
    expect(ids).not.toContain(baja.usuarioId);
  });

  it('si se borra la propiedad, el lead queda sin ella', async () => {
    const yo = await sesionDePrueba();
    await agenda.crearLead(datos({ propiedadId }), yo.usuarioId);
    await env.DB.prepare(`DELETE FROM propiedades WHERE id = ?`).bind(propiedadId).run();

    const [lead] = await agenda.listarLeads();
    expect(lead).toMatchObject({ nombre: 'Margarita', propiedadId: null, propiedadTitulo: null });
  });
});

describe('endpoints', () => {
  it('el equipo agrega, cambia de estado, edita y borra; en la bitácora queda solo el id', async () => {
    const yo = await sesionDePrueba({ rol: 'EDITOR' });

    const creado = await crearRuta(pedir('/api/panel/leads', yo.cookie, comoJson({ nombre: 'Margarita', telefono: '926169926', propiedadId })));
    expect(creado.status).toBe(201);
    const { id } = (await creado.json()) as { id: number };

    const estado = await cambiarRuta(pedir(`/api/panel/leads/${id}`, yo.cookie, conMetodo('PATCH', { estado: 'contactado' })), ruta(id));
    expect(estado.status).toBe(200);
    expect((await agenda.listarLeads())[0]).toMatchObject({ estado: 'contactado', telefono: '926169926' });

    const editado = await cambiarRuta(
      pedir(`/api/panel/leads/${id}`, yo.cookie, conMetodo('PATCH', { nombre: 'Margarita P.', telefono: '926169926', estado: 'agendado', proximo: '2026-12-16' })),
      ruta(id),
    );
    expect(editado.status).toBe(200);
    expect((await agenda.listarLeads())[0]).toMatchObject({ nombre: 'Margarita P.', estado: 'agendado', proximo: '2026-12-16', propiedadId: null });

    const borrado = await borrarRuta(pedir(`/api/panel/leads/${id}`, yo.cookie, { method: 'DELETE' }), ruta(id));
    expect(borrado.status).toBe(200);
    expect(await agenda.listarLeads()).toEqual([]);

    const { results } = await env.DB.prepare(`SELECT accion, detalle FROM log_eventos WHERE accion LIKE 'LEAD_%' ORDER BY id`).all<{
      accion: string;
      detalle: string;
    }>();
    expect(results.map((r) => r.accion)).toEqual(['LEAD_CREADO', 'LEAD_BORRADO']);
    expect(results.map((r) => r.detalle).join(' ')).not.toContain('Margarita');
  });

  it('un estado inválido o un lead que no existe no pasan', async () => {
    const yo = await sesionDePrueba();
    const id = await agenda.crearLead(datos(), yo.usuarioId);

    const malo = await cambiarRuta(pedir(`/api/panel/leads/${id}`, yo.cookie, conMetodo('PATCH', { estado: 'perdido' })), ruta(id));
    expect(malo.status).toBe(422);
    const noExiste = await cambiarRuta(pedir('/api/panel/leads/999999', yo.cookie, conMetodo('PATCH', { estado: 'contactado' })), ruta(999999));
    expect(noExiste.status).toBe(404);
    const borrarNoExiste = await borrarRuta(pedir('/api/panel/leads/999999', yo.cookie, { method: 'DELETE' }), ruta(999999));
    expect(borrarNoExiste.status).toBe(404);
  });

  it('el broker no entra y sin sesión tampoco', async () => {
    const yo = await sesionDePrueba();
    const broker = await sesionDePrueba({ rol: 'BROKER', codigoBroker: 'ABCD2345' });
    const id = await agenda.crearLead(datos(), yo.usuarioId);

    expect((await crearRuta(pedir('/api/panel/leads', broker.cookie, comoJson({ nombre: 'Ana' })))).status).toBe(403);
    expect((await cambiarRuta(pedir(`/api/panel/leads/${id}`, broker.cookie, conMetodo('PATCH', { estado: 'contactado' })), ruta(id))).status).toBe(403);
    expect((await borrarRuta(pedir(`/api/panel/leads/${id}`, broker.cookie, { method: 'DELETE' }), ruta(id))).status).toBe(403);
    expect((await crearRuta(pedir('/api/panel/leads', null, comoJson({ nombre: 'Ana' })))).status).toBe(401);
    expect(await agenda.listarLeads()).toHaveLength(1);
  });
});
