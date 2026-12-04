import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { comoJson, pedir, sesionDePrueba } from './sesion';

vi.mock('@/lib/db', () => ({
  obtenerDB: async () => env.DB,
  obtenerFotos: async () => env.FOTOS,
}));

const { inicioEnUtc } = await import('@/features/agenda/modelo');
const { listarEventos, proximoEvento } = await import('@/features/agenda/servidor');
const { POST } = await import('../src/app/api/panel/agenda/route');
const { PATCH } = await import('../src/app/api/panel/agenda/[id]/route');
const { GET } = await import('../src/app/api/panel/agenda/[id]/calendario/route');

const path = '/api/panel/agenda';
const ruta = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });
const desayuno = {
  titulo: 'Desayuno en Edificio Don Claudio',
  fecha: '2026-12-09',
  hora: '10:00',
  lugar: 'Goycolea 777, La Cisterna',
  detalle: 'Desayuno con Valdivieso Brokers. Inscripción por chat de soporte.',
};

describe('agenda interna', () => {
  it('crea, ordena y permite que otro editor actualice el evento', async () => {
    const creador = await sesionDePrueba({ rol: 'EDITOR' });
    const otroEditor = await sesionDePrueba({ rol: 'EDITOR' });
    const res = await POST(pedir(path, creador.cookie, comoJson(desayuno)));
    expect(res.status).toBe(201);
    const { evento } = (await res.json()) as { evento: { id: number } };
    const cambios = { ...desayuno, hora: '11:30' };
    const editada = await PATCH(pedir(`${path}/${evento.id}`, otroEditor.cookie, { ...comoJson(cambios), method: 'PATCH' }), ruta(evento.id));
    expect(editada.status).toBe(200);
    await POST(pedir(path, creador.cookie, comoJson({ ...desayuno, titulo: 'Reunión anterior', fecha: '2026-12-08' })));
    expect(await listarEventos()).toMatchObject([{ fecha: '2026-12-08' }, { id: evento.id, ...cambios }]);
    expect(await proximoEvento('2026-12-09')).toMatchObject({ id: evento.id, ...cambios });
  });

  it.each([{ fecha: '2026-02-30' }, { hora: '24:00' }, { hora: '' }])('rechaza los datos de calendario inválidos %o', async (cambios) => {
    const equipo = await sesionDePrueba();
    const respuesta = await POST(pedir(path, equipo.cookie, comoJson({ ...desayuno, ...cambios })));
    expect(respuesta.status).toBe(422);
    expect(await listarEventos()).toHaveLength(0);
  });

  it('restringe la escritura y la descarga al equipo', async () => {
    const broker = await sesionDePrueba({ rol: 'BROKER' });
    expect((await POST(pedir(path, null, comoJson(desayuno)))).status).toBe(401);
    expect((await POST(pedir(path, broker.cookie, comoJson(desayuno)))).status).toBe(403);
    expect((await PATCH(pedir(`${path}/1`, broker.cookie, { ...comoJson(desayuno), method: 'PATCH' }), ruta(1))).status).toBe(403);
    expect((await GET(pedir(`${path}/1/calendario`, broker.cookie), ruta(1))).status).toBe(403);
  });
});

describe('calendario del evento', () => {
  it('convierte la fecha al horario de Chile, incluido el cambio estacional', () => {
    expect(inicioEnUtc(desayuno)?.toISOString()).toBe('2026-12-09T13:00:00.000Z');
    expect(inicioEnUtc({ fecha: '2026-07-09', hora: '10:00' })?.toISOString()).toBe('2026-07-09T14:00:00.000Z');
  });

  it('descarga un evento con alarma y escapa los detalles que ocupan varias líneas', async () => {
    const equipo = await sesionDePrueba();
    const detalle = `Inscripción, cupos limitados; ver detalles. ${'ó'.repeat(80)}\nATTENDEE: otra línea`;
    const alta = await POST(pedir(path, equipo.cookie, comoJson({ ...desayuno, detalle })));
    const { evento } = (await alta.json()) as { evento: { id: number } };
    const respuesta = await GET(pedir(`${path}/${evento.id}/calendario`, equipo.cookie), ruta(evento.id));
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get('Content-Type')).toContain('text/calendar');
    const calendario = await respuesta.text();
    expect(calendario).toContain('DTSTART:20261209T130000Z\r\n');
    expect(calendario).toContain('TRIGGER:-PT24H\r\n');
    expect(calendario).not.toContain('\r\nATTENDEE:');
    expect(calendario.replace(/\r\n /g, '')).toContain('DESCRIPTION:Inscripción\\, cupos limitados\\;');
    expect(calendario.split('\r\n').every((linea) => new TextEncoder().encode(linea).length <= 75)).toBe(true);
  });
});
