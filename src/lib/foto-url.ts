// Los anchos en que se sirve una foto, compartidos por el cargador de
// next/image (corre en el navegador) y por la ruta /fotos (corre en el Worker).
// Sin imports: los dos lados tienen que leer exactamente la misma lista.
//
// La lista es cerrada a propósito. Cada par (foto, ancho) nuevo es una
// transformación que Cloudflare cuenta aparte, así que nadie puede pedir
// anchos arbitrarios desde la URL y hacernos generar miles de variantes.

export const anchosFoto = [96, 160, 256, 384, 640, 828, 1080, 1440, 1920] as const;

export type AnchoFoto = (typeof anchosFoto)[number];

/** El ancho pedido en ?w=, o null si no viene o no está en la lista. */
export function anchoPedido(valor: string | null): AnchoFoto | null {
  if (!valor) return null;
  const numero = Number(valor);
  return (anchosFoto as readonly number[]).includes(numero) ? (numero as AnchoFoto) : null;
}

/** El ancho de la lista que cubre el pedido, sin quedarse corto. */
export function anchoQueCubre(ancho: number): AnchoFoto {
  return anchosFoto.find((a) => a >= ancho) ?? anchosFoto[anchosFoto.length - 1];
}

/**
 * Dónde se guarda en R2 la versión reducida. La clave original lleva un UUID
 * o un hash del contenido, así que el archivo nunca cambia bajo el mismo
 * nombre y la copia derivada tampoco queda vieja.
 */
export const claveDerivada = (clave: string, ancho: AnchoFoto) => `derivadas/${ancho}/${clave}.webp`;
