import type { MetadataRoute } from 'next';
import { resumenesPublicados, slugsPublicados } from '@/lib/propiedades';
import { comunasVenta, mismaComuna, MINIMO_PROPIEDADES_COMUNA } from '@/data/comunas';
import { servicios } from '@/data/services';
import { segmentos } from '@/data/properties';
import { catalogosPorOperacion, site } from '@/data/site';

// Lee el inventario de D1, así que se arma en cada petición.
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = site.url;
  const [propiedades, enVenta] = await Promise.all([slugsPublicados(), resumenesPublicados({ operacion: 'venta' })]);
  // Las páginas por comuna entran solo mientras tengan stock suficiente; con menos van con noindex.
  const comunas = comunasVenta.filter((c) => enVenta.filter((p) => mismaComuna(p.comuna, c.nombre)).length >= MINIMO_PROPIEDADES_COMUNA);

  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}${catalogosPorOperacion.arriendo}`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}${catalogosPorOperacion.venta}`, changeFrequency: 'daily', priority: 0.9 },
    ...comunas.map((c) => ({ url: `${base}${catalogosPorOperacion.venta}/${c.slug}`, changeFrequency: 'daily' as const, priority: 0.7 })),
    { url: `${base}/proyectos-de-inversion`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/vender-y-tasar`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${base}${segmentos.usado.href}`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/propiedades`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/contacto`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${base}/privacidad`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/terminos`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/cookies`, changeFrequency: 'yearly', priority: 0.3 },
    ...servicios.map((s) => ({ url: `${base}/servicios/${s.slug}`, changeFrequency: 'monthly' as const, priority: 0.8 })),
    { url: `${base}/servicios/tasaciones/las-condes`, changeFrequency: 'monthly', priority: 0.7 },
    ...propiedades.map((p) => ({ url: `${base}/propiedades/${p.slug}`, lastModified: p.publicada, changeFrequency: 'weekly' as const, priority: 0.7 })),
  ];
}
