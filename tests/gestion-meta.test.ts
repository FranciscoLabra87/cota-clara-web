import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pedir, sesionDePrueba } from './sesion';
import type { ContenidoMeta } from '@/lib/gestion/meta-modelo';

const flags = { GESTION_META_HABILITADA: 'true' };
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: async () => ({ env: flags }) }));
vi.mock('@/lib/db', () => ({ obtenerDB: async () => env.DB, obtenerFotos: async () => env.FOTOS }));

const posts = await import('@/app/api/panel/meta/posts/route');
const post = await import('@/app/api/panel/meta/posts/[id]/route');
const biblioteca = await import('@/app/api/panel/meta/biblioteca/route');
const { procesarEnsayosMetaVencidos, resolverHorarioMeta } = await import('@/lib/gestion/meta');
const { instantesMeta } = await import('@/lib/gestion/meta-modelo');

let cookie: string;
let propiedadId: number;
let fotoUno: number;
let fotoDos: number;

const idNuevo = () => crypto.randomUUID();

function envio(ruta: string, cuerpo: object, cookieActual: string | null = cookie, method = 'POST', origin = 'http://localhost') {
  return pedir(`/api/panel/meta${ruta}`, cookieActual, { method, headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
}

function borrador(id = idNuevo()) {
  return { id, titulo: 'Departamento en venta', texto: 'Coordina tu visita.', formato: 'carrusel', propiedadId,
    enlace: null, fotoIds: [fotoDos, fotoUno], plataformas: ['facebook', 'instagram'] };
}

const contexto = (id: string) => ({ params: Promise.resolve({ id }) });

async function contenidoDe(res: Response, esperado: number) {
  const json = await res.json() as { error?: string; contenido: ContenidoMeta };
  expect(res.status, json.error).toBe(esperado);
  return json.contenido;
}

async function crear(cuerpo = borrador()) {
  return contenidoDe(await posts.POST(envio('/posts', cuerpo)), 201);
}

async function ejecutar(contenido: ContenidoMeta, datos: object) {
  return post.POST(envio(`/posts/${contenido.id}`, { revision: contenido.revision, ...datos }), contexto(contenido.id));
}

beforeEach(async () => {
  flags.GESTION_META_HABILITADA = 'true';
  cookie = (await sesionDePrueba({ rol: 'EDITOR' })).cookie;
  propiedadId = (await env.DB.prepare(`INSERT INTO propiedades (slug, tipo, operacion, comuna, precio_valor, precio_moneda, publicada)
    VALUES ('meta-prueba','departamento','venta','Providencia',1000,'UF','2026-01-01') RETURNING id`).first<{ id: number }>())!.id;
  const { results } = await env.DB.prepare(`INSERT INTO propiedad_fotos (propiedad_id, clave, alt, orden)
    VALUES (?, 'foto-uno.jpg', 'Fachada', 0), (?, 'foto-dos.jpg', 'Cocina', 1) RETURNING id`).bind(propiedadId, propiedadId).all<{ id: number }>();
  [fotoUno, fotoDos] = results.map(({ id }) => id);
});

describe('Meta Manager / API y D1 local', () => {
  it('exige sesión, cambio de clave, módulo activo y origen propio', async () => {
    const url = '/api/panel/meta/posts';
    expect((await posts.GET(pedir(url, null))).status).toBe(401);
    const temporal = await sesionDePrueba({ claveTemporal: true });
    expect((await posts.POST(envio('/posts', borrador(), temporal.cookie))).status).toBe(403);
    expect((await posts.POST(envio('/posts', borrador(), cookie, 'POST', 'https://otro.example'))).status).toBe(403);
    flags.GESTION_META_HABILITADA = 'false';
    expect((await posts.GET(pedir(url, cookie))).status).toBe(404);
    expect((await env.DB.prepare('SELECT COUNT(*) AS total FROM gestion_meta_contenidos').first<{ total: number }>())?.total).toBe(0);
  });

  it('consulta el inventario, conserva el orden y evita duplicados cuando se repite la creación', async () => {
    const fotos = await biblioteca.GET(pedir(`/api/panel/meta/biblioteca?propiedad=${propiedadId}`, cookie));
    expect((await fotos.json() as { fotos: { id: number }[] }).fotos.map((f) => f.id)).toEqual([fotoUno, fotoDos]);
    const datos = borrador();
    const original = await crear(datos);
    const repetido = await contenidoDe(await posts.POST(envio('/posts', datos)), 200);
    expect(repetido.id).toEqual(original.id);
    expect(original.fotos.map((f) => f?.id)).toEqual([fotoDos, fotoUno]);
    expect(original.propiedadTitulo).toBe('Departamento · Providencia');
    expect(original.destinos.map((d) => d.estado)).toEqual(['BORRADOR', 'BORRADOR']);

    const copia = await contenidoDe(await posts.POST(envio('/posts', { id: idNuevo(), duplicarId: original.id })), 201);
    expect(copia.titulo).toBe(`${original.titulo} (copia)`);
    expect(copia.fotos).toEqual(original.fotos);
    expect(copia.destinos.map((d) => d.estado)).toEqual(['BORRADOR', 'BORRADOR']);
    const filtrados = await posts.GET(pedir(`/api/panel/meta/posts?propiedad=${propiedadId}`, cookie));
    expect((await filtrados.json() as { contenidos: ContenidoMeta[] }).contenidos).toHaveLength(2);
    const { total } = (await env.DB.prepare("SELECT COUNT(*) AS total FROM log_eventos WHERE accion = 'GESTION_META_CREADA'").first<{ total: number }>())!;
    expect(total).toBe(1);
  });

  it('rechaza reutilizar una solicitud de creación con texto u orden de fotos distintos', async () => {
    const datos = borrador();
    const original = await crear(datos);
    const equivalente = { ...datos, titulo: ` ${datos.titulo} `, plataformas: ['instagram', 'facebook'] };
    expect(await contenidoDe(await posts.POST(envio('/posts', equivalente)), 200)).toEqual(original);

    const cambiarTexto = { ...datos, texto: 'Otro texto después de perder la respuesta.' };
    const invertirFotos = { ...datos, fotoIds: [...datos.fotoIds].reverse() };
    expect((await posts.POST(envio('/posts', cambiarTexto))).status).toBe(409);
    expect((await posts.POST(envio('/posts', invertirFotos))).status).toBe(409);
    expect(await contenidoDe(await posts.POST(envio('/posts', datos)), 200)).toEqual(original);
  });

  it('reconoce una copia reintentada aunque cambie el origen y rechaza mezclar intenciones', async () => {
    const datos = borrador();
    const original = await crear(datos);
    const otraFuente = await crear();
    const solicitud = { id: idNuevo(), duplicarId: original.id };
    const copia = await contenidoDe(await posts.POST(envio('/posts', solicitud)), 201);
    const ruta = `/posts/${original.id}`;
    const edicion = { ...datos, revision: original.revision, texto: 'Texto nuevo de la fuente.' };
    await contenidoDe(await post.PATCH(envio(ruta, edicion, cookie, 'PATCH'), contexto(original.id)), 200);

    expect(await contenidoDe(await posts.POST(envio('/posts', solicitud)), 200)).toEqual(copia);
    expect((await posts.POST(envio('/posts', { ...solicitud, duplicarId: otraFuente.id }))).status).toBe(409);
    expect((await posts.POST(envio('/posts', { ...datos, id: copia.id }))).status).toBe(409);
    expect((await posts.POST(envio('/posts', { id: original.id, duplicarId: otraFuente.id }))).status).toBe(409);
  });

  it('rechaza fotos que no pertenecen a la propiedad y conserva la edición más reciente', async () => {
    const original = await crear();
    const datos = { ...borrador(original.id), revision: original.revision, fotoIds: [fotoUno] };
    const ruta = `/posts/${original.id}`;
    expect((await post.PATCH(envio(ruta, { ...datos, propiedadId: propiedadId + 10 }, cookie, 'PATCH'), contexto(original.id))).status).toBe(422);
    const editado = await contenidoDe(await post.PATCH(envio(ruta, { ...datos, titulo: 'Editado' }, cookie, 'PATCH'), contexto(original.id)), 200);
    expect(editado.revision).toBe(2);
    expect(editado.fotos.map((f) => f?.id)).toEqual([fotoUno]);
    expect((await post.PATCH(envio(ruta, { ...datos, titulo: 'Antiguo' }, cookie, 'PATCH'), contexto(original.id))).status).toBe(409);
  });

  it('programa y cancela por destino, y procesa un ensayo vencido una sola vez', async () => {
    const original = await crear();
    const ambos = await contenidoDe(await ejecutar(original, { accion: 'programar', plataformas: ['facebook', 'instagram'], horaLocal: '2090-01-15T10:15' }), 200);
    const fecha = ambos.destinos[0].programadaUtc;
    expect(fecha).toBe('2090-01-15T13:15:00.000Z');
    expect((await post.PATCH(envio(`/posts/${original.id}`, { ...borrador(), revision: ambos.revision }, cookie, 'PATCH'), contexto(original.id))).status).toBe(409);
    const cancelado = await contenidoDe(await ejecutar(ambos, { accion: 'cancelar', plataformas: ['facebook'] }), 200);
    expect(cancelado.destinos.map((d) => [d.plataforma, d.estado])).toEqual([['facebook', 'CANCELADA'], ['instagram', 'PROGRAMADA']]);

    const antes = await procesarEnsayosMetaVencidos(env.DB, null, new Date('2090-01-15T13:14:59Z'));
    expect(antes.procesados).toBe(0);
    const ahora = new Date('2090-01-15T13:15:00Z');
    const resultados = await Promise.all([procesarEnsayosMetaVencidos(env.DB, null, ahora), procesarEnsayosMetaVencidos(env.DB, null, ahora)]);
    expect(resultados.reduce((total, resultado) => total + resultado.procesados, 0)).toBe(1);
    const lista = await posts.GET(pedir('/api/panel/meta/posts', cookie));
    const [resultado] = (await lista.json() as { contenidos: ContenidoMeta[] }).contenidos;
    expect(resultado.destinos.map((d) => [d.plataforma, d.estado, d.ensayadaEn])).toEqual([
      ['facebook', 'CANCELADA', null], ['instagram', 'ENSAYADA', '2090-01-15T13:15:00.000Z'],
    ]);
  });

  it('conserva los ensayos programados frente a la cantidad máxima de contenidos recientes', async () => {
    const original = await crear();
    const conEnsayo = await contenidoDe(await ejecutar(original, {
      accion: 'programar', plataformas: ['facebook'], horaLocal: '2090-01-15T10:15',
    }), 200);
    await env.DB.prepare(`WITH RECURSIVE serie(n) AS (
      SELECT 1 UNION ALL SELECT n + 1 FROM serie WHERE n < 150
    )
    INSERT INTO gestion_meta_contenidos (id, titulo, formato, solicitud_hash, mutacion_id, actualizado_en)
    SELECT 'reciente-' || n, 'Borrador reciente', 'texto', lower(hex(zeroblob(32))), 'prueba', '2091-01-01T00:00:00.000Z'
    FROM serie`).run();

    const respuesta = await posts.GET(pedir('/api/panel/meta/posts', cookie));
    const { contenidos, listaParcial } = await respuesta.json() as { contenidos: ContenidoMeta[]; listaParcial: boolean };
    expect(listaParcial).toBe(true);
    expect(contenidos).toHaveLength(150);
    expect(contenidos[0]).toEqual(conEnsayo);
  });

  it('conserva el problema de una foto retirada entre la programación y el ensayo', async () => {
    const original = await crear();
    const programada = await contenidoDe(await ejecutar(original, { accion: 'programar', plataformas: ['instagram'], horaLocal: '2090-02-15T12:00' }), 200);
    await env.DB.prepare('DELETE FROM propiedad_fotos WHERE id = ?').bind(fotoUno).run();
    const { procesados } = await procesarEnsayosMetaVencidos(env.DB, null, new Date('2090-02-16T00:00:00Z'));
    expect(procesados).toBe(1);
    const lista = await posts.GET(pedir('/api/panel/meta/posts', cookie));
    const [resultado] = (await lista.json() as { contenidos: ContenidoMeta[] }).contenidos;
    expect(resultado.id).toBe(programada.id);
    const ig = resultado.destinos.find((d) => d.plataforma === 'instagram');
    expect(ig?.estado).toBe('REQUIERE_REVISION');
    expect(ig?.motivoRevision).toContain('Reemplaza las fotos');
    expect(ig?.ensayadaEn).toBeNull();
  });

  it('valida el formato por destino antes de registrar un ensayo inmediato', async () => {
    const original = await crear({ ...borrador(), formato: 'texto', fotoIds: [] });
    expect((await ejecutar(original, { accion: 'ensayar', plataformas: ['facebook', 'instagram'] })).status).toBe(422);
    const ensayado = await contenidoDe(await ejecutar(original, { accion: 'ensayar', plataformas: ['facebook'] }), 200);
    expect(ensayado.destinos.map((d) => d.estado)).toEqual(['ENSAYADA', 'BORRADOR']);
    expect((await ejecutar(original, { accion: 'ensayar', plataformas: ['facebook'] })).status).toBe(409);
  });
});

describe('America/Santiago', () => {
  it('distingue horas inexistentes y repetidas por cambio de hora en Chile', () => {
    const ahora = new Date('2026-01-01T00:00:00Z');
    const repetida = '2026-04-04T23:30';
    expect(instantesMeta(repetida)).toEqual(['2026-04-05T02:30:00.000Z', '2026-04-05T03:30:00.000Z']);
    expect(() => resolverHorarioMeta(repetida, undefined, ahora)).toThrow('ocurre dos veces');
    expect(resolverHorarioMeta(repetida, 2, ahora)).toBe('2026-04-05T03:30:00.000Z');
    expect(instantesMeta('2026-09-06T00:30')).toEqual([]);
    expect(() => resolverHorarioMeta('2026-02-30T10:00', undefined, ahora)).toThrow('no existe');
    expect(() => resolverHorarioMeta('2026-09-06T00:30', undefined, ahora)).toThrow('no existe');
    expect(() => resolverHorarioMeta('2026-02-15T10:00', undefined, new Date('2026-03-01T00:00:00Z'))).toThrow('futura');
  });
});
