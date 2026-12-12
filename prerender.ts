import { DurableObject } from 'cloudflare:workers';
import { site } from './src/data/site';
import {
  CAMINOS_PUBLICOS,
  caminoPrerender,
  clavePrerender,
} from './src/lib/pre-render-rutas';

// @ts-ignore: lo genera opennextjs-cloudflare build.
import { default as nextjs } from './.open-next/worker.js';

type Pagina = NonNullable<ReturnType<typeof caminoPrerender>>;
type Formato = 'html' | 'rsc';
type Seleccion = Pagina & { tipo: Formato | 'next' };
type Revision = number | 'estatica';
type Version = { release: string; revision: Revision };

const LIMITE_BYTES = 4 * 1024 * 1024;
const LOTE_PAGINAS = 4;

async function revisionPublica(db: D1Database) {
  const revision = await db.prepare('SELECT revision FROM inventario_publico_revision WHERE id = 1').first<number>('revision');
  if (revision === null) throw new Error('Falta la revisión del inventario público');
  return revision;
}

async function versionPagina(env: CloudflareEnv, pagina: Pagina): Promise<Version | null> {
  const release = env.VERSION_WEB.id;
  if (!pagina.inventario) return { release, revision: 'estatica' };
  if (!pagina.slug) return { release, revision: await revisionPublica(env.DB) };

  // La misma consulta valida que la ficha siga publicada antes de servir su copia.
  const revision = await env.DB.prepare(`
    SELECT revision FROM inventario_publico_revision
    WHERE id = 1 AND EXISTS (
      SELECT 1 FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA' AND baja_en IS NULL
    )
  `).bind(pagina.slug).first<number>('revision');
  return revision === null ? null : { release, revision };
}

function coincide(objeto: R2Object | null, version: Version) {
  return objeto?.customMetadata?.release === version.release
    && objeto.customMetadata.revision === String(version.revision);
}

async function leerPagina(
  env: CloudflareEnv,
  clave: string,
  version: Version,
  soloCabeceras: boolean,
  estado: 'HIT' | 'GENERADA',
) {
  const objeto = await (soloCabeceras ? env.FOTOS.head(clave) : env.FOTOS.get(clave));
  if (!objeto) return null;
  const cuerpo = 'body' in objeto ? (objeto as R2ObjectBody).body : null;
  if (!coincide(objeto, version)) {
    await cuerpo?.cancel();
    return null;
  }

  const cabeceras = new Headers(JSON.parse(objeto.customMetadata!.cabeceras));
  cabeceras.set('Cache-Control', 'private, no-store');
  cabeceras.set('X-Cota-Prerender', estado);
  cabeceras.set('X-Cota-Revision', String(version.revision));
  return new Response(cuerpo, { headers: cabeceras });
}

function respuestaSinFicha() {
  return new Response('Propiedad no encontrada', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}

export async function atenderPaginaPublica(request: Request, env: CloudflareEnv, pagina: Seleccion) {
  try {
    const version = await versionPagina(env, pagina);
    if (!version) return respuestaSinFicha();

    const render = env.RENDER_PUBLICO.getByName(pagina.camino);
    if (pagina.tipo === 'next') return await render.resolver(request);

    const clave = clavePrerender(pagina.camino, pagina.tipo);
    const soloCabeceras = request.method === 'HEAD';
    const guardada = await leerPagina(env, clave, version, soloCabeceras, 'HIT');
    if (guardada) return guardada;

    const generada = await render.generar(pagina, pagina.tipo);
    const vigente = await versionPagina(env, pagina);
    if (!vigente) return respuestaSinFicha();
    if (generada?.release === vigente.release && generada.revision === vigente.revision) {
      const respuesta = await leerPagina(env, clave, generada, soloCabeceras, 'GENERADA');
      if (respuesta) return respuesta;
    }

    // Un error de R2 o un render que cambió mientras se guardaba no debe volver
    // a ejecutar Next en el Worker HTTP, donde volvería a aplicar el límite corto.
    return await render.resolver(request);
  } catch (error) {
    console.error('Error al servir la página prerenderizada', pagina.camino, error);
    return new Response('Servicio temporalmente no disponible', {
      status: 503,
      headers: { 'Retry-After': '5', 'Cache-Control': 'no-store' },
    });
  }
}

async function leerBytesLimitados(cuerpo: ReadableStream<Uint8Array>) {
  const lector = cuerpo.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITE_BYTES) {
      await lector.cancel();
      return null;
    }
    partes.push(value);
  }
  const bytes = new Uint8Array(total);
  let inicio = 0;
  for (const parte of partes) {
    bytes.set(parte, inicio);
    inicio += parte.byteLength;
  }
  return bytes;
}

export class RenderPublico extends DurableObject<CloudflareEnv> {
  private pendientes = new Map<Formato, Promise<Version | null>>();

  resolver(request: Request): Promise<Response> {
    return nextjs.fetch(request, this.env, this.ctx);
  }

  async generar(pagina: Pagina, tipo: Formato) {
    const pendiente = this.pendientes.get(tipo);
    if (pendiente) return pendiente;

    const generacion = this.guardar(pagina, tipo);
    this.pendientes.set(tipo, generacion);
    try {
      return await generacion;
    } finally {
      this.pendientes.delete(tipo);
    }
  }

  private async guardar(pagina: Pagina, tipo: Formato): Promise<Version | null> {
    const version = await versionPagina(this.env, pagina);
    if (!version) return null;

    const clave = clavePrerender(pagina.camino, tipo);
    const guardada = await this.env.FOTOS.head(clave);
    if (coincide(guardada, version)) return version;

    const url = new URL(pagina.camino, site.url);
    // Fuerza metadatos completos en el documento y genera un Flight completo
    // para navegación. El render jamás recibe cookies ni parámetros de visitas.
    const headers = new Headers({ host: url.host, 'user-agent': 'Twitterbot' });
    if (tipo === 'rsc') headers.set('rsc', '1');

    let respuesta = await this.resolver(new Request(url, { headers }));
    const location = respuesta.headers.get('Location');
    if (tipo === 'rsc' && respuesta.status === 307 && location) {
      const destino = new URL(location, url);
      if (destino.origin === url.origin && destino.pathname === url.pathname && destino.searchParams.has('_rsc')) {
        await respuesta.body?.cancel();
        respuesta = await this.resolver(new Request(destino, { headers }));
      }
    }

    const esRsc = respuesta.headers.get('Content-Type')?.startsWith('text/x-component');
    if (!respuesta.ok || !respuesta.body || respuesta.headers.has('Set-Cookie') || (tipo === 'rsc') !== !!esRsc) {
      await respuesta.body?.cancel();
      return null;
    }

    const bytes = await leerBytesLimitados(respuesta.body);
    if (!bytes) return null;
    const vigente = await versionPagina(this.env, pagina);
    if (vigente?.revision !== version.revision) return null;

    const cabeceras = new Headers(respuesta.headers);
    for (const nombre of ['content-encoding', 'content-length', 'etag', 'transfer-encoding']) cabeceras.delete(nombre);
    await this.env.FOTOS.put(clave, bytes, {
      customMetadata: {
        release: version.release,
        revision: String(version.revision),
        cabeceras: JSON.stringify([...cabeceras]),
      },
    });
    return version;
  }
}

type Trabajo = { version: Version; rutas: string[]; cursor: number; fallos: string[] };

export class PrerenderInventario extends DurableObject<CloudflareEnv> {
  private async versionActual(): Promise<Version> {
    return { release: this.env.VERSION_WEB.id, revision: await revisionPublica(this.env.DB) };
  }

  async programar() {
    const completa = await this.ctx.storage.get<Version>('completa');
    const actual = await this.versionActual();
    if (completa?.release === actual.release && completa.revision === actual.revision) return;
    if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now());
  }

  async alarm() {
    const version = await this.versionActual();
    let trabajo = await this.ctx.storage.get<Trabajo>('trabajo');
    if (trabajo?.version.release !== version.release || trabajo.version.revision !== version.revision) {
      const { results } = await this.env.DB.prepare(`
        SELECT slug FROM propiedades WHERE estado = 'PUBLICADA' AND baja_en IS NULL ORDER BY slug
      `).all<{ slug: string }>();
      trabajo = {
        version,
        rutas: [...CAMINOS_PUBLICOS, ...results.map(({ slug }) => `/propiedades/${slug}`)],
        cursor: 0,
        fallos: [],
      };
    }

    const lote = trabajo.rutas.slice(trabajo.cursor, trabajo.cursor + LOTE_PAGINAS);
    await Promise.all(lote.map(async (ruta) => {
      const pagina = caminoPrerender(ruta);
      if (!pagina) return;
      try {
        const render = this.env.RENDER_PUBLICO.getByName(pagina.camino);
        if (!await render.generar(pagina, 'html') || (!ruta.endsWith('.xml') && !ruta.endsWith('.txt') && !await render.generar(pagina, 'rsc'))) {
          trabajo.fallos.push(ruta);
        }
      } catch (error) {
        trabajo.fallos.push(ruta);
        console.error('Fallo en regeneración de página', ruta, error);
      }
    }));

    trabajo.cursor += lote.length;
    if (trabajo.cursor < trabajo.rutas.length) {
      await this.ctx.storage.put('trabajo', trabajo);
      await this.ctx.storage.setAlarm(Date.now() + 1_000);
    } else if (trabajo.fallos.length) {
      await this.ctx.storage.put('trabajo', { version, rutas: trabajo.fallos, cursor: 0, fallos: [] });
      await this.ctx.storage.setAlarm(Date.now() + 60_000);
    } else {
      await this.ctx.storage.put('completa', version);
      await this.ctx.storage.delete('trabajo');
    }
  }
}
