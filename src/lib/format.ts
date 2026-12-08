import type { Precio, ResumenStock } from '@/data/properties';

const entero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
const uf = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });

export function formatNumero(valor: number, decimales = 0): string {
  return new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(valor);
}

const metros = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });

/** Metros con hasta dos decimales y sin ceros de relleno: 12,5 m y no 12,50 m. */
export const formatMetros = (valor: number) => `${metros.format(valor)} m`;

/**
 * Una propiedad sin precio se guarda con `precio_valor = 0`: la columna es NOT
 * NULL y un 0 no es un monto posible, así que sirve de «todavía no hay valor»
 * sin tocar el esquema. No es lo mismo que gratis: no se muestra como $0 y no
 * entra en el filtro ni en el orden por precio.
 */
export const sinPrecio = (precio: Precio) => !(precio.valor > 0);

/** El texto que reemplaza al monto mientras no haya valor. */
export const PRECIO_A_CONSULTAR = 'Consultar';

/**
 * Un monto cualquiera, tal cual: gastos comunes, contribuciones, un total.
 * Un 0 acá es un 0 de verdad («sin gastos comunes»), no un dato que falta.
 */
export function formatMonto(valor: number, moneda: Precio['moneda'] = 'CLP'): string {
  return moneda === 'UF' ? `UF ${uf.format(valor)}` : `$${entero.format(valor)}`;
}

/** El precio de una propiedad, que sí puede estar «a consultar». */
export function formatPrecio(precio: Precio): string {
  if (sinPrecio(precio)) return PRECIO_A_CONSULTAR;
  return formatMonto(precio.valor, precio.moneda);
}

type PrecioConStock = {
  precio: Precio;
  stock?: Pick<ResumenStock, 'total' | 'disponibles'>;
};

export function precioEsDesde({ precio, stock }: PrecioConStock): boolean {
  if (sinPrecio(precio)) return false;
  // Si ya existe inventario, el mínimo de las unidades disponibles tiene prioridad.
  return stock?.total ? stock.disponibles > 0 : precio.desde === true;
}

export function formatPrecioPropiedad(propiedad: PrecioConStock): string {
  const monto = formatPrecio(propiedad.precio);
  return precioEsDesde(propiedad) ? `Desde ${monto}` : monto;
}

export function periodoPrecio(precio: Precio): string | null {
  // Sin monto no hay «/ mes» que agregar: diría «Consultar / mes».
  return precio.periodo === 'mes' && !sinPrecio(precio) ? '/ mes' : null;
}
