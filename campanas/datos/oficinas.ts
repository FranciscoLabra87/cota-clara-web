/**
 * Especial Oficinas: un reel por cada oficina publicada que tiene fotos.
 *
 * Todo sale del aviso publicado en www.cotaclara.cl (D1, 9 de diciembre de
 * 2026): metros, baños, precio, gastos comunes y la descripción. Los rótulos
 * de las fotos son el texto alternativo de cada una, acortado. Las fotos sin
 * texto alternativo van sin rótulo, salvo las que se ven sin lugar a duda
 * (un baño, la piscina). Nada se inventa.
 *
 * Regla de la casa: solo la comuna. Nunca la calle, el número ni el edificio.
 * CC-64 y CC-71 no están porque no tienen fotos reales.
 */

export type Foto = { archivo: string; rotulo?: string };

export type Oficina = {
  id: number;
  comuna: string;
  /** m² útiles. */
  m2: number;
  precio: { valor: number; moneda: 'UF' | 'CLP' };
  /** Gastos comunes en pesos, tal como los publica el aviso. */
  gastosComunes?: number;
  banos?: number;
  /** Lo que dice la descripción del aviso, en palabras cortas. */
  rasgos: string[];
  portada: Foto;
  recorrido: Foto[];
};

export const especial = {
  rotulo: 'Especial Oficinas · Arriendo',
  llamado: 'Agenda una visita',
  cuerpo: 'Escríbenos por WhatsApp al +56 9 4001 2319 o entra a cotaclara.cl/oficinas',
  boton: 'Pide información',
  nota: 'Valores sujetos a disponibilidad.',
  eslogan: 'El valor de saber.',
  sitio: 'www.cotaclara.cl',
};

const f = (id: number, n: number, rotulo?: string): Foto => ({
  archivo: `CC-${id}-${String(n).padStart(2, '0')}.jpg`,
  ...(rotulo ? { rotulo } : {}),
});

export const oficinas: Oficina[] = [
  {
    id: 73, comuna: 'Santiago', m2: 243, precio: { valor: 40, moneda: 'UF' }, gastosComunes: 400000,
    rasgos: ['Recintos amplios', 'Ventanales', 'Kitchenette'],
    portada: f(73, 1, 'Sala amplia con ventanales'),
    recorrido: [f(73, 2, 'Recinto con ventana al fondo'), f(73, 3, 'Área interior'), f(73, 4, 'Kitchenette')],
  },
  {
    id: 67, comuna: 'Santiago', m2: 100, precio: { valor: 695000, moneda: 'CLP' }, gastosComunes: 180000, banos: 2,
    rasgos: ['Tres privados', 'Kitchenette', 'Dos baños'],
    portada: f(67, 1, 'Área de trabajo con divisiones de vidrio'),
    recorrido: [f(67, 2, 'Privado con escritorio'), f(67, 3, 'Recepción'), f(67, 4, 'Baño')],
  },
  {
    id: 70, comuna: 'Santiago', m2: 88, precio: { valor: 18, moneda: 'UF' }, gastosComunes: 165000, banos: 2,
    rasgos: ['Divisiones de vidrio', 'Kitchenette', 'Dos baños'],
    portada: f(70, 1, 'Divisiones de vidrio'),
    recorrido: [f(70, 2, 'Recinto con piso de madera'), f(70, 3, 'Kitchenette')],
  },
  {
    id: 72, comuna: 'Santiago', m2: 88, precio: { valor: 17, moneda: 'UF' }, gastosComunes: 160000, banos: 2,
    rasgos: ['Cuatro privados', 'Kitchenette', 'Dos baños'],
    portada: f(72, 1, 'Privados con divisiones de vidrio'),
    recorrido: [f(72, 2, 'Privado con luz natural'), f(72, 3, 'Baño'), f(72, 4, 'Kitchenette')],
  },
  {
    id: 11, comuna: 'Santiago', m2: 30, precio: { valor: 250000, moneda: 'CLP' }, banos: 1,
    rasgos: ['Recepción independiente', 'Dos privados', 'Piso flotante', 'Acceso controlado'],
    portada: f(11, 1),
    recorrido: [f(11, 3), f(11, 6), f(11, 4), f(11, 5, 'Baño')],
  },
  {
    id: 68, comuna: 'Providencia', m2: 110, precio: { valor: 28, moneda: 'UF' }, gastosComunes: 315000,
    rasgos: ['Área principal amplia', 'Recintos con ventanas'],
    portada: f(68, 1, 'Área principal'),
    recorrido: [f(68, 2, 'Recinto con ventanal'), f(68, 3, 'Recinto con ventanas'), f(68, 4, 'Área de cocina')],
  },
  {
    id: 53, comuna: 'Providencia', m2: 28, precio: { valor: 280000, moneda: 'CLP' }, gastosComunes: 60000, banos: 1,
    rasgos: ['Un privado', 'Baño privado', 'Piso flotante', 'Vista a patio interior'],
    portada: f(53, 1, 'Ventanal hacia patio interior'),
    recorrido: [f(53, 2), f(53, 4), f(53, 5)],
  },
  {
    id: 52, comuna: 'Providencia', m2: 22, precio: { valor: 8.17, moneda: 'UF' }, banos: 1,
    rasgos: ['Un privado', 'Baño privado', 'Balcón', 'Gran ventanal'],
    portada: f(52, 3),
    recorrido: [f(52, 1), f(52, 2), f(52, 5, 'Baño privado'), f(52, 6, 'Piscina')],
  },
  {
    id: 61, comuna: 'Las Condes', m2: 112.7, precio: { valor: 27, moneda: 'UF' }, gastosComunes: 600000,
    rasgos: ['Planta adaptable', 'Baños compartidos en el piso'],
    portada: f(61, 1, 'Sala principal'),
    recorrido: [f(61, 2, 'Recinto interior'), f(61, 3, 'Pasillo interior')],
  },
  {
    id: 69, comuna: 'Macul', m2: 18.9, precio: { valor: 8, moneda: 'UF' }, banos: 1,
    rasgos: ['Ambiente de trabajo', 'Ventanas', 'Baño'],
    portada: f(69, 1, 'Interior con ventanas'),
    recorrido: [f(69, 2, 'Pasillo'), f(69, 3, 'Baño')],
  },
  {
    id: 63, comuna: 'Macul', m2: 12.4, precio: { valor: 7, moneda: 'UF' }, banos: 1,
    rasgos: ['Ventanales', 'Baño privado'],
    portada: f(63, 1, 'Interior con dos ventanas'),
    recorrido: [f(63, 2, 'Vista hacia el acceso'), f(63, 3, 'Baño privado')],
  },
  {
    id: 62, comuna: 'Macul', m2: 8.4, precio: { valor: 5.87, moneda: 'UF' }, banos: 1,
    rasgos: ['Oficina privada', 'Ventana', 'Baño independiente'],
    portada: f(62, 1, 'Interior con ventana'),
    recorrido: [f(62, 2, 'Vista desde la ventana'), f(62, 3, 'Baño privado')],
  },
  {
    id: 66, comuna: 'Viña del Mar', m2: 61.3, precio: { valor: 25, moneda: 'UF' }, gastosComunes: 402000, banos: 1,
    rasgos: ['Recepción', 'Cuatro privados', 'Kitchenette', 'Baño privado'],
    portada: f(66, 1, 'Recinto con amplios ventanales'),
    recorrido: [f(66, 2, 'Privado con vista al exterior'), f(66, 3, 'Kitchenette')],
  },
  {
    id: 65, comuna: 'Viña del Mar', m2: 46.8, precio: { valor: 21, moneda: 'UF' }, gastosComunes: 307000, banos: 1,
    rasgos: ['Tres privados', 'Área abierta', 'Divisiones de vidrio', 'Kitchenette'],
    portada: f(65, 1, 'Área abierta con ventanal'),
    recorrido: [f(65, 2, 'Privado con divisiones de vidrio'), f(65, 3, 'Kitchenette')],
  },
];
