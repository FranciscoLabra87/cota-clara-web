import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// Las páginas de inventario leen D1 en cada petición. La ficha comparte esa
// lectura con sus metadatos dentro de la misma petición, mediante React.cache.
// `buildCommand` es lo que OpenNext corre para generar el .next antes de
// empaquetar el Worker. Por defecto sería `npm run build`, que en este repo ya
// es `opennextjs-cloudflare build`: se llamaría a sí mismo para siempre. Acá
// se apunta directo a Next para cortar esa vuelta.
export default {
  ...defineCloudflareConfig({}),
  buildCommand: 'next build',
};
