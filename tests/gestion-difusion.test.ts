import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { comoJson, pedir, sesionDePrueba } from './sesion';
import type { EventoDifusion, VistaDifusion } from '@/lib/gestion/difusion-modelo';

let habilitada = 'true';
vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: async () => ({
    env: { DB: env.DB, GESTION_DIFUSION_HABILITADA: habilitada },
  }),
}));

const { GET: consultar, POST: registrar } = await import('@/app/api/panel/difusion/[id]/route');
const { buscarInventarioDifusion } = await import('@/lib/gestion/difusion-datos');

let id: number;
let admin: string;
const ruta = () => ({ params: Promise.resolve({ id: String(id) }) });
const url = () => `/api/panel/difusion/${id}`;

beforeEach(async () => {
  habilitada = 'true';
  admin = (await sesionDePrueba()).cookie;
  const fila = await env.DB.prepare(`INSERT INTO propiedades
      (slug, titulo, comuna, tipo, operacion, estado, precio_valor, precio_moneda, publicada, resumen, latitud, longitud)
    VALUES ('casa-demo', 'Casa luminosa de tres habitaciones', 'Providencia', 'casa', 'venta', 'PUBLICADA',
      7890, 'UF', '2026-11-28', 'Casa luminosa ideal para una familia, con jardín y terraza.', -33.42, -70.61)
    RETURNING id`).first<{ id: number }>();
  id = fila!.id;
  await env.DB.prepare(`INSERT INTO propiedad_fotos(propiedad_id, clave, alt, orden)
    VALUES (?, ?, 'Terraza', 1), (?, ?, 'Jardín', 0)`).bind(id, `propiedades/${id}/1790000000000-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg`, id, `propiedades/${id}/1790000000001-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg`).run();
});

async function leer() {
  const respuesta = await consultar(pedir(url(), admin), ruta());
  expect(respuesta.status).toBe(200);
  return await respuesta.json() as { ficha: VistaDifusion; ultimos: EventoDifusion[]; historial: EventoDifusion[] };
}

function enviar(cambio: unknown, cookie = admin, origin = 'http://localhost') {
  const pedido = pedir(url(), cookie, { ...comoJson(cambio), headers: { 'Content-Type': 'application/json', Origin: origin } });
  return registrar(pedido, ruta());
}

function simular(huella: string, extra: Record<string, unknown> = {}) {
  return {
    solicitud: crypto.randomUUID(), huella, modo: 'SIMULADO', accion: 'publicar',
    canales: ['publica-propiedades', 'chilepropiedades'],
    previos: { 'publica-propiedades': null, chilepropiedades: null },
    ...extra,
  };
}

describe('Difusión desde el acceso corporativo', () => {
  it('protege el módulo por sesión, flag, rol y origen', async () => {
    expect((await consultar(pedir(url(), null), ruta())).status).toBe(401);
    const editor = (await sesionDePrueba({ rol: 'EDITOR' })).cookie;
    const temporal = (await sesionDePrueba({ claveTemporal: true })).cookie;
    expect((await consultar(pedir(url(), temporal), ruta())).status).toBe(403);
    expect((await consultar(pedir(url(), editor), ruta())).status).toBe(200);
    expect((await enviar({}, editor)).status).toBe(403);
    expect((await enviar({}, admin, 'https://sitio-ajeno.test')).status).toBe(403);
    habilitada = 'false';
    expect((await consultar(pedir(url(), admin), ruta())).status).toBe(404);
    expect((await enviar({})).status).toBe(404);
  });

  it('proyecta la ficha maestra sin coordenadas, en el orden real de las fotos', async () => {
    const { ficha } = await leer();
    expect(ficha).toMatchObject({ id, estado: 'PUBLICADA', precio: { valor: 7890, moneda: 'UF' }, revision: null });
    expect(ficha.fotos.map((foto) => foto.alt)).toEqual(['Jardín', 'Terraza']);
    expect(ficha).not.toHaveProperty('latitud');
    expect(ficha).not.toHaveProperty('longitud');
  });

  it('encuentra títulos y comunas chilenas sin distinguir mayúsculas', async () => {
    await env.DB.prepare('UPDATE propiedades SET titulo = ?, comuna = ? WHERE id = ?')
      .bind('Ático con balcón', 'Ñuñoa', id).run();
    for (const consulta of ['ático', 'Ático', 'ñuñoa', 'ÑUÑOa', 'BALCÓN']) {
      const { propiedades } = await buscarInventarioDifusion(consulta, 1);
      expect(propiedades.map((propiedad) => propiedad.id)).toEqual([id]);
    }
  });

  it('registra la simulación multicanal de forma idempotente, incluso con reenvíos concurrentes', async () => {
    const { ficha } = await leer();
    const cambio = simular(ficha.huella);
    const peticiones = await Promise.all([enviar(cambio), enviar(cambio)]);
    expect(peticiones.map(({ status }) => status).sort()).toEqual([200, 201]);
    expect((await leer()).historial).toHaveLength(2);
    expect((await enviar({ ...cambio, canales: ['chilepropiedades'] })).status).toBe(409);
    expect((await leer()).ultimos).toEqual(expect.arrayContaining([
      expect.objectContaining({ canal: 'publica-propiedades', estado: 'ACTIVO', modo: 'SIMULADO', url: null, revision: 1 }),
      expect.objectContaining({ canal: 'chilepropiedades', estado: 'ACTIVO', modo: 'SIMULADO', url: null, revision: 1 }),
    ]));
  });

  it('rechaza acciones antiguas, registra nuevas revisiones y permite retirar en un segundo ciclo', async () => {
    const inicial = await leer();
    expect((await enviar(simular(inicial.ficha.huella))).status).toBe(201);
    const publicado = await leer();
    const cambiosDe = (lectura: typeof publicado, accion: string) => simular(lectura.ficha.huella, {
      accion, previos: Object.fromEntries(lectura.ultimos.map((evento) => [evento.canal, evento.id])),
    });
    await env.DB.prepare('UPDATE propiedades SET precio_valor = 8000 WHERE id = ?').bind(id).run();
    expect((await enviar(cambiosDe(publicado, 'actualizar'))).status).toBe(409);
    const modificado = await leer();
    expect(modificado.ficha.revision).toBeNull();
    expect((await enviar(cambiosDe(modificado, 'actualizar'))).status).toBe(201);
    const revisado = await leer();
    expect(revisado.ficha.revision).toBe(2);
    expect((await enviar(cambiosDe(revisado, 'retirar'))).status).toBe(201);
    expect((await enviar(cambiosDe(revisado, 'actualizar'))).status).toBe(409);
    expect((await enviar(cambiosDe(await leer(), 'publicar'))).status).toBe(201);
    expect((await enviar(cambiosDe(await leer(), 'retirar'))).status).toBe(201);
    expect((await leer()).ultimos.every((evento) => evento.estado === 'RETIRADO')).toBe(true);
  });

  it('informa validaciones de portal y no registra destinos parcialmente', async () => {
    await env.DB.prepare(`UPDATE propiedades SET operacion = 'arriendo', tipo = 'departamento' WHERE id = ?`).bind(id).run();
    const { ficha } = await leer();
    const respuesta = await enviar(simular(ficha.huella));
    expect(respuesta.status).toBe(422);
    expect(await respuesta.json()).toMatchObject({
      errores: { 'publica-propiedades': expect.arrayContaining([expect.stringContaining('gastos comunes')]) },
    });
    expect((await leer()).historial).toHaveLength(0);
  });

  it('normaliza el enlace de Marketplace, rechaza dominios ajenos y preserva auditoría tras borrar la ficha', async () => {
    const { ficha } = await leer();
    const cambio = {
      solicitud: crypto.randomUUID(), huella: ficha.huella, modo: 'MANUAL', estado: 'ACTIVO',
      previos: { 'facebook-marketplace': null },
    };
    expect((await enviar({ ...cambio, url: 'https://facebook.com.ejemplo.test/marketplace/item/123/' })).status).toBe(422);
    expect((await enviar({ ...cambio, url: 'https://m.facebook.com/marketplace/item/123/?ref=secreto' })).status).toBe(201);
    expect((await leer()).ultimos).toMatchObject([
      { modo: 'MANUAL', canal: 'facebook-marketplace', url: 'https://www.facebook.com/marketplace/item/123/' },
    ]);
    await env.DB.prepare('DELETE FROM propiedades WHERE id = ?').bind(id).run();
    expect(await env.DB.prepare('SELECT count(*) AS total FROM gestion_difusion_eventos WHERE propiedad_ref = ?').bind(id).first('total')).toBe(1);
    expect(await env.DB.prepare('SELECT propiedad_id FROM gestion_difusion_revisiones WHERE propiedad_ref = ?').bind(id).first('propiedad_id')).toBeNull();
  });

  it('preserva la revisión aplicada al pausar y toma la vigente al reactivar', async () => {
    expect((await enviar(simular((await leer()).ficha.huella))).status).toBe(201);
    await env.DB.prepare('UPDATE propiedades SET precio_valor = 8500 WHERE id = ?').bind(id).run();
    const antes = await leer();
    const estadosDe = (lectura: typeof antes) => Object.fromEntries(lectura.ultimos.map((evento) => [evento.canal, evento.id]));
    expect((await enviar(simular(antes.ficha.huella, { accion: 'pausar', previos: estadosDe(antes) }))).status).toBe(201);
    const pausado = await leer();
    expect(pausado.ficha.revision).toBe(2);
    expect(pausado.ultimos.every((evento) => evento.revision === 1 && evento.estado === 'PAUSADO')).toBe(true);
    expect((await enviar(simular(pausado.ficha.huella, { accion: 'reactivar', previos: estadosDe(pausado) }))).status).toBe(201);
    expect((await leer()).ultimos.every((evento) => evento.revision === 2 && evento.estado === 'ACTIVO')).toBe(true);
  });

  it('bloquea un enlace de Marketplace duplicado entre fichas vigentes y conserva el historial al borrar la anterior', async () => {
    const inicio = await leer();
    const enlace = 'https://www.facebook.com/marketplace/item/456/';
    const guardar = (ficha: VistaDifusion) => enviar({
      solicitud: crypto.randomUUID(), huella: ficha.huella, modo: 'MANUAL', estado: 'ACTIVO',
      url: enlace, previos: { 'facebook-marketplace': null },
    });
    expect((await guardar(inicio.ficha)).status).toBe(201);
    const segunda = await env.DB.prepare("INSERT INTO propiedades (slug, comuna, tipo, operacion, precio_valor, precio_moneda, publicada) " +
      "VALUES ('otra-ficha', 'Providencia', 'casa', 'venta', 7890, 'UF', '2026-11-28') RETURNING id").first<{ id: number }>();
    id = segunda!.id;
    const respuesta = await guardar((await leer()).ficha);
    expect(respuesta.status).toBe(409);
    expect(await respuesta.json()).toMatchObject({ error: expect.stringContaining('asociado a otra propiedad') });
    expect((await leer()).historial).toHaveLength(0);

    await env.DB.prepare('DELETE FROM propiedades WHERE id = ?').bind(inicio.ficha.id).run();
    expect((await guardar((await leer()).ficha)).status).toBe(201);
    expect(await env.DB.prepare('SELECT count(*) AS total FROM gestion_difusion_eventos WHERE url = ?').bind(enlace).first('total')).toBe(2);
  });
});
