import { servicios } from '../data/services';

// La misma lista le permite a Next responder 301 y al Worker pasar de largo.
export const SLUGS_RENOMBRADOS = {
  '200819-varas-mena-san-miguel': 'arriendo-200819-departamento-san-miguel',
  '201517-departamental-macul': 'arriendo-201517-departamento-macul',
  '201525-cipres-cordillerano-la-florida': 'venta-201525-casa-la-florida',
  '201541-los-ciruelos-orientes-ovalle': 'venta-201541-casa-ovalle',
  '201543-los-jacaranda-ovalle': 'venta-201543-casa-ovalle',
  '201545-pedro-barrios-ovalle': 'venta-201545-casa-ovalle',
  '201604-galvarino-gallardo-providencia': 'venta-201604-departamento-providencia',
  '201700-jose-arrieta-penalolen': 'venta-201700-departamento-penalolen',
  '201704-vicuna-mackenna-metro-rodrigo-de-araya': 'venta-201704-departamento-san-joaquin-metro-rodrigo-de-araya',
  '201540-irma-alcayaga-cortes-ovalle': 'venta-201540-casa-ovalle',
  '202043-hermosa-casa-teniente-serrano-quilpue': 'venta-202043-casa-quilpue',
  '202057-departamento-mesa-de-aragon-vina': 'venta-202057-departamento-vina-del-mar',
  'arriendo-40911-departamento-san-miguel-curinanca': 'arriendo-40911-departamento-san-miguel',
  'arriendo-40490-casa-villa-macul': 'arriendo-40490-casa-macul',
  'arriendo-41124-departamento-la-florida-froilan-roa': 'arriendo-41124-departamento-la-florida-metro-mirador',
  'venta-38945-departamento-santiago-centro-carmen': 'venta-38945-departamento-santiago-centro',
} as const;

export const CAMINOS_INVENTARIO = [
  '/',
  '/propiedades',
  '/proyectos-de-inversion',
  '/retail',
  '/comercial',
  '/oficinas',
  '/distrito-nunoa',
  '/sitemap.xml',
] as const;

const CAMINOS_ESTATICOS = ['/contacto', '/privacidad', '/propietarios', '/te-llamamos', ...servicios.map(({ slug }) => `/servicios/${slug}`)];
export const CAMINOS_PUBLICOS = [...CAMINOS_INVENTARIO, ...CAMINOS_ESTATICOS] as const;

const inventario = new Set<string>(CAMINOS_INVENTARIO);
const estaticos = new Set(CAMINOS_ESTATICOS);
const FICHA = /^\/propiedades\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

export type CaminoPrerender = { camino: string; inventario: boolean; slug: string | null };
export type TipoPrerender = 'html' | 'rsc';
export type SeleccionPrerender = CaminoPrerender & { tipo: TipoPrerender | 'next' };

export function caminoPrerender(pathname: string): CaminoPrerender | null {
  if (inventario.has(pathname)) return { camino: pathname, inventario: true, slug: null };
  if (estaticos.has(pathname)) return { camino: pathname, inventario: false, slug: null };

  const slug = FICHA.exec(pathname)?.[1];
  if (!slug || Object.hasOwn(SLUGS_RENOMBRADOS, slug)) return null;
  return { camino: pathname, inventario: true, slug };
}

export function seleccionarPrerender(request: Request): SeleccionPrerender | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;

  const { pathname, searchParams } = new URL(request.url);
  const ruta = caminoPrerender(pathname);
  if (!ruta) {
    // Next también reconoce variantes RSC por extensión y conserva el 308
    // de los caminos públicos con slash final. Atiende el pedido tal cual.
    const variante =
      /^(\/.*)\.segments\/.*\.segment\.rsc$/.exec(pathname)?.[1] ??
      (pathname.endsWith('.rsc') ? pathname.slice(0, -4) || '/' : null) ??
      (pathname.endsWith('/') ? pathname.slice(0, -1) : null);
    const original = variante && caminoPrerender(variante);
    return original ? { ...original, tipo: 'next' } : null;
  }

  const { headers } = request;
  if (
    headers.has('next-router-prefetch') ||
    headers.has('next-router-segment-prefetch') ||
    headers.has('next-url') ||
    headers.has('next-hmr-refresh')
  ) return { ...ruta, tipo: 'next' };
  if (headers.get('rsc') === '1') return { ...ruta, tipo: 'rsc' };
  if (searchParams.has('_rsc') || headers.has('rsc')) return { ...ruta, tipo: 'next' };

  // Los filtros del catálogo y los parámetros de atribución se leen en el navegador.
  return { ...ruta, tipo: 'html' };
}

export function clavePrerender(camino: string, tipo: TipoPrerender): string {
  return `prerender/${tipo}${camino}`;
}
