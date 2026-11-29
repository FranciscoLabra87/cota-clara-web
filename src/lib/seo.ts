import { nombreTipo, type Propiedad, type PropiedadResumen } from '@/data/properties';
import { formatMetros, formatNumero, formatPrecio } from './format';

// Textos para buscadores armados solo con los datos de la ficha. Nada de lo
// que sale de acá agrega información que la propiedad no tenga registrada.

type Base = Pick<PropiedadResumen, 'tipo' | 'operacion' | 'condicion' | 'comuna' | 'sector' | 'dormitorios' | 'superficieUtil' | 'stock'>;

const plural = (n: number, singular: string, varios: string) => `${formatNumero(n)} ${n === 1 ? singular : varios}`;

const metros = (m2: number) => `${formatMetros(m2)}²`;

/** «Departamento nuevo», «Casas nuevas»: el adjetivo concuerda con el tipo. */
const NUEVO: Record<Base['tipo'], { uno: string; varios: string }> = {
  departamento: { uno: 'Departamento nuevo', varios: 'Departamentos nuevos' },
  casa: { uno: 'Casa nueva', varios: 'Casas nuevas' },
  oficina: { uno: 'Oficina nueva', varios: 'Oficinas nuevas' },
};

/** Corta en la última palabra que cabe y agrega «…». */
export function recortar(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  const espacio = corte.lastIndexOf(' ');
  return `${(espacio > max * 0.6 ? corte.slice(0, espacio) : corte).replace(/[\s,.;:·-]+$/, '')}…`;
}

/** «Departamento en venta en Viña del Mar»; en un proyecto, «Departamentos nuevos en venta en …». */
function encabezado(p: Base): string {
  const tipo = nombreTipo(p.tipo);
  if (p.condicion === 'nuevo') return `${NUEVO[p.tipo].varios} en ${p.operacion} en ${p.comuna}`;
  return `${tipo} en ${p.operacion} en ${p.comuna}`;
}

function dormitorios(p: Base): string | null {
  if (p.tipo === 'oficina') return null;
  const stock = p.stock?.total ? p.stock : null;
  if (stock && stock.dormitoriosMax > 0) {
    return stock.dormitoriosMin === stock.dormitoriosMax
      ? plural(stock.dormitoriosMax, 'dormitorio', 'dormitorios')
      : `de ${formatNumero(stock.dormitoriosMin)} a ${formatNumero(stock.dormitoriosMax)} dormitorios`;
  }
  return p.dormitorios > 0 ? plural(p.dormitorios, 'dormitorio', 'dormitorios') : null;
}

/**
 * El título de la ficha para buscadores, sin « · Cota Clara» (lo pone la plantilla del layout).
 * Los m² van porque sin ellos dos casas de la misma comuna y dormitorios quedan con el mismo título.
 */
export function tituloSeoPropiedad(p: Base): string {
  const partes = [dormitorios(p), !p.stock?.total && p.superficieUtil > 0 ? metros(p.superficieUtil) : null].filter(Boolean);
  return partes.length ? `${encabezado(p)}, ${partes.join(' y ')}` : encabezado(p);
}

/** Dormitorios, baños y superficie en una frase corta: «3 dormitorios, 2 baños y 79 m² útiles.» */
function datosBreves(p: Base & Pick<Propiedad, 'banos'>): string | null {
  const stock = p.stock?.total ? p.stock : null;
  const lista = [
    dormitorios(p),
    !stock && p.banos > 0 ? plural(p.banos, 'baño', 'baños') : null,
    !stock && p.superficieUtil > 0 ? `${metros(p.superficieUtil)} útiles` : null,
  ].filter((d): d is string => !!d);
  if (!lista.length) return null;
  const frase = lista.length > 1 ? `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}` : lista[0];
  return `${frase.charAt(0).toUpperCase()}${frase.slice(1)}.`;
}

/** Empieza con tipo, comuna y precio; sigue con los datos principales y el resumen del aviso. Máximo 160 caracteres. */
export function descripcionSeoPropiedad(p: Base & Pick<Propiedad, 'precio' | 'resumen' | 'banos'>): string {
  const lugar = p.sector ? `${p.comuna}, ${p.sector}` : p.comuna;
  const desde = p.stock?.disponibles ? 'desde ' : '';
  const mes = p.precio.periodo === 'mes' ? ' al mes' : '';
  const inicio = `${encabezado({ ...p, comuna: lugar })} por ${desde}${formatPrecio(p.precio)}${mes}.`;
  return recortar([inicio, datosBreves(p), p.resumen].filter(Boolean).join(' '), 160);
}

/** Texto alternativo de la foto de portada: «Departamento en venta en Viña del Mar, sector Gómez Carreño». */
export function altPropiedad(p: Pick<Base, 'tipo' | 'operacion' | 'condicion' | 'comuna' | 'sector'>): string {
  const base = `${p.condicion === 'nuevo' ? NUEVO[p.tipo].uno : nombreTipo(p.tipo)} en ${p.operacion} en ${p.comuna}`;
  return p.sector ? `${base}, sector ${p.sector}` : base;
}

/**
 * Los datos de la ficha en una frase, para el resumen de la ficha: tipo, operación, comuna, sector,
 * superficie, dormitorios, baños, estacionamientos y precio. Omite lo que no está registrado.
 */
export function resumenEnProsa(p: Base & Pick<Propiedad, 'precio' | 'banos' | 'estacionamientos'>): string {
  const lugar = p.sector ? `${p.comuna}, sector ${p.sector}` : p.comuna;
  const inicio = `${encabezado({ ...p, comuna: lugar })}`;
  const stock = p.stock?.total ? p.stock : null;
  const superficie = stock
    ? stock.superficieMax > 0
      ? stock.superficieMin === stock.superficieMax
        ? `de ${metros(stock.superficieMax)} útiles`
        : `de ${metros(stock.superficieMin)} a ${metros(stock.superficieMax)} útiles`
      : null
    : p.superficieUtil > 0
      ? `de ${metros(p.superficieUtil)} útiles`
      : null;
  const conteos = stock
    ? [dormitorios(p)]
    : [dormitorios(p), p.banos > 0 ? plural(p.banos, 'baño', 'baños') : null, p.estacionamientos > 0 ? plural(p.estacionamientos, 'estacionamiento', 'estacionamientos') : null];
  const lista = conteos.filter((c): c is string => !!c);
  const con = lista.length ? `con ${lista.length > 1 ? `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}` : lista[0]}` : null;
  const cuerpo = [inicio, superficie, con].filter(Boolean).join(', ');
  const desde = stock?.disponibles ? 'desde ' : '';
  const mes = p.precio.periodo === 'mes' ? ' al mes' : '';
  return `${cuerpo}. Precio: ${desde}${formatPrecio(p.precio)}${mes}.`;
}
