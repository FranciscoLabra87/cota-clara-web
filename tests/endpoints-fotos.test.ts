import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { pedir, sesionDePrueba } from './sesion';

// El transformador de imágenes y el waitUntil se enchufan desde las pruebas:
// así se puede probar tanto el Worker con binding como el caso sin él.
const falso = vi.hoisted(() => ({
  imagenes: null as unknown,
  pendientes: [] as Promise<unknown>[],
  transformaciones: 0,
}));

vi.mock('@/lib/db', () => ({
  obtenerDB: async () => env.DB,
  obtenerFotos: async () => env.FOTOS,
  obtenerImagenes: async () => falso.imagenes,
  obtenerCtx: async () => ({
    waitUntil: (p: Promise<unknown>) => falso.pendientes.push(p),
    passThroughOnException: () => undefined,
  }),
}));

const { POST: subir, PUT: reordenar } = await import('../src/app/api/panel/propiedades/[id]/fotos/route');
const { DELETE: borrarFoto } = await import('../src/app/api/panel/propiedades/[id]/fotos/[fotoId]/route');
const { GET: servirFoto } = await import('../src/app/fotos/[...clave]/route');
const { crearPropiedad, fotosDePropiedad, propiedadesDelPanel } = await import('@/lib/propiedades');

const ruta = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });
const rutaFoto = (id: string | number, fotoId: string | number) => ({
  params: Promise.resolve({ id: String(id), fotoId: String(fotoId) }),
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

const conArchivo = (contenido: Uint8Array, nombre = 'foto.png', tipo = 'image/png'): RequestInit => {
  const form = new FormData();
  form.append('foto', new File([contenido as BufferSource], nombre, { type: tipo }));
  return { method: 'POST', body: form };
};

const ficha = (slug: string) => ({
  slug,
  tipo: 'departamento' as const,
  operacion: 'venta' as const,
  comuna: 'Providencia',
  sector: '',
  precioValor: 7890,
  precioMoneda: 'UF' as const,
  dormitorios: 3,
  banos: 2,
  estacionamientos: 1,
  bodegas: 1,
  superficieUtil: 96,
  superficieTotal: 104,
  terreno: null,
  piso: null,
  orientacion: 'Norte',
  anio: 2016,
  gastosComunes: null,
  etiquetas: [],
  resumen: 'Resumen.',
  descripcion: [],
  caracteristicas: [],
  destacada: false,
  publicada: '2026-11-12',
  estado: 'PUBLICADA' as const,
  ilustracionSeed: 1,
  ilustracionTono: 'dia' as const,
});

const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

/** El mínimo del binding IMAGES que usa la ruta: input → transform → output. */
const transformadorFalso = {
  input: () => ({
    transform: () => ({
      output: async () => {
        falso.transformaciones += 1;
        return { response: () => new Response(WEBP as BufferSource) };
      },
    }),
  }),
};

let cookie = '';
let id = 0;
beforeEach(async () => {
  cookie = (await sesionDePrueba()).cookie;
  id = await crearPropiedad(ficha('departamento-providencia'));
  falso.imagenes = null;
  falso.pendientes = [];
  falso.transformaciones = 0;
});

const subirPng = async (propiedadId = id) => {
  const res = await subir(pedir(`/api/panel/propiedades/${propiedadId}/fotos`, cookie, conArchivo(PNG)), ruta(propiedadId));
  const cuerpo = (await res.json()) as { id: number; url: string; error?: string };
  expect(res.status).toBe(201);
  return cuerpo;
};

describe('subir fotos', () => {
  it('guarda el objeto en R2 y la fila en la base', async () => {
    const { id: fotoId, url } = await subirPng();

    const clave = url.replace('/fotos/', '');
    expect(clave).toMatch(new RegExp(`^propiedades/${id}/\\d+-[0-9a-f-]{36}\\.png$`));

    const objeto = await env.FOTOS.get(clave);
    expect(objeto).not.toBeNull();
    expect(objeto!.httpMetadata?.contentType).toBe('image/png');

    const fotos = await fotosDePropiedad(id);
    expect(fotos).toEqual([{ id: fotoId, url }]);
  });

  it('las va numerando, así la primera subida queda de portada', async () => {
    const primera = await subirPng();
    const segunda = await subirPng();
    expect((await fotosDePropiedad(id)).map((f) => f.id)).toEqual([primera.id, segunda.id]);
  });

  it('rechaza un archivo que no es imagen aunque diga serlo, y no deja basura en R2', async () => {
    const texto = new TextEncoder().encode('<?php system($_GET[0]); ?>');
    const res = await subir(pedir(`/api/panel/propiedades/${id}/fotos`, cookie, conArchivo(texto)), ruta(id));
    expect(res.status).toBe(422);

    const { objects } = await env.FOTOS.list();
    expect(objects).toHaveLength(0);
    expect(await fotosDePropiedad(id)).toHaveLength(0);
  });

  it('rechaza el archivo vacío y el que pasa de 5 MB', async () => {
    const vacio = await subir(pedir(`/api/panel/propiedades/${id}/fotos`, cookie, conArchivo(new Uint8Array(0))), ruta(id));
    expect(vacio.status).toBe(400);

    const enorme = new Uint8Array(5 * 1024 * 1024 + 1);
    enorme.set(PNG);
    const grande = await subir(pedir(`/api/panel/propiedades/${id}/fotos`, cookie, conArchivo(enorme)), ruta(id));
    expect(grande.status).toBe(400);
    expect((await grande.json()) as { error: string }).toMatchObject({ error: expect.stringContaining('5 MB') });
  });

  it('rechaza el formulario sin archivo', async () => {
    const res = await subir(pedir(`/api/panel/propiedades/${id}/fotos`, cookie, { method: 'POST', body: new FormData() }), ruta(id));
    expect(res.status).toBe(400);
  });

  it('corta en 20 fotos por propiedad', async () => {
    for (let i = 0; i < 20; i += 1) {
      await env.DB.prepare('INSERT INTO propiedad_fotos (propiedad_id, clave, orden) VALUES (?, ?, ?)')
        .bind(id, `propiedades/${id}/${i}-relleno.png`, i)
        .run();
    }
    const res = await subir(pedir(`/api/panel/propiedades/${id}/fotos`, cookie, conArchivo(PNG)), ruta(id));
    expect(res.status).toBe(409);
  });

  it('404 si la propiedad no existe y 401 sin sesión', async () => {
    expect((await subir(pedir('/api/panel/propiedades/9999/fotos', cookie, conArchivo(PNG)), ruta(9999))).status).toBe(404);
    expect((await subir(pedir(`/api/panel/propiedades/${id}/fotos`, null, conArchivo(PNG)), ruta(id))).status).toBe(401);
  });
});

describe('borrar fotos', () => {
  it('se lleva la fila y el objeto de R2', async () => {
    const { id: fotoId, url } = await subirPng();
    const res = await borrarFoto(pedir(`/api/panel/propiedades/${id}/fotos/${fotoId}`, cookie, { method: 'DELETE' }), rutaFoto(id, fotoId));
    expect(res.status).toBe(200);
    expect(await fotosDePropiedad(id)).toHaveLength(0);
    expect(await env.FOTOS.get(url.replace('/fotos/', ''))).toBeNull();
  });

  it('no deja borrar la foto de otra propiedad pidiéndola con su id', async () => {
    const { id: fotoId } = await subirPng();
    const otra = await crearPropiedad(ficha('casa-la-reina'));

    const res = await borrarFoto(
      pedir(`/api/panel/propiedades/${otra}/fotos/${fotoId}`, cookie, { method: 'DELETE' }),
      rutaFoto(otra, fotoId),
    );
    expect(res.status).toBe(404);
    expect(await fotosDePropiedad(id)).toHaveLength(1);
  });

  it('404 si la foto no existe y 401 sin sesión', async () => {
    expect((await borrarFoto(pedir(`/api/panel/propiedades/${id}/fotos/999`, cookie, { method: 'DELETE' }), rutaFoto(id, 999))).status).toBe(404);
    expect((await borrarFoto(pedir(`/api/panel/propiedades/${id}/fotos/1`, null, { method: 'DELETE' }), rutaFoto(id, 1))).status).toBe(401);
  });
});

describe('reordenar fotos', () => {
  const put = (propiedadId: string | number, cuerpo: unknown, galleta: string | null = cookie) =>
    reordenar(
      pedir(`/api/panel/propiedades/${propiedadId}/fotos`, galleta, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      }),
      ruta(propiedadId),
    );

  const tresFotos = async () => [await subirPng(), await subirPng(), await subirPng()];

  it('cambia la portada por la que se pida', async () => {
    const [a, b, c] = await tresFotos();
    const res = await put(id, { orden: [c.id, a.id, b.id] });
    expect(res.status).toBe(200);
    expect((await fotosDePropiedad(id)).map((f) => f.id)).toEqual([c.id, a.id, b.id]);
  });

  it('rechaza entero el orden que no calza con las fotos de la propiedad', async () => {
    const [a, b, c] = await tresFotos();
    const original = (await fotosDePropiedad(id)).map((f) => f.id);

    const malos = [
      [a.id, a.id, b.id], // repetida
      [a.id, b.id], // falta una
      [a.id, b.id, c.id, 9999], // una que no existe
      ['a', 'b', 'c'], // ni siquiera números
    ];
    for (const orden of malos) {
      const res = await put(id, { orden });
      expect(res.status).toBe(409);
    }

    expect((await fotosDePropiedad(id)).map((f) => f.id)).toEqual(original);
  });

  it('no mezcla fotos entre propiedades', async () => {
    const [a] = await tresFotos();
    const otra = await crearPropiedad(ficha('casa-la-reina'));
    const suya = await subirPng(otra);

    expect((await put(otra, { orden: [a.id] })).status).toBe(409);
    expect((await put(id, { orden: [suya.id] })).status).toBe(409);
    expect((await fotosDePropiedad(otra)).map((f) => f.id)).toEqual([suya.id]);
  });

  it('400 si no viene el orden, 404 si la propiedad no tiene fotos, 401 sin sesión', async () => {
    expect((await put(id, {})).status).toBe(400);
    expect((await put(id, { orden: 'primera' })).status).toBe(400);
    expect((await put(id, { orden: [1] })).status).toBe(404);
    await subirPng();
    expect((await put(id, { orden: [1] }, null)).status).toBe(401);
  });

  it('queda anotado en la bitácora', async () => {
    const [a, b, c] = await tresFotos();
    await put(id, { orden: [c.id, b.id, a.id] });
    const fila = await env.DB.prepare("SELECT COUNT(*) AS n FROM log_eventos WHERE accion = 'FOTOS_REORDENADAS'").first<{ n: number }>();
    expect(fila!.n).toBe(1);
  });
});

describe('entregar las fotos desde R2', () => {
  const get = (clave: string, headers: Record<string, string> = {}) =>
    servirFoto(pedir(`/fotos/${clave}`, null, { headers }), { params: Promise.resolve({ clave: clave.split('/') }) });

  it('las sirve con el tipo que fijó el servidor y sin dejar adivinar otro', async () => {
    const { url } = await subirPng();
    const clave = url.replace('/fotos/', '');

    const res = await get(clave);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Cache-Control')).toContain('immutable');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
  });

  it('responde 304 si el navegador ya la tiene', async () => {
    const { url } = await subirPng();
    const clave = url.replace('/fotos/', '');

    const etag = (await get(clave)).headers.get('ETag')!;
    expect(etag).toBeTruthy();
    const res = await get(clave, { 'If-None-Match': etag });
    expect(res.status).toBe(304);
  });

  it('404 a las claves que no pudo haber generado el sitio', async () => {
    const malas = [
      'propiedades/1/../../etc/passwd',
      'propiedades/1/archivo.png',
      'otra-carpeta/1/1700000000-00000000-0000-0000-0000-000000000000.png',
      'propiedades/1/1700000000-00000000-0000-0000-0000-000000000000.svg',
    ];
    for (const clave of malas) expect((await get(clave)).status).toBe(404);
  });

  it('404 a una clave bien formada que no existe en el bucket', async () => {
    expect((await get('propiedades/1/1700000000-00000000-0000-0000-0000-000000000000.png')).status).toBe(404);
  });

  it('es pública: no pide sesión', async () => {
    const { url } = await subirPng();
    expect((await get(url.replace('/fotos/', ''))).status).toBe(200);
  });
});

describe('las fotos reducidas que pide next/image con ?w=', () => {
  const get = (clave: string, consulta = '') =>
    servirFoto(pedir(`/fotos/${clave}${consulta}`, null, {}), { params: Promise.resolve({ clave: clave.split('/') }) });

  const claveSubida = async () => (await subirPng()).url.replace('/fotos/', '');

  it('sin transformador entrega el original y no inventa nada', async () => {
    const clave = await claveSubida();
    const res = await get(clave, '?w=256');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
  });

  it('con transformador devuelve WEBP y deja la copia en R2', async () => {
    falso.imagenes = transformadorFalso;
    const clave = await claveSubida();

    const res = await get(clave, '?w=256');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(res.headers.get('Cache-Control')).toContain('immutable');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(WEBP);

    await Promise.all(falso.pendientes);
    const guardada = await env.FOTOS.get(`derivadas/256/${clave}.webp`);
    expect(guardada).not.toBeNull();
  });

  it('la segunda visita sale de R2: no se vuelve a transformar', async () => {
    falso.imagenes = transformadorFalso;
    const clave = await claveSubida();

    await get(clave, '?w=256');
    await Promise.all(falso.pendientes);
    expect(falso.transformaciones).toBe(1);

    const res = await get(clave, '?w=256');
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(falso.transformaciones).toBe(1);
  });

  it('cada ancho tiene su copia', async () => {
    falso.imagenes = transformadorFalso;
    const clave = await claveSubida();

    await get(clave, '?w=256');
    await get(clave, '?w=640');
    await Promise.all(falso.pendientes);
    expect(falso.transformaciones).toBe(2);
    expect(await env.FOTOS.get(`derivadas/640/${clave}.webp`)).not.toBeNull();
  });

  it('un ancho fuera de la lista se ignora y se entrega el original', async () => {
    falso.imagenes = transformadorFalso;
    const clave = await claveSubida();

    for (const w of ['999', '0', '-256', 'grande']) {
      const res = await get(clave, `?w=${w}`);
      expect(res.headers.get('Content-Type')).toBe('image/png');
    }
    expect(falso.transformaciones).toBe(0);
  });

  it('si el transformador se cae, la foto igual llega', async () => {
    falso.imagenes = {
      input: () => ({
        transform: () => ({
          output: async () => {
            throw new Error('formato no soportado');
          },
        }),
      }),
    };
    const clave = await claveSubida();

    const res = await get(clave, '?w=256');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/png');
  });
});


// La portada y el conteo viven en columnas de `propiedades`, copiadas de
// propiedad_fotos (ver db/migrations/20261208_portada.sql). Si un endpoint
// olvidara recalcularlas, el listado mostraría la foto vieja o ninguna, y el
// panel contaría mal. Acá se comprueba a través de los endpoints de verdad.
describe('portada desnormalizada', () => {
  const laDelPanel = async () => (await propiedadesDelPanel()).find((p) => p.id === id)!;

  it('subir la primera foto la deja como portada', async () => {
    expect((await laDelPanel()).imagenes).toBeUndefined();

    const { url } = await subirPng();

    const p = await laDelPanel();
    expect(p.imagenes).toEqual([url]);
    expect(p.fotosTotal).toBe(1);
  });

  it('subir la segunda no cambia la portada pero sí el conteo', async () => {
    const { url } = await subirPng();
    await subirPng();

    const p = await laDelPanel();
    expect(p.imagenes).toEqual([url]);
    expect(p.fotosTotal).toBe(2);
  });

  it('borrar la portada asciende a la siguiente', async () => {
    const primera = await subirPng();
    const segunda = await subirPng();

    const res = await borrarFoto(
      pedir(`/api/panel/propiedades/${id}/fotos/${primera.id}`, cookie, { method: 'DELETE' }),
      rutaFoto(id, primera.id),
    );
    expect(res.status).toBe(200);

    const p = await laDelPanel();
    expect(p.imagenes).toEqual([segunda.url]);
    expect(p.fotosTotal).toBe(1);
  });

  it('reordenar cambia la portada', async () => {
    const primera = await subirPng();
    const segunda = await subirPng();

    const res = await reordenar(
      pedir(`/api/panel/propiedades/${id}/fotos`, cookie, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orden: [segunda.id, primera.id] }),
      }),
      ruta(id),
    );
    expect(res.status).toBe(200);

    expect((await laDelPanel()).imagenes).toEqual([segunda.url]);
  });

  it('un reordenamiento rechazado deja la portada como estaba', async () => {
    const primera = await subirPng();
    const segunda = await subirPng();

    // Lista vieja: le falta una foto, así que el endpoint responde 409.
    const res = await reordenar(
      pedir(`/api/panel/propiedades/${id}/fotos`, cookie, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orden: [segunda.id] }),
      }),
      ruta(id),
    );
    expect(res.status).toBe(409);

    expect((await laDelPanel()).imagenes).toEqual([primera.url]);
  });

  it('borrar la única foto deja la propiedad sin portada', async () => {
    const { id: fotoId } = await subirPng();
    await borrarFoto(pedir(`/api/panel/propiedades/${id}/fotos/${fotoId}`, cookie, { method: 'DELETE' }), rutaFoto(id, fotoId));

    const p = await laDelPanel();
    expect(p.imagenes).toBeUndefined();
    expect(p.fotosTotal).toBe(0);
  });
});
