import { anchoQueCubre } from './foto-url';

// Cargador propio de next/image (images.loader en next.config.ts).
//
// Antes todas las fotos iban con `unoptimized`: el navegador recibía el
// original de R2 para cualquier hueco, así que una miniatura de 80 px bajaba
// una foto de 800 px y una tarjeta de 400 px una de 1200. Acá se le pide a
// /fotos el ancho que de verdad hace falta y el Worker lo genera una sola vez.
//
// Las imágenes que no salen de R2 (los logos de inmobiliarias, el og.png) no
// pasan por el transformador: se devuelven tal cual.

export default function cargadorDeFoto({ src, width }: { src: string; width: number; quality?: number }) {
  if (!src.startsWith('/fotos/')) return src;
  return `${src}?w=${anchoQueCubre(width)}`;
}
