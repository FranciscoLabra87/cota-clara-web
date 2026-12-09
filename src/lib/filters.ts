import { rangoTipo, type Operacion, type Precio, type Propiedad } from '@/data/properties';
import { sinPrecio } from '@/lib/format';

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
const formatoNumero = new Intl.NumberFormat('es-CL');
const textoPrecio = (moneda: Precio['moneda'], valor: number) =>
  moneda === 'UF' ? `UF ${formatoNumero.format(valor)}` : `$${formatoNumero.format(valor)}`;

/**
 * Sin operación elegida los topes salen de los precios publicados y siempre
 * dicen su moneda: un «Hasta 8.000» que a veces son UF y a veces pesos no se
 * entiende. Antes, en ese caso, el filtro de precio quedaba deshabilitado y
 * nadie sabía por qué.
 */
function opcionesDeTodo(propiedades: Propiedad[]): OpcionPrecio[] {
  const opciones: OpcionPrecio[] = [];
  for (const moneda of ['UF', 'CLP'] as const) {
    // Las que están «a consultar» no aportan topes: darían un «Hasta UF 0».
    const valores = [
      ...new Set(propiedades.filter((p) => p.precio.moneda === moneda && !sinPrecio(p.precio)).map((p) => p.precio.valor)),
    ].sort((a, b) => a - b);
    if (!valores.length) continue;
    opciones.push({ value: moneda, label: `Solo ${moneda === 'UF' ? 'UF' : 'pesos'} (sin límite)` });
    const ultimo = valores.length - 1;
    const indices = [Math.floor(ultimo / 3), Math.floor((ultimo * 2) / 3), ultimo];
    for (const valor of [...new Set(indices.map((i) => valores[i]))]) {
      opciones.push({ value: `${moneda}:${valor}`, label: `Hasta ${textoPrecio(moneda, valor)}` });
    }
  }
  return opciones;
}

/** Los topes de la segunda moneda salen de los precios publicados. */
export function opcionesPrecioDisponibles(propiedades: Propiedad[], operacion: Operacion | null): OpcionPrecio[] {
  if (!operacion) return opcionesDeTodo(propiedades);
  const precios = propiedades.filter((p) => p.operacion === operacion && !sinPrecio(p.precio)).map((p) => p.precio);
  if (!precios.length) return rangosPrecio[operacion];

  const principal = monedaPrincipal[operacion];
  const monedas = new Set(precios.map((p) => p.moneda));
  const opciones: OpcionPrecio[] = [];

  for (const moneda of [principal, principal === 'UF' ? 'CLP' : 'UF'] as const) {
    if (!monedas.has(moneda)) continue;
    const valores = [...new Set(precios.filter((p) => p.moneda === moneda).map((p) => p.valor))].sort((a, b) => a - b);
    if (monedas.size > 1) opciones.push({ value: moneda, label: `Solo ${moneda === 'UF' ? 'UF' : 'pesos'} (sin límite)` });

    if (moneda === principal) {
      opciones.push(...rangosPrecio[operacion]);
      const mayorTope = Math.max(...rangosPrecio[operacion].map((r) => Number(r.value)));
      const mayorPrecio = valores.at(-1) ?? 0;
      if (mayorPrecio > mayorTope) {
        opciones.push({ value: `${moneda}:${mayorPrecio}`, label: `Hasta ${textoPrecio(moneda, mayorPrecio)}` });
      }
    } else {
      const indices = [0, Math.floor((valores.length - 1) / 2), valores.length - 1];
      for (const valor of [...new Set(indices.map((i) => valores[i]))]) {
        opciones.push({ value: `${moneda}:${valor}`, label: `Hasta ${textoPrecio(moneda, valor)}` });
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
  banos: string;
  precio: string;
  orden: string;
};

/**
 * El orden con que abre el listado. No es «lo más nuevo»: ordenado por fecha,
 * la vitrina abría con los kioscos de 3 m² a UF 2 porque fueron los últimos
 * en cargarse. Primero las destacadas, después las que tienen foto, después
 * los tipos que no están relegados y recién ahí por fecha. Nada se esconde:
 * cambia el orden, no el conjunto.
 */
export const ORDEN_POR_DEFECTO = 'sugerido';

export const filtrosVacios: Filtros = {
  operacion: '',
  tipo: '',
  comuna: '',
  dormitorios: '',
  banos: '',
  precio: '',
  orden: ORDEN_POR_DEFECTO,
};

function precioSeleccionado(precio: string, operacion: string): { moneda: Precio['moneda']; max?: number } | null {
  if (!precio) return null;
  const partes = /^(?:(UF|CLP)(?::([1-9]\d*))?|([1-9]\d*))$/.exec(precio);
  if (!partes) return null;
  // Un número suelto («8000») viene de un enlace antiguo y su moneda es la de
  // la operación elegida. Sin operación no hay cómo saberla, así que se ignora.
  const moneda = (partes[1] || (operacion ? monedaPrincipal[operacion as Operacion] : '')) as Precio['moneda'] | '';
  if (!moneda) return null;
  const max = partes[2] || partes[3];
  if (!max) return { moneda };
  const numero = Number(max);
  return Number.isSafeInteger(numero) ? { moneda, max: numero } : null;
}

/** Los dormitorios con los que una propiedad entra en el filtro: los suyos, o los de la tipología más grande. */
export const dormitoriosTope = (p: Propiedad) => (p.stock?.total ? p.stock.dormitoriosMax : p.dormitorios);

/** Lo mismo con los baños: los suyos, o los de la tipología que más tiene. */
export const banosTope = (p: Propiedad) => (p.stock?.total ? p.stock.banosMax : p.banos);

/** Los m² con los que se ordena: en un proyecto, los de la unidad disponible más grande. */
export const superficieTope = (p: Propiedad) =>
  p.stock?.disponibles && p.stock.superficieMax > 0 ? p.stock.superficieMax : p.superficieUtil;

export function filtrarPropiedades(lista: Propiedad[], f: Filtros): Propiedad[] {
  const precio = precioSeleccionado(f.precio, f.operacion);
  const resultado = lista.filter((p) => {
    if (f.operacion && p.operacion !== f.operacion) return false;
    if (f.tipo && p.tipo !== f.tipo) return false;
    if (f.comuna && p.comuna !== f.comuna) return false;
    // En un proyecto los dormitorios son el rango de sus tipologías, no el
    // número de la propiedad: basta que alguna tipología llegue al pedido.
    if (f.dormitorios && dormitoriosTope(p) < Number(f.dormitorios)) return false;
    if (f.banos && banosTope(p) < Number(f.banos)) return false;
    // Una propiedad «a consultar» no tiene monto que comparar: queda fuera de
    // cualquier tope en vez de colarse como si valiera 0.
    if (precio && sinPrecio(p.precio)) return false;
    if (precio && (p.precio.moneda !== precio.moneda || (precio.max && p.precio.valor > precio.max))) return false;
    return true;
  });
  const porMoneda = (a: Propiedad, b: Propiedad) => (a.precio.moneda === b.precio.moneda ? 0 : a.precio.moneda === 'UF' ? -1 : 1);
  const porFecha = (a: Propiedad, b: Propiedad) => b.publicada.localeCompare(a.publicada);
  const conFoto = (p: Propiedad) => (p.imagenes?.length ? 1 : 0);
  // Las que no tienen precio van al final de los dos órdenes por precio, en vez
  // de abrir el listado como la más barata del catálogo.
  const porSinPrecio = (a: Propiedad, b: Propiedad) => Number(sinPrecio(a.precio)) - Number(sinPrecio(b.precio));
  switch (f.orden) {
    case 'precio-asc':
      return resultado.sort((a, b) => porSinPrecio(a, b) || porMoneda(a, b) || a.precio.valor - b.precio.valor);
    case 'precio-desc':
      return resultado.sort((a, b) => porSinPrecio(a, b) || porMoneda(a, b) || b.precio.valor - a.precio.valor);
    case 'superficie':
      return resultado.sort((a, b) => superficieTope(b) - superficieTope(a));
    case 'recientes':
      return resultado.sort(porFecha);
    default:
      // Ni un aviso sin foto ni un kiosko abren la vitrina, por nuevos que
      // sean; una destacada sí, la haya marcado el equipo como la haya marcado.
      return resultado.sort(
        (a, b) =>
          Number(b.destacada) - Number(a.destacada) ||
          conFoto(b) - conFoto(a) ||
          rangoTipo(a.tipo) - rangoTipo(b.tipo) ||
          porFecha(a, b),
      );
  }
}
