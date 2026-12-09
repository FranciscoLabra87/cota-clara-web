export type Operacion = 'venta' | 'arriendo';
export type TipoPropiedad = 'departamento' | 'casa' | 'oficina' | 'local' | 'kiosko';

/**
 * Los tipos comerciales publican solo la comuna: su valor está en la dirección,
 * y con ella a la vista otra corredora se cuelga del aviso.
 */
export const ubicacionPublicaSoloComuna = (tipo: string) => tipo === 'oficina' || tipo === 'local' || tipo === 'kiosko';

/**
 * El eje de los segmentos: una línea de trabajo y una página pública cada uno.
 * nuevo = Proyectos de inversión, usado = Retail, comercial = Comercial.
 * La columna de la base se llama `condicion` por historia, porque nació con
 * nuevo y usado; el segmento es lo que es, no la condición de la propiedad.
 */
export type Condicion = 'nuevo' | 'usado' | 'comercial';

export type Precio = {
  valor: number;
  moneda: 'UF' | 'CLP';
  periodo?: 'mes';
  /** Precio inicial informado, independiente del stock de unidades. */
  desde?: boolean;
};

export type Propiedad = {
  slug: string;
  titulo?: string;
  tipo: TipoPropiedad;
  operacion: Operacion;
  condicion: Condicion;
  comuna: string;
  sector: string;
  /** Coordenadas de la propiedad para uso interno del panel. */
  latitud?: number;
  longitud?: number;
  precio: Precio;
  dormitorios: number;
  banos: number;
  estacionamientos: number;
  bodegas: number;
  superficieUtil: number;
  superficieTotal: number;
  terreno?: number;
  /** Medidas del terreno en metros. Pueden venir las dos, una o ninguna. */
  frente?: number;
  fondo?: number;
  piso?: number;
  orientacion: string;
  anio: number;
  gastosComunes?: number;
  etiquetas: string[];
  resumen: string;
  descripcion: string[];
  caracteristicas: string[];
  destacada: boolean;
  publicada: string;
  /** Semilla y tono de la ilustración de reemplazo mientras no haya fotos reales. */
  ilustracion: { seed: number; tono: 'dia' | 'atardecer' };
  /** Fotos servidas desde R2 en /fotos/. Si existen, reemplazan a las ilustraciones. */
  imagenes?: string[];
  /** Texto alternativo de cada foto, en el mismo orden que `imagenes`. Puede venir vacío. */
  altImagenes?: string[];
  /** MP4 público servido por slug, sin exponer su clave privada de R2. */
  video?: string;
  /** Folleto público servido por slug desde el bucket privado. */
  folleto?: string;
  /** Resumen del stock, solo en los proyectos (condicion 'nuevo') que tienen unidades cargadas. */
  stock?: ResumenStock;
};

/** En qué está cada unidad de un proyecto. Solo 'disponible' y 'reservada' se muestran en el sitio. */
export type EstadoUnidad = 'disponible' | 'reservada' | 'vendida' | 'bloqueada';

export const estadosUnidad: { value: EstadoUnidad; label: string }[] = [
  { value: 'disponible', label: 'Disponible' },
  { value: 'reservada', label: 'Reservada' },
  { value: 'vendida', label: 'Vendida' },
  { value: 'bloqueada', label: 'Bloqueada' },
];

export const esEstadoUnidad = (valor: unknown): valor is EstadoUnidad =>
  typeof valor === 'string' && estadosUnidad.some((e) => e.value === valor);

export const nombreEstadoUnidad = (estado: EstadoUnidad) => estadosUnidad.find((e) => e.value === estado)?.label ?? estado;

/** El modelo de planta que se repite en varias unidades. */
export type Tipologia = {
  id: number;
  codigo: string;
  dormitorios: number;
  banos: number;
  superficieUtil: number;
  superficieTerraza: number;
  /** Plano servido desde R2, si se cargó. */
  plano?: string;
  orden: number;
};

/** Una tipología con lo que queda de ella en el proyecto. */
export type TipologiaConStock = Tipologia & { total: number; disponibles: number; desdeUF: number | null };

export type Unidad = {
  id: number;
  tipologiaId: number | null;
  numero: string;
  piso?: number;
  orientacion: string;
  superficieUtil: number;
  superficieTotal: number;
  precioUF: number;
  descuentoPct: number;
  estacionamientos: number;
  bodegas: number;
  estado: EstadoUnidad;
};

/**
 * Lo que el listado necesita saber del stock sin traerse las unidades: el
 * explorador filtra en el navegador, y los dormitorios de un proyecto son el
 * rango de sus tipologías, no el número de la propiedad.
 */
export type ResumenStock = {
  total: number;
  disponibles: number;
  /** Mínimo de las disponibles; null si no queda ninguna. */
  desdeUF: number | null;
  dormitoriosMin: number;
  dormitoriosMax: number;
  /** Los baños de la tipología que más tiene. */
  banosMax: number;
  superficieMin: number;
  superficieMax: number;
};

/**
 * `rango` ordena los tipos dentro de la vitrina y del listado, sin sacar a
 * ninguno de ninguna parte: un kiosko de 3 m² a UF 2 al mes es inventario
 * real, pero no es con lo que se abre el catálogo. Vivienda primero (rango 0),
 * después oficinas y locales (1) y al final los kioscos (2); dentro de cada
 * grupo el orden sigue siendo el de siempre. Sin esto, las 27 unidades
 * comerciales que entraron juntas copaban las primeras 24 tarjetas de
 * arriendo y los departamentos y casas quedaban detrás de «Ver más».
 */
export const tipos: { value: TipoPropiedad; label: string; rango?: number }[] = [
  { value: 'departamento', label: 'Departamento' },
  { value: 'casa', label: 'Casa' },
  { value: 'oficina', label: 'Oficina', rango: 1 },
  { value: 'local', label: 'Local', rango: 1 },
  { value: 'kiosko', label: 'Kiosko', rango: 2 },
];

/** Qué tan atrás va el tipo en la vitrina y en el listado: 0 es el frente. */
export const rangoTipo = (tipo: TipoPropiedad) => tipos.find((t) => t.value === tipo)?.rango ?? 0;

/**
 * Qué pide quien escribe desde la ficha de una propiedad. Se guarda tal cual
 * en `motivo`: el aviso, el panel y el CRM lo muestran sin traducir. Las
 * solicitudes de la ficha tienen variante `visita` por historia de la base.
 */
export const motivosFicha = ['Pedir información', 'Agendar una reunión'] as const;
export const MOTIVO_REUNION = motivosFicha[1];

/**
 * Las tres líneas de trabajo del inventario, cada una con su página pública.
 * `eyebrow` y `verTodos` son los textos de su vitrina en la portada: van acá
 * para que sumar una línea no obligue a tocar la portada.
 */
export const segmentos: Record<
  Condicion,
  {
    label: string;
    corto: string;
    href: string;
    lead: string;
    eyebrow: string;
    verTodos: string;
    /** Lo que se dice cuando la vitrina no alcanza a llenar la fila de tres. */
    invitacion: { titulo: string; texto: string };
  }
> = {
  nuevo: {
    label: 'Proyectos de inversión',
    corto: 'Nuevo',
    href: '/proyectos-de-inversion',
    lead: 'Proyectos nuevos para invertir o para vivir: departamentos y casas a estrenar.',
    eyebrow: 'Nuevos',
    verTodos: 'Ver todos los proyectos',
    invitacion: {
      titulo: 'Se suman proyectos todos los meses',
      texto: 'Trabajamos con inmobiliarias que no publican todo su stock. Cuéntanos qué buscas y te avisamos apenas entre.',
    },
  },
  usado: {
    label: 'Retail',
    corto: 'Usado',
    href: '/retail',
    lead: 'Propiedades usadas en venta y arriendo.',
    eyebrow: 'Usados',
    verTodos: 'Ver todas las propiedades usadas',
    invitacion: {
      titulo: '¿Buscas algo que no está acá?',
      texto: 'Dinos comuna, presupuesto y para cuándo. Revisamos el mercado y te mostramos lo que calza.',
    },
  },
  comercial: {
    label: 'Comercial',
    corto: 'Comercial',
    href: '/comercial',
    lead: 'Locales, oficinas y kioscos en arriendo y venta.',
    eyebrow: 'Comercial',
    verTodos: 'Ver todo el inventario comercial',
    invitacion: {
      titulo: '¿Necesitas un local o una oficina?',
      texto: 'Cuéntanos el rubro, los metros y la zona. Buscamos también fuera de lo publicado.',
    },
  },
};

/** Las líneas en el orden en que se muestran: menú, portada y panel. */
export const condiciones: Condicion[] = ['nuevo', 'usado', 'comercial'];

export const nombreTipo =(tipo: TipoPropiedad) => tipos.find((t) => t.value === tipo)?.label ?? tipo;

/**
 * Los títulos que llegan de un aviso ajeno vienen con espacios antes del
 * punto y dobles espacios («… (Entrega Inmediata) . Bono Pie 20%»). Se
 * limpian al mostrarlos y no en la base: lo guardado sigue siendo lo que
 * escribió quien cargó el aviso.
 */
const limpiarTitulo = (titulo: string) =>
  titulo
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();

export const tituloPropiedad = (p: Propiedad) =>
  p.titulo?.trim() ? limpiarTitulo(p.titulo) : `${nombreTipo(p.tipo)} · ${p.comuna}`;

/**
 * La ubicación que se muestra: sector y comuna, sin repetirse. Un sector como
 * «Santiago Centro», que ya nombra su comuna, daría «Santiago Centro,
 * Santiago». Nunca incluye la calle: el sector no la lleva.
 */
export function ubicacionTexto(p: Pick<Propiedad, 'sector' | 'comuna'>): string {
  const sector = p.sector.trim();
  const comuna = p.comuna.trim();
  if (!sector) return comuna;
  if (!comuna || sector.toLowerCase().includes(comuna.toLowerCase())) return sector;
  return `${sector}, ${comuna}`;
}

export const comunasDisponibles = (propiedades: Propiedad[]) =>
  [...new Set(propiedades.map((p) => p.comuna.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es-CL'));

// El inventario vive en D1, no acá: ver src/lib/propiedades.ts. Este archivo
// quedó solo con los tipos y los helpers de presentación, que usan tanto el
// sitio público como el panel.
