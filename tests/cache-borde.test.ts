import { describe, expect, it } from 'vitest';
import { conPolitica, politicaCache, sePuedeGuardar, TTL_PAGINA } from '@/lib/cache-borde';

// La decisión de la caché de borde. El módulo es puro: se prueba con Request y
// Response armados a mano, sin tocar caches.default ni el render.

const pedido = (url: string, init?: RequestInit) => new Request(url, { method: 'GET', ...init });
const RAIZ = 'https://www.cotaclara.cl';

describe('politicaCache: qué se cachea', () => {
  it('cachea la portada, los listados, el contacto, la landing de propietarios y «Te llamamos»', () => {
    for (const ruta of ['/', '/propiedades', '/retail', '/comercial', '/oficinas', '/proyectos-de-inversion', '/contacto', '/propietarios', '/te-llamamos']) {
      const politica = politicaCache(pedido(RAIZ + ruta));
      expect(politica, ruta).not.toBeNull();
      expect(politica!.ttl, ruta).toBe(TTL_PAGINA);
    }
  });

  it('cachea las fichas y los servicios', () => {
    expect(politicaCache(pedido(`${RAIZ}/propiedades/venta-38945-departamento-santiago-centro`))).not.toBeNull();
    expect(politicaCache(pedido(`${RAIZ}/servicios/corretaje`))).not.toBeNull();
  });

  it('la landing de propietarios guarda una sola copia para todas las campañas', () => {
    const limpia = politicaCache(pedido(`${RAIZ}/propietarios`));
    const campana = politicaCache(pedido(`${RAIZ}/propietarios?utm_source=meta&utm_medium=paid&utm_campaign=duenos`));
    expect(campana!.clave).toBe(limpia!.clave);
  });

  it('cachea el formulario de requisitos una vez por propiedad, sin separar por campaña', () => {
    const general = politicaCache(pedido(`${RAIZ}/requisitos`));
    const macul = politicaCache(pedido(`${RAIZ}/requisitos/arriendo-201517-departamento-macul`));
    const maculMeta = politicaCache(pedido(`${RAIZ}/requisitos/arriendo-201517-departamento-macul?utm_source=meta&utm_campaign=x`));
    expect(general).not.toBeNull();
    expect(macul!.clave).not.toBe(general!.clave);
    expect(maculMeta!.clave).toBe(macul!.clave);
  });

  it('cachea el sitemap y el robots', () => {
    expect(politicaCache(pedido(`${RAIZ}/sitemap.xml`))).not.toBeNull();
    expect(politicaCache(pedido(`${RAIZ}/robots.txt`))).not.toBeNull();
  });

  it('deja las fotos con la política del origen', () => {
    const politica = politicaCache(pedido(`${RAIZ}/fotos/palma-fuentes/1/0-a.jpg?w=640`));
    expect(politica?.ttl).toBeNull();
    expect(politica?.clave).toBe(`${RAIZ}/fotos/palma-fuentes/1/0-a.jpg?w=640`);
  });
});

describe('politicaCache: qué no se cachea', () => {
  it('separa las búsquedas filtradas del HTML base de los listados', () => {
    expect(politicaCache(pedido(`${RAIZ}/propiedades?operacion=arriendo`))).toBeNull();
    expect(politicaCache(pedido(`${RAIZ}/oficinas?orden=precio`))).toBeNull();
    expect(politicaCache(pedido(`${RAIZ}/propiedades?utm_source=wsp`))?.clave).toBe(`${RAIZ}/propiedades`);
  });

  it('no cachea el panel, el acceso, la API ni el drive', () => {
    for (const ruta of ['/panel', '/panel/propiedades', '/acceso', '/api/contacto', '/api/visitas', '/drive/archivos/1']) {
      expect(politicaCache(pedido(RAIZ + ruta)), ruta).toBeNull();
    }
  });

  it('no cachea una ruta que no está en la lista', () => {
    expect(politicaCache(pedido(`${RAIZ}/lo-que-sea`))).toBeNull();
    expect(politicaCache(pedido(`${RAIZ}/propiedades/`))).toBeNull();
  });

  it('no cachea nada que no sea GET', () => {
    expect(politicaCache(new Request(`${RAIZ}/`, { method: 'POST' }))).toBeNull();
    expect(politicaCache(new Request(`${RAIZ}/`, { method: 'HEAD' }))).toBeNull();
  });

  it('no cachea el payload RSC, que no es el HTML', () => {
    expect(politicaCache(pedido(`${RAIZ}/comercial?_rsc=abc`))).toBeNull();
    expect(politicaCache(pedido(`${RAIZ}/comercial`, { headers: { rsc: '1' } }))).toBeNull();
    expect(politicaCache(pedido(`${RAIZ}/comercial`, { headers: { 'next-router-prefetch': '1' } }))).toBeNull();
    expect(politicaCache(pedido(`${RAIZ}/comercial`, { headers: { 'next-router-state-tree': '%5B%5D' } }))).toBeNull();
  });

  it('no cachea un pedido con sesión abierta', () => {
    const conSesion = pedido(`${RAIZ}/propiedades`, { headers: { cookie: 'cota_sesion=abc123' } });
    expect(politicaCache(conSesion)).toBeNull();
    // Otra cookie cualquiera no cambia nada.
    const otraCookie = pedido(`${RAIZ}/propiedades`, { headers: { cookie: 'algo=1' } });
    expect(politicaCache(otraCookie)).not.toBeNull();
  });
});

describe('politicaCache: la llave', () => {
  it('descarta la query de las páginas, así que el enlace del broker y los utm comparten entrada', () => {
    const base = politicaCache(pedido(`${RAIZ}/propiedades/oficina-arriendo-macul-62`));
    const conBroker = politicaCache(pedido(`${RAIZ}/propiedades/oficina-arriendo-macul-62?b=ABCD2345`));
    const conUtm = politicaCache(pedido(`${RAIZ}/propiedades/oficina-arriendo-macul-62?utm_source=wsp`));
    expect(conBroker!.clave).toBe(base!.clave);
    expect(conUtm!.clave).toBe(base!.clave);
  });

  it('separa las fotos por ancho y descarta el resto de la query', () => {
    const w640 = politicaCache(pedido(`${RAIZ}/fotos/a/b.jpg?w=640`))!.clave;
    const w1080 = politicaCache(pedido(`${RAIZ}/fotos/a/b.jpg?w=1080`))!.clave;
    const sucia = politicaCache(pedido(`${RAIZ}/fotos/a/b.jpg?w=640&x=1`))!.clave;
    expect(w640).not.toBe(w1080);
    expect(sucia).toBe(w640);
  });

  it('separa por host, porque la vista previa al compartir se arma con el host de la visita', () => {
    const www = politicaCache(pedido(`${RAIZ}/`))!.clave;
    const pelado = politicaCache(pedido('https://cotaclara.cl/'))!.clave;
    expect(www).not.toBe(pelado);
  });
});

describe('sePuedeGuardar', () => {
  it('guarda un 200 pelado', () => {
    expect(sePuedeGuardar(new Response('ok', { status: 200 }))).toBe(true);
  });

  it('no guarda redirecciones, 404 ni 500', () => {
    for (const status of [301, 302, 404, 500, 503]) {
      expect(sePuedeGuardar(new Response('x', { status })), String(status)).toBe(false);
    }
  });

  it('no guarda una respuesta que trae Set-Cookie', () => {
    const res = new Response('ok', { status: 200, headers: { 'set-cookie': 'cota_sesion=x' } });
    expect(sePuedeGuardar(res)).toBe(false);
  });
});

describe('conPolitica', () => {
  it('pisa el no-store que pone Next en las páginas dinámicas', () => {
    const delRender = new Response('<html>', {
      status: 200,
      headers: {
        'cache-control': 'private, no-cache, no-store, max-age=0, must-revalidate',
        vary: 'rsc, next-router-state-tree',
      },
    });
    const salida = conPolitica(delRender, { clave: `${RAIZ}/`, ttl: TTL_PAGINA }, 'MISS');
    expect(salida.headers.get('cache-control')).toBe(`public, max-age=0, s-maxage=${TTL_PAGINA}`);
    expect(salida.headers.has('vary')).toBe(false);
    expect(salida.headers.get('x-cota-cache')).toBe('MISS');
  });

  it('respeta la cabecera de las fotos, que ya son inmutables', () => {
    const foto = new Response('bytes', {
      status: 200,
      headers: { 'cache-control': 'public, max-age=31536000, immutable' },
    });
    const salida = conPolitica(foto, { clave: `${RAIZ}/fotos/a/b.jpg`, ttl: null }, 'HIT');
    expect(salida.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(salida.headers.get('x-cota-cache')).toBe('HIT');
  });

  it('conserva el estado, el cuerpo y las cabeceras de seguridad', async () => {
    const delRender = new Response('<html>hola</html>', {
      status: 200,
      headers: { 'content-security-policy': "default-src 'self'", 'content-type': 'text/html' },
    });
    const salida = conPolitica(delRender, { clave: `${RAIZ}/`, ttl: TTL_PAGINA }, 'MISS');
    expect(salida.status).toBe(200);
    expect(salida.headers.get('content-security-policy')).toBe("default-src 'self'");
    expect(await salida.text()).toBe('<html>hola</html>');
  });
});
