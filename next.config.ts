import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

// ─── Cabeceras de seguridad ───
//
// Van acá y no en un middleware porque en Next 16 el middleware se llama
// proxy.ts y exige runtime Node, que OpenNext solo soporta de forma
// experimental y sin mantención oficial. No vale colgar el deploy de eso.
//
// La consecuencia es que no hay nonce por request: Next inyecta el payload RSC
// en scripts inline, así que script-src necesita 'unsafe-inline'. La CSP igual
// sirve para lo que más importa acá, que es bloquear scripts de terceros
// (salvo Turnstile y Cloudflare Web Analytics), iframes ajenos (salvo
// Turnstile y el mapa de Google) y envíos de formulario fuera del sitio.

// HSTS y upgrade-insecure-requests solo cuando se despliega de verdad. En
// localhost dejarían el origen pineado a https y romperían cualquier otro
// servidor local por http.
//
// WORKERS_CI=1 lo pone Cloudflare Workers Builds en cada build suyo, así que
// el sitio sale con HSTS sin que nadie tenga que acordarse de una variable en
// el panel. COTA_HSTS queda para forzarlo a mano desde otro lado.
const enProduccion = process.env.COTA_HSTS === '1' || process.env.WORKERS_CI === '1';

// React usa eval() en modo desarrollo para reconstruir stacks y para el Fast
// Refresh. Sin esto la consola se llena de errores al trabajar en local. En
// producción React nunca lo usa, así que el permiso no sale del build de dev.
const esDesarrollo = process.env.NODE_ENV !== 'production';
const evalDeDesarrollo = esDesarrollo ? " 'unsafe-eval'" : '';

// Slug antiguo → slug nuevo, para las fichas que nombraban la calle o la
// villa. La lista es fija y corta: va acá y no en la base porque las
// redirecciones se resuelven antes de llegar a Next, sin consultar D1.
const SLUGS_RENOMBRADOS: Record<string, string> = {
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
};

const TURNSTILE = 'https://challenges.cloudflare.com';

// Cloudflare Web Analytics: Cloudflare inyecta su beacon en cada página. El
// script sale de static.cloudflareinsights.com con una ruta que cambia de
// versión (/beacon.min.js/v…), así que va el host entero y no la ruta. Las
// mediciones se envían a /cdn-cgi/rum del mismo sitio ('self'), o a
// cloudflareinsights.com si algún día se pega el snippet a mano.
const ANALYTICS_SCRIPT = 'https://static.cloudflareinsights.com';
const ANALYTICS_ENVIO = 'https://cloudflareinsights.com';

const CSP_PAGINAS = [
  "default-src 'self'",
  // 'unsafe-inline': ver el comentario de arriba. Turnstile carga su widget.
  `script-src 'self' 'unsafe-inline'${evalDeDesarrollo} ${TURNSTILE} ${ANALYTICS_SCRIPT}`,
  // Los atributos style= que emite React caen acá.
  "style-src 'self' 'unsafe-inline'",
  // Las tipografías son locales (next/font/local), no hay CDN de fuentes.
  "font-src 'self'",
  // Las teselas del mapa se descargan solo cuando el usuario llega a esa sección.
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  `connect-src 'self' ${TURNSTILE} ${ANALYTICS_ENVIO}`,
  // Google: el mapa de la oficina en /contacto.
  `frame-src ${TURNSTILE} https://www.google.com`,
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "object-src 'none'",
  ...(enProduccion ? ['upgrade-insecure-requests'] : []),
].join('; ');

// Las respuestas de la API no cargan ni ejecutan nada.
const CSP_API = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; sandbox";

const comunes = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  ...(enProduccion
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Las fotos salen de R2 por /fotos, que no entiende el optimizador de Next.
  // El cargador propio le pide a esa ruta el ancho que hace falta y el Worker
  // lo genera con el binding IMAGES. Los dos tamaños van acotados a la misma
  // lista de foto-url.ts: cada ancho nuevo es una transformación que se cobra.
  images: {
    loader: 'custom',
    loaderFile: './src/lib/image-loader.ts',
    imageSizes: [96, 160, 256, 384],
    deviceSizes: [640, 828, 1080, 1440, 1920],
  },

  async redirects() {
    // Las fichas que nombraban la calle (o la villa) en su URL cambiaron de
    // slug, porque la dirección no se publica. Las direcciones viejas están
    // repartidas en WhatsApp, correos y portales: cada una lleva con un 301 a
    // la nueva en vez de caer en un 404. Ver db/migrations/20261201_sin_calles.sql.
    // `statusCode: 301` y no `permanent: true`: eso último responde 308, que
    // también es permanente, pero lo que leen los portales y lo que se pidió
    // acá es un 301 de toda la vida.
    return Object.entries(SLUGS_RENOMBRADOS).map(([antiguo, nuevo]) => ({
      source: `/propiedades/${antiguo}`,
      destination: `/propiedades/${nuevo}`,
      statusCode: 301 as const,
    }));
  },

  async headers() {
    return [
      {
        source: '/api/:ruta*',
        headers: [
          ...comunes,
          { key: 'Content-Security-Policy', value: CSP_API },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
          // Nada de la API debería quedar en una caché compartida.
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
      {
        // Todo menos la API, que ya quedó cubierta arriba; si no, saldrían dos
        // cabeceras Content-Security-Policy y manda la más restrictiva.
        source: '/:ruta((?!api/).*)',
        headers: [
          ...comunes,
          { key: 'Content-Security-Policy', value: CSP_PAGINAS },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;

// Deja los bindings de Cloudflare (D1) disponibles durante `next dev`, contra
// una base local en .wrangler/state. Sin esto, getCloudflareContext() falla al
// desarrollar.
initOpenNextCloudflareForDev();
