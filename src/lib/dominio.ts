// Import relativo: `worker.ts` también lo usa, fuera del alias de Next.
import { site } from '../data/site';

// El sitio responde en más de un host: el dominio público y la dirección
// `…workers.dev` que entrega Cloudflare. Solo el primero debe llegar a los
// buscadores; el otro es una copia que competiría con el dominio real.

const hostPublico = new URL(site.url).hostname.replace(/^www\./, '');
const hostCanonico = new URL(site.url).host;

/** ¿El host de la petición es el dominio público, con o sin `www`? */
export function esDominioPublico(host: string | null | undefined): boolean {
  if (!host) return false;
  const limpio = host.trim().toLowerCase().replace(/:\d+$/, '').replace(/^www\./, '');
  return limpio === hostPublico;
}

/**
 * Adónde mandar un pedido que llegó al dominio público por una puerta que no
 * es la canónica: sin `www` o por http. Devuelve la dirección en
 * `https://www.cotaclara.cl` con la misma ruta y los mismos parámetros, o null
 * si ya está bien o si no es el dominio público (`…workers.dev`, localhost).
 *
 * Sin esto Google eligió `https://cotaclara.cl/` como canónica de la portada
 * y dejó la de `www`, que es la del sitemap, como duplicada (15 de diciembre
 * de 2026).
 */
export function redireccionCanonica(url: string): string | null {
  const pedido = new URL(url);
  if (!esDominioPublico(pedido.host)) return null;
  if (pedido.protocol === 'https:' && pedido.host === hostCanonico) return null;
  return `https://${hostCanonico}${pedido.pathname}${pedido.search}`;
}
