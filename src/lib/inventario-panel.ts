// El tablero de propiedades del panel: qué vistas tiene, cómo se filtra y qué
// le falta a cada aviso. Es puro, sin Next ni base: lo usan igual la página
// (para leer los filtros de la URL) y el tablero, que corre en el navegador.

import {
  condiciones,
  nombreTipo,
  tipos,
  tituloPropiedad,
  ubicacionPublicaSoloComuna,
  type Condicion,
  type Operacion,
  type TipoPropiedad,
} from '@/data/properties';
import { banosTope, dormitoriosTope } from './filters';
import type { PropiedadAdmin } from './propiedades';
import type { Visitas } from './visitas';

export type Vista = 'activas' | 'publicadas' | 'borradores' | 'completar' | 'bajas';
export type Orden = 'recientes' | 'visitas' | 'comuna';

export const vistas: { value: Vista; label: string }[] = [
  { value: 'activas', label: 'Activas' },
  { value: 'publicadas', label: 'Publicadas' },
  { value: 'borradores', label: 'Borradores' },
  { value: 'completar', label: 'Por completar' },
  { value: 'bajas', label: 'De baja' },
];

export const ordenes: { value: Orden; label: string }[] = [
  { value: 'recientes', label: 'Más recientes' },
  { value: 'visitas', label: 'Más visitadas (7 días)' },
  { value: 'comuna', label: 'Comuna (A–Z)' },
];

export type FiltrosInventario = {
  vista: Vista;
  linea: Condicion | '';
  operacion: Operacion | '';
  tipo: TipoPropiedad | '';
  comuna: string;
  /** Mínimos, como en el listado público: '2' es «2 o más». Vacío, indiferente. */
  dormitorios: string;
  banos: string;
  destacadas: boolean;
  q: string;
  orden: Orden;
};

/** Los mínimos que ofrecen los selectores de dormitorios y baños. */
export const minimosDormitorios = ['1', '2', '3', '4'];
export const minimosBanos = ['1', '2', '3'];

export const filtrosInventarioVacios: FiltrosInventario = {
  vista: 'activas',
  linea: '',
  operacion: '',
  tipo: '',
  comuna: '',
  dormitorios: '',
  banos: '',
  destacadas: false,
  q: '',
  orden: 'recientes',
};

/** Si hay algún filtro puesto además de la vista (que es la pestaña, no un filtro). */
export const hayFiltrosInventario = (filtros: FiltrosInventario) => filtrosInventarioAUrl({ ...filtros, vista: 'activas' }) !== '';

/** Lo que le falta a un aviso para verse completo. No impide publicarlo. */
export type Pendiente = 'fotos' | 'ubicacion';

export const textoPendiente: Record<Pendiente, string> = {
  fotos: 'Sin fotos',
  ubicacion: 'Ficha PDF sin mapa',
};

export function pendientesDe(p: PropiedadAdmin): Pendiente[] {
  const faltan: Pendiente[] = [];
  if (p.fotosTotal === 0) faltan.push('fotos');
  // Las coordenadas ya no se publican: solo dibujan el mapa de la ficha en PDF.
  // Las oficinas, los locales y los kioscos se cargan sin ellas a propósito,
  // así que no se marcan como pendientes.
  if (!ubicacionPublicaSoloComuna(p.tipo) && (p.latitud === undefined || p.longitud === undefined)) faltan.push('ubicacion');
  return faltan;
}

function enVista(p: PropiedadAdmin, vista: Vista): boolean {
  if (vista === 'bajas') return Boolean(p.bajaEn);
  if (p.bajaEn) return false;
  if (vista === 'publicadas') return p.estado === 'PUBLICADA';
  if (vista === 'borradores') return p.estado === 'BORRADOR';
  if (vista === 'completar') return pendientesDe(p).length > 0;
  return true;
}

export function contarVistas(propiedades: PropiedadAdmin[]): Record<Vista, number> {
  const cuenta = { activas: 0, publicadas: 0, borradores: 0, completar: 0, bajas: 0 };
  for (const p of propiedades) for (const { value } of vistas) if (enVista(p, value)) cuenta[value] += 1;
  return cuenta;
}

/** Cuántas hay de cada línea dentro de la vista elegida, para los chips. */
export function contarLineas(propiedades: PropiedadAdmin[], vista: Vista): Record<Condicion, number> {
  const cuenta = { nuevo: 0, usado: 0, comercial: 0 };
  for (const p of propiedades) if (enVista(p, vista)) cuenta[p.condicion] += 1;
  return cuenta;
}

/** Cuántas hay de cada tipo dentro de la vista elegida, para el selector. */
export function contarTipos(propiedades: PropiedadAdmin[], vista: Vista): Record<TipoPropiedad, number> {
  const cuenta = Object.fromEntries(tipos.map((t) => [t.value, 0])) as Record<TipoPropiedad, number>;
  for (const p of propiedades) if (enVista(p, vista)) cuenta[p.tipo] = (cuenta[p.tipo] ?? 0) + 1;
  return cuenta;
}

/** Las comunas con alguna propiedad en la vista elegida, de la A a la Z y con su cuenta. */
export function comunasEnVista(propiedades: PropiedadAdmin[], vista: Vista): { comuna: string; cuenta: number }[] {
  const cuenta = new Map<string, number>();
  for (const p of propiedades) {
    const comuna = p.comuna.trim();
    if (comuna && enVista(p, vista)) cuenta.set(comuna, (cuenta.get(comuna) ?? 0) + 1);
  }
  return [...cuenta].map(([comuna, n]) => ({ comuna, cuenta: n })).sort((a, b) => a.comuna.localeCompare(b.comuna, 'es'));
}

const plano = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

function calzaBusqueda(p: PropiedadAdmin, q: string): boolean {
  const buscado = plano(q).replace(/^#/, '');
  if (!buscado) return true;
  if (/^\d+$/.test(buscado) && String(p.id) === buscado) return true;
  const texto = plano([tituloPropiedad(p), nombreTipo(p.tipo), p.comuna, p.sector, p.slug, `#${p.id}`].join(' '));
  return buscado.split(/\s+/).every((palabra) => texto.includes(palabra));
}

export function filtrarInventario(
  propiedades: PropiedadAdmin[],
  filtros: FiltrosInventario,
  visitas: Record<number, Visitas> = {},
): PropiedadAdmin[] {
  const lista = propiedades.filter(
    (p) =>
      enVista(p, filtros.vista) &&
      (!filtros.linea || p.condicion === filtros.linea) &&
      (!filtros.operacion || p.operacion === filtros.operacion) &&
      (!filtros.tipo || p.tipo === filtros.tipo) &&
      (!filtros.comuna || plano(p.comuna) === plano(filtros.comuna)) &&
      // En un proyecto cuentan las tipologías, igual que en el listado público.
      (!filtros.dormitorios || dormitoriosTope(p) >= Number(filtros.dormitorios)) &&
      (!filtros.banos || banosTope(p) >= Number(filtros.banos)) &&
      (!filtros.destacadas || p.destacada) &&
      calzaBusqueda(p, filtros.q),
  );
  const porId = (a: PropiedadAdmin, b: PropiedadAdmin) => b.id - a.id;
  if (filtros.orden === 'visitas') {
    const semana = (p: PropiedadAdmin) => visitas[p.id]?.semana ?? 0;
    const total = (p: PropiedadAdmin) => visitas[p.id]?.total ?? 0;
    return lista.sort((a, b) => semana(b) - semana(a) || total(b) - total(a) || porId(a, b));
  }
  if (filtros.orden === 'comuna') {
    return lista.sort((a, b) => a.comuna.localeCompare(b.comuna, 'es') || tituloPropiedad(a).localeCompare(tituloPropiedad(b), 'es'));
  }
  return lista.sort(porId);
}

type Busqueda = Record<string, string | string[] | undefined>;

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

/** Los filtros que vienen en la URL. Lo que no se reconoce queda en su valor por defecto. */
export function filtrosInventarioDesdeUrl(busqueda: Busqueda): FiltrosInventario {
  const vista = uno(busqueda.vista);
  const linea = uno(busqueda.linea);
  const operacion = uno(busqueda.operacion);
  const tipo = uno(busqueda.tipo);
  const dormitorios = uno(busqueda.dormitorios);
  const banos = uno(busqueda.banos);
  const orden = uno(busqueda.orden);
  return {
    vista: vistas.some((v) => v.value === vista) ? (vista as Vista) : 'activas',
    linea: (condiciones as string[]).includes(linea) ? (linea as Condicion) : '',
    operacion: operacion === 'venta' || operacion === 'arriendo' ? operacion : '',
    tipo: tipos.some((t) => t.value === tipo) ? (tipo as TipoPropiedad) : '',
    comuna: uno(busqueda.comuna).trim().slice(0, 60),
    dormitorios: minimosDormitorios.includes(dormitorios) ? dormitorios : '',
    banos: minimosBanos.includes(banos) ? banos : '',
    destacadas: uno(busqueda.destacadas) === '1',
    q: uno(busqueda.q).slice(0, 80),
    orden: ordenes.some((o) => o.value === orden) ? (orden as Orden) : 'recientes',
  };
}

/** La query de la URL, sin los valores por defecto. Vacía si no hay filtros. */
export function filtrosInventarioAUrl(filtros: FiltrosInventario): string {
  const params = new URLSearchParams();
  for (const clave of ['vista', 'linea', 'operacion', 'tipo', 'comuna', 'dormitorios', 'banos', 'q', 'orden'] as const) {
    const valor = filtros[clave].trim();
    if (valor && valor !== filtrosInventarioVacios[clave]) params.set(clave, valor);
  }
  if (filtros.destacadas) params.set('destacadas', '1');
  return params.toString();
}
