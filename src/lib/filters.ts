import type { Operacion, Precio, PropiedadResumen } from '@/data/properties';
import { formatPrecio } from './format';

export type OpcionPrecio = { value: string; label: string };

/** Conserva los enlaces existentes: UF para venta y CLP para arriendo. */
export const rangosPrecio: Record<Operacion, OpcionPrecio[]> = {
  venta: [
    { value: '8000', label: 'Hasta UF 8.000' },
    { value: '12000', label: 'Hasta UF 12.000' },
    { value: '20000', label: 'Hasta UF 20.000' },
  ],
  arriendo: [
    { value: '1000000', label: 'Hasta $1.000.000' },
    { value: '1500000', label: 'Hasta $1.500.000' },
    { value: '2000000', label: 'Hasta $2.000.000' },
  ],
};

const monedaPrincipal: Record<Operacion, Precio['moneda']> = { venta: 'UF', arriendo: 'CLP' };
const etiquetaTope = (moneda: Precio['moneda'], valor: number) => `Hasta ${formatPrecio({ moneda, valor })}`;
const etiquetaMoneda = (moneda: Precio['moneda']) => `Solo ${moneda === 'UF' ? 'UF' : 'pesos'} (sin límite)`;

/** Los topes de la segunda moneda salen de los precios publicados. */
export function opcionesPrecioDisponibles(propiedades: readonly Pick<PropiedadResumen, 'operacion' | 'precio'>[], operacion: Operacion): OpcionPrecio[] {
  const precios = propiedades.filter((p) => p.operacion === operacion).map((p) => p.precio);
  if (!precios.length) return rangosPrecio[operacion];

  const principal = monedaPrincipal[operacion];
  const monedas = new Set(precios.map((p) => p.moneda));
  const opciones: OpcionPrecio[] = [];

  for (const moneda of [principal, principal === 'UF' ? 'CLP' : 'UF'] as const) {
    if (!monedas.has(moneda)) continue;
    const valores = [...new Set(precios.filter((p) => p.moneda === moneda).map((p) => p.valor))].sort((a, b) => a - b);
    if (monedas.size > 1) opciones.push({ value: moneda, label: etiquetaMoneda(moneda) });

    if (moneda === principal) {
      opciones.push(...rangosPrecio[operacion]);
      const mayorTope = Math.max(...rangosPrecio[operacion].map((r) => Number(r.value)));
      const mayorPrecio = valores.at(-1) ?? 0;
      if (mayorPrecio > mayorTope) {
        opciones.push({ value: `${moneda}:${mayorPrecio}`, label: etiquetaTope(moneda, mayorPrecio) });
      }
    } else {
      const indices = [0, Math.floor((valores.length - 1) / 2), valores.length - 1];
      for (const valor of [...new Set(indices.map((i) => valores[i]))]) {
        opciones.push({ value: `${moneda}:${valor}`, label: etiquetaTope(moneda, valor) });
      }
    }
  }
  return opciones;
}

export type Filtros = {
  operacion: string;
  tipo: string;
  comuna: string;
  dormitorios: string;
  precio: string;
  orden: string;
};

export const filtrosVacios: Filtros = { operacion: '', tipo: '', comuna: '', dormitorios: '', precio: '', orden: 'recientes' };

function precioSeleccionado(precio: string, operacion: string): { moneda: Precio['moneda']; max?: number } | null {
  if ((operacion !== 'venta' && operacion !== 'arriendo') || !precio) return null;
  const partes = /^(?:(UF|CLP)(?::(.+))?|(.+))$/.exec(precio);
  if (!partes) return null;
  const [, codigo, valorExplicito, valorLegado] = partes;
  const moneda = codigo === 'UF' || codigo === 'CLP' ? codigo : monedaPrincipal[operacion];
  const max = valorExplicito ?? valorLegado;
  if (!max) return { moneda };
  if (!/^\d+(?:\.\d+)?$/.test(max)) return null;
  const numero = Number(max);
  return numero > 0 && numero <= Number.MAX_SAFE_INTEGER ? { moneda, max: numero } : null;
}

/** Etiqueta para búsquedas guardadas y para trasladar los filtros a Contacto. */
export function etiquetaPrecioFiltro(precio: string, operacion: string): string | null {
  const filtro = precioSeleccionado(precio, operacion);
  if (!filtro) return null;
  return filtro.max ? etiquetaTope(filtro.moneda, filtro.max) : etiquetaMoneda(filtro.moneda);
}

/** Los dormitorios con los que una propiedad entra en el filtro: los suyos, o los de la tipología más grande. */
export const dormitoriosTope = (p: Pick<PropiedadResumen, 'stock' | 'dormitorios'>) => (p.stock?.total ? p.stock.dormitoriosMax : p.dormitorios);

/** Los m² con los que se ordena: en un proyecto, los de la unidad disponible más grande. */
export const superficieTope = (p: Pick<PropiedadResumen, 'stock' | 'superficieUtil'>) =>
  p.stock?.disponibles && p.stock.superficieMax > 0 ? p.stock.superficieMax : p.superficieUtil;

type PropiedadFiltrable = Pick<PropiedadResumen, 'operacion' | 'tipo' | 'comuna' | 'precio' | 'dormitorios' | 'superficieUtil' | 'publicada' | 'stock'>;

export function filtrarPropiedades<T extends PropiedadFiltrable>(lista: readonly T[], f: Filtros): T[] {
  const precio = precioSeleccionado(f.precio, f.operacion);
  const resultado = lista.filter((p) => {
    if (f.operacion && p.operacion !== f.operacion) return false;
    if (f.tipo && p.tipo !== f.tipo) return false;
    if (f.comuna && p.comuna !== f.comuna) return false;
    // En un proyecto los dormitorios son el rango de sus tipologías, no el
    // número de la propiedad: basta que alguna tipología llegue al pedido.
    if (f.dormitorios && dormitoriosTope(p) < Number(f.dormitorios)) return false;
    if (precio && (p.precio.moneda !== precio.moneda || (precio.max && p.precio.valor > precio.max))) return false;
    return true;
  });
  const porMoneda = (a: T, b: T) => (a.precio.moneda === b.precio.moneda ? 0 : a.precio.moneda === 'UF' ? -1 : 1);
  switch (f.orden) {
    case 'precio-asc':
      return resultado.sort((a, b) => porMoneda(a, b) || a.precio.valor - b.precio.valor);
    case 'precio-desc':
      return resultado.sort((a, b) => porMoneda(a, b) || b.precio.valor - a.precio.valor);
    case 'superficie':
      return resultado.sort((a, b) => superficieTope(b) - superficieTope(a));
    default:
      return resultado.sort((a, b) => b.publicada.localeCompare(a.publicada));
  }
}
