import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  configuracionMeta, cuotaInstagram, publicar, publicarEnFacebook, publicarEnInstagram, VERSION_GRAPH,
} from '@/lib/meta';

// Meta sale a internet, así que acá se reemplaza fetch por lo que contestaría.
// Lo que se prueba es qué se le pide y qué hace el módulo con la respuesta.

type Llamada = { url: string; metodo: string; cuerpo: Record<string, string> };

let llamadas: Llamada[] = [];

/** Encola respuestas: una por llamada, en orden. */
function responder(...respuestas: { status?: number; cuerpo: unknown }[]) {
  let i = 0;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (entrada, init) => {
    const url = typeof entrada === 'string' ? entrada : (entrada as Request).url ?? String(entrada);
    const cuerpo: Record<string, string> = {};
    if (init?.body instanceof URLSearchParams) {
      for (const [k, v] of init.body) cuerpo[k] = v;
    }
    llamadas.push({ url, metodo: init?.method ?? 'GET', cuerpo });
    const r = respuestas[Math.min(i, respuestas.length - 1)];
    i += 1;
    return new Response(JSON.stringify(r.cuerpo), { status: r.status ?? 200 });
  });
}

const contenido = { texto: 'Casa en La Reina', fotos: ['https://www.cotaclara.cl/fotos/a.jpg', 'https://www.cotaclara.cl/fotos/b.jpg'] };

beforeEach(() => {
  llamadas = [];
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

describe('configuración', () => {
  it('nombra los secretos que faltan en vez de fallar callado', () => {
    expect(configuracionMeta()).toEqual({ lista: true });
    delete process.env.META_TOKEN;
    const sinToken = configuracionMeta();
    expect(sinToken.lista).toBe(false);
    expect(sinToken).toMatchObject({ detalle: expect.stringContaining('META_TOKEN') });
  });

  it('sin configuración no sale ninguna llamada a Meta', async () => {
    delete process.env.META_TOKEN;
    responder({ cuerpo: { id: 'no-deberia-usarse' } });
    const res = await publicarEnFacebook(contenido);
    expect(res).toMatchObject({ ok: false, reintentable: false });
    expect(llamadas).toHaveLength(0);
    expect(await cuotaInstagram()).toBeNull();
  });
});

describe('Facebook', () => {
  it('sube cada foto sin publicar y después arma el post que las adjunta', async () => {
    responder(
      { cuerpo: { id: 'foto-1' } },
      { cuerpo: { id: 'foto-2' } },
      { cuerpo: { id: '1111_9999' } },
    );

    const res = await publicarEnFacebook(contenido);
    expect(res).toEqual({ ok: true, id: '1111_9999' });
    expect(llamadas).toHaveLength(3);

    expect(llamadas[0].url).toBe(`https://graph.facebook.com/${VERSION_GRAPH}/1111/photos`);
    expect(llamadas[0].cuerpo).toMatchObject({ url: contenido.fotos[0], published: 'false', access_token: 'token-de-prueba' });

    const post = llamadas[2];
    expect(post.url).toContain('/1111/feed');
    expect(post.cuerpo.message).toBe('Casa en La Reina');
    expect(post.cuerpo['attached_media[0]']).toBe('{"media_fbid":"foto-1"}');
    expect(post.cuerpo['attached_media[1]']).toBe('{"media_fbid":"foto-2"}');
  });

  it('corta en la primera foto que falla y no arma el post', async () => {
    responder({ status: 400, cuerpo: { error: { message: 'Imagen inaccesible', code: 324 } } });
    const res = await publicarEnFacebook(contenido);
    expect(res).toMatchObject({ ok: false, error: 'Imagen inaccesible', codigo: 324, reintentable: false });
    expect(llamadas).toHaveLength(1);
  });

  it('exige al menos una foto', async () => {
    responder({ cuerpo: {} });
    expect(await publicarEnFacebook({ texto: 'Hola', fotos: [] })).toMatchObject({ ok: false });
    expect(llamadas).toHaveLength(0);
  });
});

describe('Instagram', () => {
  it('arma un contenedor por foto, uno de carrusel y recién ahí publica', async () => {
    responder(
      { cuerpo: { id: 'hijo-1' } },
      { cuerpo: { id: 'hijo-2' } },
      { cuerpo: { id: 'carrusel-9' } },
      { cuerpo: { id: 'post-77' } },
    );

    const res = await publicarEnInstagram(contenido);
    expect(res).toEqual({ ok: true, id: 'post-77', contenedor: 'carrusel-9' });
    expect(llamadas).toHaveLength(4);

    expect(llamadas[0].cuerpo).toMatchObject({ image_url: contenido.fotos[0], is_carousel_item: 'true' });
    expect(llamadas[0].cuerpo.caption).toBeUndefined();

    expect(llamadas[2].cuerpo).toMatchObject({
      media_type: 'CAROUSEL', children: 'hijo-1,hijo-2', caption: 'Casa en La Reina',
    });

    expect(llamadas[3].url).toContain('/2222/media_publish');
    expect(llamadas[3].cuerpo.creation_id).toBe('carrusel-9');
  });

  it('con una sola foto se salta el carrusel', async () => {
    responder({ cuerpo: { id: 'cont-1' } }, { cuerpo: { id: 'post-5' } });
    const res = await publicarEnInstagram({ texto: 'Una sola', fotos: ['https://www.cotaclara.cl/fotos/a.jpg'] });
    expect(res).toMatchObject({ ok: true, id: 'post-5' });
    expect(llamadas).toHaveLength(2);
    expect(llamadas[0].cuerpo).toMatchObject({ caption: 'Una sola' });
    expect(llamadas[0].cuerpo.is_carousel_item).toBeUndefined();
  });

  it('rechaza más de 10 fotos sin salir a la red', async () => {
    responder({ cuerpo: {} });
    const once = Array.from({ length: 11 }, (_, i) => `https://www.cotaclara.cl/fotos/${i}.jpg`);
    expect(await publicarEnInstagram({ texto: 'x', fotos: once })).toMatchObject({ ok: false });
    expect(llamadas).toHaveLength(0);
  });

  it('si falla el publish devuelve el contenedor, para no publicar dos veces al reintentar', async () => {
    responder(
      { cuerpo: { id: 'hijo-1' } },
      { cuerpo: { id: 'hijo-2' } },
      { cuerpo: { id: 'carrusel-9' } },
      { status: 500, cuerpo: { error: { message: 'Algo pasó', code: 2 } } },
    );
    const res = await publicarEnInstagram(contenido);
    expect(res).toMatchObject({ ok: false, codigo: 2, reintentable: true });
    expect(res.ok === false && res.error).toContain('carrusel-9');
  });
});

describe('errores y cuota', () => {
  it('marca reintentable lo transitorio y definitivo lo demás', async () => {
    responder({ status: 500, cuerpo: { error: { message: 'Caído', code: 2 } } });
    expect(await publicarEnFacebook(contenido)).toMatchObject({ reintentable: true });

    vi.restoreAllMocks();
    llamadas = [];
    responder({ status: 400, cuerpo: { error: { message: 'Token vencido', code: 190 } } });
    expect(await publicarEnFacebook(contenido)).toMatchObject({ codigo: 190, reintentable: false });
  });

  it('no lanza cuando la red se cae', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin salida'));
    const res = await publicarEnFacebook(contenido);
    expect(res).toMatchObject({ ok: false, reintentable: true });
    expect(res.ok === false && res.error).toContain('sin salida');
  });

  it('lee la cuota real de la cuenta en vez de suponer 50 o 100', async () => {
    responder({ cuerpo: { data: [{ quota_usage: 12, config: { quota_total: 50 } }] } });
    expect(await cuotaInstagram()).toEqual({ usadas: 12, tope: 50, quedan: 38 });
    expect(llamadas[0].url).toContain('/2222/content_publishing_limit');
    expect(llamadas[0].metodo).toBe('GET');
  });

  it('devuelve null si Meta no entrega la cuota', async () => {
    responder({ status: 400, cuerpo: { error: { message: 'No', code: 100 } } });
    expect(await cuotaInstagram()).toBeNull();
  });

  it('publicar() manda a la red que corresponde', async () => {
    responder({ cuerpo: { id: 'x' } });
    await publicar('facebook', { texto: 't', fotos: ['https://www.cotaclara.cl/fotos/a.jpg'] });
    expect(llamadas[0].url).toContain('/1111/photos');
  });
});
