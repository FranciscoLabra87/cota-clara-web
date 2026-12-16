// Caché de borde para lo público del sitio.
//
// Todas las páginas públicas son `force-dynamic`, así que cada visita las
// renderiza de nuevo en el Worker: entre 25 y 120 ms de CPU, contra los 10 ms
// por pedido del plan gratis de Workers. El sitio funciona porque Cloudflare
// deja pasar la ráfaga cuando hay capacidad libre, pero con carga sostenida
// corta y devuelve error 1102 (503). Se midió el 8 de diciembre de 2026: 54
// pedidos cortados en 24 horas, todos en minutos con pedidos seguidos.
//
// El corte no es por página sino por script y sostenido: en las pruebas
// también cayó /acceso, que cuesta 10 ms y cabe de sobra. Paga el presupuesto
// que quemaron las otras. Por eso la salida no es optimizar una página, es
// dejar de renderizar: un pedido que sale de la caché de borde no ejecuta el
// render y no gasta CPU.
//
// Acá va solo la decisión, sin tocar la caché: qué se guarda, con qué llave y
// por cuánto. `worker.ts` la aplica. Separado para poder probarlo.

import { COOKIE_SESION } from './sesion';

// Un minuto. Es lo que tarda en verse en el sitio algo que se publica desde el
// panel; antes era inmediato. Se eligió corto a propósito: el ahorro de CPU ya
// está casi todo en el primer minuto de una ráfaga, que es cuando Cloudflare
// corta, y así nadie tiene que acordarse de purgar nada después de publicar.
export const TTL_PAGINA = 60;

// Las fotos ya salen de /fotos con `public, max-age=31536000, immutable`: su
// clave en R2 lleva timestamp y uuid, así que una foto nueva es otra dirección
// y nunca hay que invalidar. Se respeta esa cabecera tal cual.
const PAGINAS_EXACTAS = new Set([
  '/',
  '/propiedades',
  '/proyectos-de-inversion',
  '/retail',
  '/comercial',
  '/oficinas',
  '/distrito-nunoa',
  '/contacto',
  '/privacidad',
  '/propietarios',
  '/te-llamamos',
  '/requisitos',
  '/sitemap.xml',
  '/robots.txt',
]);

const PAGINAS_PREFIJO = ['/propiedades/', '/servicios/', '/requisitos/'];
const LISTADOS = new Set(['/propiedades', '/proyectos-de-inversion', '/retail', '/comercial', '/oficinas']);
const FILTROS_LISTADO = ['operacion', 'tipo', 'comuna', 'dormitorios', 'precio', 'orden'];

export type Politica = {
  /** Dirección con que se guarda, ya normalizada. */
  clave: string;
  /** Segundos en la caché compartida, o null para respetar la del origen. */
  ttl: number | null;
};

/**
 * Decide si el pedido puede salir de la caché de borde, y con qué llave.
 * Devuelve null cuando no (y entonces va derecho al render, como antes).
 */
export function politicaCache(request: Request): Politica | null {
  if (request.method !== 'GET') return null;

  const url = new URL(request.url);

  // Next pide el payload RSC a la misma dirección, con `?_rsc=` o con sus
  // cabeceras de router. Esa respuesta no es el HTML: si se mezclaran en la
  // misma entrada, la navegación del cliente recibiría la página equivocada.
  if (url.searchParams.has('_rsc')) return null;
  if (request.headers.get('rsc') || request.headers.get('next-router-prefetch')) return null;
  if (request.headers.get('next-router-state-tree')) return null;

  // Con sesión abierta el pedido es del equipo: no lee ni escribe la caché.
  // Las páginas públicas salen iguales con sesión y sin ella, pero así una
  // respuesta del panel no puede quedar guardada por un error de ruta.
  if ((request.headers.get('cookie') ?? '').includes(`${COOKIE_SESION}=`)) return null;

  const ruta = url.pathname;

  if (ruta.startsWith('/fotos/')) {
    // `?w=` es el único parámetro que lee la ruta de fotos, y cambia la
    // respuesta: va en la llave. Cualquier otro se descarta.
    const ancho = url.searchParams.get('w');
    return { clave: `${url.origin}${ruta}${ancho ? `?w=${ancho}` : ''}`, ttl: null };
  }

  const esPagina =
    PAGINAS_EXACTAS.has(ruta) ||
    PAGINAS_PREFIJO.some((prefijo) => ruta.startsWith(prefijo) && ruta.length > prefijo.length);
  if (!esPagina) return null;

  // Los filtros afectan el HTML inicial. Saltar la caché para las búsquedas
  // evita mezclar resultados y limita las entradas a las rutas base.
  if (LISTADOS.has(ruta) && FILTROS_LISTADO.some((filtro) => url.searchParams.has(filtro))) return null;

  // La atribución del broker y las campañas se resuelve en el navegador.
  return { clave: `${url.origin}${ruta}`, ttl: TTL_PAGINA };
}

/** Si la respuesta que devolvió el render se puede guardar. */
export function sePuedeGuardar(respuesta: Response): boolean {
  if (respuesta.status !== 200) return false;
  // Cache API rechaza guardar una respuesta con Set-Cookie, y con razón.
  if (respuesta.headers.has('set-cookie')) return false;
  return true;
}

/**
 * La copia que se guarda y se entrega. Para las páginas pisa el
 * `private, no-store` que pone Next por ser dinámicas: la política la decide
 * esta lista de rutas, no el framework. `max-age=0` deja la caché del
 * navegador fuera, así que el minuto de desfase es solo del borde.
 */
export function conPolitica(respuesta: Response, politica: Politica, estado: 'HIT' | 'MISS'): Response {
  const cabeceras = new Headers(respuesta.headers);
  if (politica.ttl !== null) {
    cabeceras.set('Cache-Control', `public, max-age=0, s-maxage=${politica.ttl}`);
  }
  // Next declara `Vary: rsc, next-router-…`, pero acá nunca entra un pedido
  // RSC: la llave queda sin variantes y el Vary solo confundiría el calce.
  cabeceras.delete('Vary');
  cabeceras.set('X-Cota-Cache', estado);
  return new Response(respuesta.body, {
    status: respuesta.status,
    statusText: respuesta.statusText,
    headers: cabeceras,
  });
}
