import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comoJson, pedir, sesionDePrueba } from './sesion';
import type { DatosPropiedad } from '@/lib/propiedades';

vi.mock('@/lib/db', () => ({
  obtenerDB: async () => env.DB,
  obtenerFotos: async () => env.FOTOS,
}));

const redes = await import('../src/app/api/panel/redes/route');
const { crearPropiedad, cambiarEstado } = await import('@/lib/propiedades');
const { publicacionesDe, yaPublicada } = await import('@/lib/redes');

const datos = (p: Partial<DatosPropiedad> = {}): DatosPropiedad => ({
  slug: 'casa-la-reina',
  tipo: 'casa',
  operacion: 'venta',
  condicion: 'usado',
  comuna: 'La Reina',
  sector: 'La Reina Alta',
  latitud: -33.44,
  longitud: -70.52,
  precioValor: 8900,
  precioMoneda: 'UF',
  dormitorios: 4,
  banos: 3,
  estacionamientos: 2,
  bodegas: 1,
  superficieUtil: 180,
  superficieTotal: 200,
  terreno: 520,
  piso: null,
  orientacion: 'Norte',
  anio: 2008,
  gastosComunes: null,
  etiquetas: [],
  resumen: 'Casa familiar.',
  descripcion: ['Casa de dos pisos.'],
  caracteristicas: [],
  destacada: false,
  publicada: '2026-11-30',
  estado: 'PUBLICADA',
  ilustracionSeed: 1,
  ilustracionTono: 'dia',
  ...p,
});

/** Mete fotos a mano: el caption necesita al menos dos para el carrusel. */
async function conFotos(propiedadId: number, cuantas = 2) {
  for (let i = 0; i < cuantas; i += 1) {
    await env.DB.prepare(
      `INSERT INTO propiedad_fotos (propiedad_id, clave, orden) VALUES (?, ?, ?)`,
    ).bind(propiedadId, `propiedades/${propiedadId}/${Date.now()}-${i}.jpg`, i).run();
  }
}

const cuerpo = (propiedadId: number, extra: Record<string, unknown> = {}) =>
  comoJson({ propiedadId, red: 'instagram', tono: 'tecnico', ...extra });

/** Respuestas encoladas para las llamadas a Graph. */
function metaResponde(...respuestas: { status?: number; cuerpo: unknown }[]) {
  let i = 0;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    const r = respuestas[Math.min(i, respuestas.length - 1)];
    i += 1;
    return new Response(JSON.stringify(r.cuerpo), { status: r.status ?? 200 });
  });
}

const carruselOk = [
  { cuerpo: { id: 'hijo-1' } },
  { cuerpo: { id: 'hijo-2' } },
  { cuerpo: { id: 'carrusel-9' } },
  { cuerpo: { id: 'post-77' } },
];

let cookie = '';
let propiedad = 0;

beforeEach(async () => {
  cookie = (await sesionDePrueba()).cookie;
  propiedad = await crearPropiedad(datos());
  await conFotos(propiedad);
  process.env.META_PAGE_ID = '1111';
  process.env.META_IG_ID = '2222';
  process.env.META_TOKEN = 'token-de-prueba';
});

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.META_PAGE_ID;
  delete process.env.META_IG_ID;
  delete process.env.META_TOKEN;
});

describe('permisos', () => {
  it('sin sesión no publica', async () => {
    metaResponde(...carruselOk);
    const res = await redes.POST(pedir('/api/panel/redes', null, cuerpo(propiedad)));
    expect(res.status).toBe(401);
  });

  it('un EDITOR no publica aunque tenga sesión', async () => {
    const editor = await sesionDePrueba({ rol: 'EDITOR' });
    metaResponde(...carruselOk);
    const res = await redes.POST(pedir('/api/panel/redes', editor.cookie, cuerpo(propiedad)));
    expect(res.status).toBe(403);
    expect(await publicacionesDe(propiedad)).toHaveLength(0);
  });

  it('sin secretos de Meta responde 503 y no anota nada', async () => {
    delete process.env.META_TOKEN;
    const res = await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)));
    expect(res.status).toBe(503);
    expect(await publicacionesDe(propiedad)).toHaveLength(0);
  });
});

describe('qué se publica', () => {
  it('publica, guarda el post y el contenedor, y deja la fila en publicada', async () => {
    metaResponde(...carruselOk);
    const res = await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, postId: 'post-77' });

    const filas = await publicacionesDe(propiedad);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ estado: 'publicada', red: 'instagram', postId: 'post-77', contenedor: 'carrusel-9' });
    expect(filas[0].publicadaEn).toBeTruthy();
    // Guarda lo que se mandó, no lo que dijo el navegador.
    expect(filas[0].texto).toContain('La Reina Alta, La Reina');
    expect(filas[0].fotos).toHaveLength(2);
    expect(filas[0].fotos[0].startsWith('https://www.cotaclara.cl/fotos/')).toBe(true);
  });

  it('ignora el texto que venga del navegador y arma el suyo con la base', async () => {
    metaResponde(...carruselOk);
    await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad, { texto: 'TEXTO INYECTADO' })));
    const filas = await publicacionesDe(propiedad);
    expect(filas[0].texto).not.toContain('TEXTO INYECTADO');
  });

  it('se niega a publicar dos veces la misma propiedad en la misma red', async () => {
    metaResponde(...carruselOk);
    expect((await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)))).status).toBe(200);

    const repetida = await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)));
    expect(repetida.status).toBe(409);
    expect(await publicacionesDe(propiedad)).toHaveLength(1);
  });

  it('la misma propiedad sí puede salir en la otra red', async () => {
    metaResponde({ cuerpo: { id: 'foto-1' } }, { cuerpo: { id: 'foto-2' } }, { cuerpo: { id: '1111_9999' } });
    await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad, { red: 'facebook' })));
    expect(await yaPublicada(propiedad, 'facebook')).toBeTruthy();
    expect(await yaPublicada(propiedad, 'instagram')).toBeNull();
  });
});

describe('qué no se publica', () => {
  it('un borrador no sale', async () => {
    const borrador = await crearPropiedad(datos({ slug: 'borrador', estado: 'BORRADOR' }));
    await conFotos(borrador);
    metaResponde(...carruselOk);
    const res = await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(borrador)));
    expect(res.status).toBe(409);
  });

  it('una propiedad sin fotos no sale', async () => {
    const pelada = await crearPropiedad(datos({ slug: 'sin-fotos' }));
    metaResponde(...carruselOk);
    const res = await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(pelada)));
    expect(res.status).toBe(422);
    expect(await publicacionesDe(pelada)).toHaveLength(0);
  });

  it('rechaza una red o un tono que no existen', async () => {
    metaResponde(...carruselOk);
    expect((await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad, { red: 'tiktok' })))).status).toBe(422);
    expect((await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad, { tono: 'poetico' })))).status).toBe(422);
  });
});

describe('cuando Meta falla', () => {
  it('deja la fila en error con el motivo y no la da por publicada', async () => {
    metaResponde({ status: 400, cuerpo: { error: { message: 'Token vencido', code: 190 } } });
    const res = await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)));
    expect(res.status).toBe(502);

    const filas = await publicacionesDe(propiedad);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ estado: 'error', postId: null });
    expect(filas[0].error).toContain('Token vencido');
    expect(await yaPublicada(propiedad, 'instagram')).toBeNull();
  });

  it('un fallo no bloquea el reintento, porque no quedó publicada', async () => {
    metaResponde({ status: 500, cuerpo: { error: { message: 'Caído', code: 2 } } });
    await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)));

    vi.restoreAllMocks();
    metaResponde(...carruselOk);
    const segunda = await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)));
    expect(segunda.status).toBe(200);
    expect(await publicacionesDe(propiedad)).toHaveLength(2);
  });

  it('guarda el contenedor en el error del publish, para no duplicar al reintentar', async () => {
    metaResponde(
      { cuerpo: { id: 'hijo-1' } },
      { cuerpo: { id: 'hijo-2' } },
      { cuerpo: { id: 'carrusel-9' } },
      { status: 500, cuerpo: { error: { message: 'Se cayó', code: 2 } } },
    );
    await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)));
    const filas = await publicacionesDe(propiedad);
    expect(filas[0].error).toContain('carrusel-9');
  });
});

describe('borrado en cascada', () => {
  it('borrar la propiedad se lleva su historial de publicaciones', async () => {
    metaResponde(...carruselOk);
    await redes.POST(pedir('/api/panel/redes', cookie, cuerpo(propiedad)));
    expect(await publicacionesDe(propiedad)).toHaveLength(1);

    await env.DB.prepare('DELETE FROM propiedades WHERE id = ?').bind(propiedad).run();
    expect(await publicacionesDe(propiedad)).toHaveLength(0);
  });
});

describe('estado del listado', () => {
  it('cambiarEstado no inventa publicaciones en redes', async () => {
    await cambiarEstado(propiedad, 'BORRADOR');
    expect(await yaPublicada(propiedad, 'instagram')).toBeNull();
  });
});
