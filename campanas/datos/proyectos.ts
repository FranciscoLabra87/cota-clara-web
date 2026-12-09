/**
 * Datos de los proyectos foco de la campaña de inversión.
 *
 * Es la única fuente: las piezas gráficas, el video y los textos de Meta leen
 * de acá. Cambiar un precio o un beneficio acá cambia las 54 piezas.
 *
 * Regla: todo campo marcado `verificado` sale del brochure oficial. Los que
 * están en `comercial` vienen del equipo de Cota Clara y hay que confirmarlos
 * por escrito antes de publicar. Nada se inventa.
 */

export type Formato = '1080x1080' | '1080x1350' | '1080x1920';

export const formatos: Record<Formato, { ancho: number; alto: number; nombre: string }> = {
  '1080x1080': { ancho: 1080, alto: 1080, nombre: 'Feed cuadrado' },
  '1080x1350': { ancho: 1080, alto: 1350, nombre: 'Feed vertical' },
  '1080x1920': { ancho: 1080, alto: 1920, nombre: 'Reels e historias' },
};

/** Zonas que tapa la interfaz de Meta, en px del lienzo de 1080 de ancho. */
export const zonasSeguras: Record<Formato, { arriba: number; abajo: number }> = {
  '1080x1080': { arriba: 0, abajo: 0 },
  '1080x1350': { arriba: 80, abajo: 80 },
  '1080x1920': { arriba: 250, abajo: 340 },
};

export type PiezaId =
  | 'impacto'
  | 'beneficios'
  | 'arquitectura'
  | 'ubicacion'
  | 'inversion'
  | 'conversion';

export const piezas: { id: PiezaId; numero: string; nombre: string; proposito: string }[] = [
  { id: 'impacto', numero: '01', nombre: 'Impacto', proposito: 'Fachada y precio desde' },
  { id: 'beneficios', numero: '02', nombre: 'Beneficios', proposito: 'Bono pie, entrega y beneficios' },
  { id: 'arquitectura', numero: '03', nombre: 'Arquitectura', proposito: 'Interiores y espacios comunes' },
  { id: 'ubicacion', numero: '04', nombre: 'Ubicación', proposito: 'Entorno, conectividad y servicios' },
  { id: 'inversion', numero: '05', nombre: 'Inversión', proposito: 'Argumento patrimonial' },
  { id: 'conversion', numero: '06', nombre: 'Conversión', proposito: 'Invitación a pedir información' },
];

export type Tipologia = {
  codigo: string;
  descripcion: string;
  /** m² útiles. */
  util: number;
  /** m² de terraza. Ausente cuando la tipología no la declara. */
  terraza?: number;
  /** m² totales, tal como los publica el brochure. */
  total: number;
};

export type Beneficio = {
  rotulo: string;
  valor: string;
  /** Nota al pie obligatoria cuando el beneficio tiene condiciones. */
  nota?: string;
};

export type Imagen = {
  archivo: string;
  alt: string;
  /** Ancho y alto reales del original, para no escalar más allá de lo decente. */
  ancho: number;
  alto: number;
};

/** El texto de las seis piezas. Se escribe por proyecto, no se genera. */
export type CopyPiezas = {
  impacto: { rotulo: string; titular: string; bajada: string; dato: string; capsulas: string[]; foto?: string };
  beneficios: { rotulo: string; titular: string; foto?: string };
  arquitectura: {
    rotulo: string;
    titular: string;
    items: string[];
    fotos?: string[];
    /** Los cuatro planos del video, con su rótulo. */
    planos?: { foto: string; rotulo: string }[];
  };
  ubicacion: { rotulo: string; titular: string; items: string[]; foto?: string };
  inversion: {
    rotulo: string;
    titular: string;
    cuerpo: string;
    datos: { rotulo: string; valor: string }[];
    foto?: string;
  };
  conversion: { rotulo: string; titular: string; cuerpo: string; boton: string; foto?: string };
};

export type Proyecto = {
  slug: string;
  nombre: string;
  comuna: string;
  inmobiliaria: string | null;
  /** Dirección del proyecto. Es dato de trabajo: en la pieza va solo la comuna. */
  direccion: string;
  gancho: string;
  enfoque: string;
  /** Condiciones comerciales de Cota Clara, por confirmar. */
  comercial: {
    precioDesdeUf: number;
    entrega: string;
    bonoPie: string;
    arriendoGarantizado: string | null;
  };
  /** Todo esto sale del brochure oficial. */
  verificado: {
    conectividad: string[];
    equipamiento: string[];
    terminaciones: string[];
    tipologias: Tipologia[];
  };
  beneficios: Beneficio[];
  imagenes: {
    fachada: Imagen | null;
    arquitectura: Imagen[];
    entorno: Imagen[];
  };
  /** Lo que todavía no tenemos y bloquea alguna pieza. */
  faltantes: string[];
  /** Falta mientras el proyecto no esté escrito. */
  copy?: CopyPiezas;
};

const img = (archivo: string, alt: string, ancho: number, alto: number): Imagen => ({
  archivo,
  alt,
  ancho,
  alto,
});

export const parqueMackenna: Proyecto = {
  slug: 'parque-mackenna',
  nombre: 'Parque Mackenna',
  comuna: 'Macul',
  inmobiliaria: null,
  direccion: 'Vicuña Mackenna 4192, Macul',
  gancho: '¿Por qué esperar para comenzar a invertir?',
  enfoque: 'Inversión inmediata',
  comercial: {
    precioDesdeUf: 3200,
    entrega: 'Entrega inmediata',
    bonoPie: '10 %',
    arriendoGarantizado: null,
  },
  verificado: {
    conectividad: [
      'A pasos del metro Camino Agrícola',
      'Cercano a universidades e institutos profesionales',
      'Cafeterías y restaurantes en el entorno',
      'Sector residencial',
    ],
    equipamiento: [
      '2 salas de cine',
      '2 salones gourmet',
      '4 piscinas',
      '2 quinchos exteriores',
      'Sala de estar con TV y mesas de pool',
      'Sala cowork por edificio',
      'Gimnasio con máquinas Life Fitness',
      'Lavandería Spin Ok',
      'Wifi en los espacios comunes',
      'Cancha de baby fútbol',
      'Bicicleteros',
      'Salón de juegos',
      'Sala de juegos para niños',
      'Estacionamientos cubiertos',
      'Estación de carga para autos eléctricos',
      'Seguridad 24 horas',
      'Strip center',
    ],
    terminaciones: [
      'Departamentos full eléctricos',
      'Sistema envolvente térmico',
      'Ventanas PVC termopanel con cristales Low-E en poniente',
      'Piso gres porcelánico esmaltado',
      'Cocina americana con cubierta de cuarzo',
      'Encimera vitrocerámica y horno eléctrico',
      'Campana retráctil Teka',
      'Ducha con mampara de cristal',
      'Barandas de cristal templado',
    ],
    tipologias: [
      { codigo: 'A', descripcion: '2 dormitorios · 2 baños', util: 45, terraza: 10, total: 55 },
      { codigo: 'B', descripcion: '1 dormitorio · 1 baño', util: 30, terraza: 9, total: 39 },
      { codigo: 'C', descripcion: 'Estudio', util: 25, terraza: 8, total: 33 },
    ],
  },
  beneficios: [
    { rotulo: 'Precio desde', valor: 'UF 3.200', nota: 'Sujeto a disponibilidad.' },
    { rotulo: 'Entrega', valor: 'Inmediata' },
    { rotulo: 'Bono pie', valor: '10 %', nota: 'Sujeto a condiciones comerciales.' },
    { rotulo: 'Desde', valor: 'Estudios de 33 m² totales' },
  ],
  // Sin fachada: el brochure no trae ninguna vista exterior y se decidió no
  // esperarla. La pieza 01 usa el lounge del muro verde, que es lo más
  // reconocible del proyecto.
  imagenes: {
    fachada: null,
    arquitectura: [
      img('comun-lounge-muro-verde--936x936.jpg', 'Lounge con muro verde', 936, 936),
      img('comun-salon-terraza--2457x1228.jpg', 'Salón y terraza común', 2457, 1228),
      img('comun-terraza-pool--2453x1226.jpg', 'Terraza con mesa de pool', 2453, 1226),
      img('comun-gimnasio--1670x798.jpg', 'Gimnasio del edificio', 1670, 798),
      img('interior-depto-1--764x510.jpg', 'Interior de departamento', 764, 510),
      img('interior-depto-2--766x512.jpg', 'Interior de departamento', 766, 512),
      img('interior-depto-3--768x512.jpg', 'Dormitorio', 768, 512),
      img('interior-terraza--649x502.jpg', 'Terraza del departamento', 649, 502),
      img('interior-cocina--566x339.jpg', 'Cocina americana', 566, 339),
    ],
    entorno: [
      img('entorno-metro-camino-agricola--696x523.jpg', 'Metro Camino Agrícola', 696, 523),
      img('entorno-cafeteria--726x545.jpg', 'Cafetería del sector', 726, 545),
      img('estilo-vida-barrio--1389x926.jpg', 'Vida de barrio en Macul', 1389, 926),
    ],
  },
  copy: {
    impacto: {
      rotulo: 'Proyectos de inversión',
      titular: 'Parque Mackenna',
      bajada: 'Macul · estudios, 1 y 2 dormitorios',
      dato: 'Desde UF 3.200',
      capsulas: ['Entrega inmediata', 'Bono pie 10 %', 'Metro Camino Agrícola a pasos'],
      foto: 'comun-terraza-pool--2453x1226.jpg',
    },
    beneficios: {
      rotulo: 'Las condiciones',
      titular: 'Las condiciones, sin letra chica',
      foto: 'comun-gimnasio--1670x798.jpg',
    },
    arquitectura: {
      rotulo: 'El edificio',
      titular: 'Un barrio entero dentro del edificio',
      items: [
        '4 piscinas, 2 quinchos exteriores y cancha de baby fútbol',
        '2 salas de cine y 2 salones gourmet',
        'Gimnasio Life Fitness, sala cowork por edificio y salón de juegos',
        'Lavandería, bicicleteros y estacionamientos cubiertos',
        'Carga para autos eléctricos, seguridad 24 horas y strip center',
      ],
      // Sin fachada, el mosaico abre con el lounge del muro verde, que es lo
      // más reconocible que dejó el brochure.
      fotos: [
        'comun-lounge-muro-verde--936x936.jpg',
        'interior-depto-1--764x510.jpg',
        'interior-cocina--566x339.jpg',
        'interior-depto-3--768x512.jpg',
        'interior-terraza--649x502.jpg',
      ],
      planos: [
        { foto: 'comun-lounge-muro-verde--936x936.jpg', rotulo: 'Lounge y espacios comunes' },
        { foto: 'comun-gimnasio--1670x798.jpg', rotulo: 'Gimnasio Life Fitness' },
        { foto: 'interior-depto-1--764x510.jpg', rotulo: 'Interiores' },
        { foto: 'interior-cocina--566x339.jpg', rotulo: 'Cocina americana' },
      ],
    },
    ubicacion: {
      rotulo: 'La ubicación',
      titular: 'A pasos del Metro Camino Agrícola',
      items: [
        'Metro Camino Agrícola a pasos',
        'Universidades e institutos profesionales cerca',
        'Cafeterías y restaurantes en el entorno',
        'Sector residencial consolidado',
        'Strip center en el mismo proyecto',
      ],
      foto: 'estilo-vida-barrio--1389x926.jpg',
    },
    inversion: {
      rotulo: 'Por qué mirarlo',
      titular: 'Un activo listo para arrendar, en un barrio universitario',
      cuerpo:
        'Estudios desde 33 m² totales, de un dormitorio desde 39 m² y de dos desde 55 m², entregados y listos para arrendar, a pasos del metro y rodeados de universidades e institutos. El bono pie es de 10 % y va sujeto a las condiciones comerciales vigentes.',
      datos: [
        { rotulo: 'Desde', valor: 'UF 3.200' },
        { rotulo: 'Estudio', valor: '33 m²' },
        { rotulo: '2 dormitorios', valor: '55 m²' },
      ],
      foto: 'interior-depto-1--764x510.jpg',
    },
    conversion: {
      rotulo: 'Conversemos',
      titular: 'Te mandamos los valores y la disponibilidad al día',
      cuerpo:
        'Déjanos tus datos y un especialista de Cota Clara te escribe con los precios por tipología, las unidades disponibles y cómo opera el bono pie.',
      boton: 'Más información',
      foto: 'comun-salon-terraza--2457x1228.jpg',
    },
  },
  faltantes: [
    'Nombre de la inmobiliaria.',
    'Número de torres y de unidades disponibles.',
    'Gastos comunes estimados.',
    'Fotos de interiores en alta resolución: las del brochure son de 764 px.',
    'Una vista exterior del edificio: el brochure no trae ninguna.',
  ],
};

export const martinDeSolier: Proyecto = {
  slug: 'martin-de-solier',
  nombre: 'Martín de Solier',
  comuna: 'Cerrillos',
  inmobiliaria: 'Habite',
  direccion: 'Martín de Solier 4540, Cerrillos',
  gancho: 'Tu próxima inversión inmobiliaria desde 2.073 UF.',
  enfoque: 'Accesibilidad e inversión',
  comercial: {
    precioDesdeUf: 2073,
    entrega: 'Entrega inmediata',
    bonoPie: '10 %',
    arriendoGarantizado: '2 años',
  },
  verificado: {
    conectividad: [
      'A 5 minutos a pie del metro Cerrillos, Línea 6',
      'Acceso a Autopista Central y Autopista del Sol',
      'Acceso a Autopista General Velásquez',
      'Parque Bicentenario de Cerrillos',
      'Mall Plaza Oeste',
      'Museo Aeronáutico',
      'Bancos, paraderos y ciclovías',
    ],
    equipamiento: [
      'Hall de acceso',
      'Salón gourmet',
      'Salón común abierto',
      'Gimnasio',
      'Pista de trote interior',
      'Zona de boxing',
      'Piscina',
      'Quinchos',
      'Patio exterior con juegos',
      'Lavandería',
      'Bicicleteros',
      'Estacionamientos subterráneos',
    ],
    terminaciones: [
      'Edificio full electric',
      'Baño en suite',
      'Piso flotante fotolaminado en dormitorios y living',
      'Gres porcelanato en cocina y baños',
      'Espacio para lavadora con descarga',
      'Termo eléctrico individual',
      'Cocina amoblada con horno, encimera y campana eléctrica',
      'Grifería monomando',
    ],
    tipologias: [
      { codigo: 'B2', descripcion: '1 dormitorio · 1 baño', util: 29.26, terraza: 2.04, total: 31.3 },
      { codigo: 'B21', descripcion: '1 dormitorio · 1 baño con terraza grande', util: 33.28, terraza: 6.82, total: 40.1 },
      { codigo: 'B22', descripcion: '1 dormitorio · 1 baño con terraza grande', util: 34.1, terraza: 6.82, total: 40.92 },
      { codigo: 'C1', descripcion: '2 dormitorios · 1 baño', util: 42.32, terraza: 2.02, total: 44.34 },
      { codigo: 'C5', descripcion: '2 dormitorios · 1 baño', util: 44.66, terraza: 1.98, total: 46.64 },
    ],
  },
  beneficios: [
    { rotulo: 'Precio desde', valor: 'UF 2.073', nota: 'Sujeto a disponibilidad.' },
    { rotulo: 'Arriendo garantizado', valor: '2 años', nota: 'Sujeto a condiciones comerciales.' },
    { rotulo: 'Entrega', valor: 'Inmediata' },
    { rotulo: 'Bono pie', valor: '10 %', nota: 'Sujeto a condiciones comerciales.' },
  ],
  imagenes: {
    fachada: img('fachada-torre--2000x2000.jpg', 'Fachada de Martín de Solier', 2000, 2000),
    arquitectura: [
      img('comun-piscina--2000x1500.jpg', 'Piscina del edificio', 2000, 1500),
      img('comun-quincho--1011x759.jpg', 'Quincho', 1011, 759),
      img('comun-patio-juegos--2000x1500.jpg', 'Patio exterior con juegos', 2000, 1500),
      img('comun-gimnasio--1130x848.jpg', 'Gimnasio', 1130, 848),
      img('comun-zona-boxing--1953x1465.jpg', 'Zona de boxing', 1953, 1465),
      img('comun-bicicletero--1130x565.jpg', 'Bicicletero', 1130, 565),
      img('interior-living-1d--1986x1490.jpg', 'Living comedor de 1 dormitorio', 1986, 1490),
      img('interior-living-2d--1935x1451.jpg', 'Living comedor de 2 dormitorios', 1935, 1451),
      img('interior-dormitorio-1d--1094x820.jpg', 'Dormitorio', 1094, 820),
      img('interior-dormitorio-2d--1171x878.jpg', 'Dormitorio principal', 1171, 878),
    ],
    entorno: [
      img('entorno-metro-cerrillos--3112x2027.jpg', 'Estación Metro Cerrillos', 3112, 2027),
      img('entorno-parque-bicentenario-esculturas--2973x2014.jpg', 'Parque Bicentenario de Cerrillos', 2973, 2014),
      img('entorno-mall-plaza-oeste--2988x1992.jpg', 'Mall Plaza Oeste', 2988, 1992),
      img('entorno-museo-aeronautico--6000x4000.jpg', 'Museo Aeronáutico', 6000, 4000),
      img('entorno-ciclovia--552x369.jpg', 'Ciclovía del sector', 552, 369),
      img('entorno-aerea-conectividad--3345x2509.jpg', 'Vista aérea de la conectividad', 3345, 2509),
    ],
  },
  copy: {
    impacto: {
      rotulo: 'Proyectos de inversión',
      titular: 'Martín de Solier',
      bajada: 'Cerrillos · 1 y 2 dormitorios',
      dato: 'Desde UF 2.073',
      capsulas: ['Entrega inmediata', 'Bono pie 10 %', 'Arriendo garantizado 2 años'],
    },
    beneficios: {
      rotulo: 'Las condiciones',
      titular: 'Las condiciones, sin letra chica',
    },
    arquitectura: {
      rotulo: 'El edificio',
      titular: 'Un edificio con todo resuelto adentro',
      items: [
        'Piscina, quinchos y patio exterior con juegos',
        'Gimnasio, pista de trote interior y zona de boxing',
        'Salón gourmet, salón común abierto y hall de acceso',
        'Lavandería, bicicleteros y estacionamientos subterráneos',
        'Departamentos full electric, con cocina amoblada y baño en suite',
      ],
      // El mosaico alterna espacio común e interior: cinco fotos del mismo
      // edificio se parecen demasiado entre ellas si van todas del patio.
      fotos: [
        'comun-piscina--2000x1500.jpg',
        'interior-living-2d--1935x1451.jpg',
        'comun-gimnasio--1130x848.jpg',
        'interior-dormitorio-2d--1171x878.jpg',
        'comun-quincho--1011x759.jpg',
      ],
    },
    ubicacion: {
      rotulo: 'La ubicación',
      titular: 'A 5 minutos a pie del Metro Cerrillos',
      items: [
        'Metro Cerrillos, Línea 6',
        'Autopista Central, Autopista del Sol y General Velásquez',
        'Parque Bicentenario de Cerrillos y Parque Pedro Aguirre Cerda',
        'Mall Plaza Oeste y Museo Aeronáutico',
        'Bancos, paraderos y ciclovías',
      ],
    },
    inversion: {
      rotulo: 'Por qué mirarlo',
      titular: 'Una entrada al mercado del arriendo por UF 2.073',
      cuerpo:
        'Un departamento de 1 dormitorio desde 31,30 m² totales, entregado y listo para arrendar, en una comuna con metro, autopistas y Mall Plaza Oeste a mano. El bono pie es de 10 % y el arriendo garantizado por dos años va sujeto a las condiciones comerciales vigentes.',
      datos: [
        { rotulo: 'Desde', valor: 'UF 2.073' },
        { rotulo: '1 dormitorio', valor: '31,30 m²' },
        { rotulo: '2 dormitorios', valor: '44,34 m²' },
      ],
      foto: 'interior-living-1d--1986x1490.jpg',
    },
    conversion: {
      rotulo: 'Conversemos',
      titular: 'Te mandamos las condiciones y la disponibilidad al día',
      cuerpo:
        'Déjanos tus datos y un especialista de Cota Clara te escribe con los valores, las unidades disponibles y cómo opera el arriendo garantizado.',
      boton: 'Más información',
    },
  },
  faltantes: [
    'Condiciones del arriendo garantizado: monto, quién lo paga y qué pasa al tercer año.',
    'Número de unidades disponibles.',
    'Gastos comunes estimados.',
  ],
};

export const seminario775: Proyecto = {
  slug: 'seminario-775',
  nombre: 'Seminario 775',
  comuna: 'Ñuñoa',
  inmobiliaria: 'Santolaya',
  direccion: 'Seminario 775, Ñuñoa',
  gancho: 'Las buenas inversiones comienzan con planificación.',
  enfoque: 'Inversión a futuro',
  comercial: {
    precioDesdeUf: 3400,
    entrega: 'Entrega 2027',
    bonoPie: '10 %',
    arriendoGarantizado: null,
  },
  verificado: {
    conectividad: [
      'Estación de metro Irarrázaval',
      'Acceso a Vicuña Mackenna, Irarrázaval y Bilbao',
      'Barrio Italia',
      'Parque Bustamante',
      'Supermercados, restaurantes y cafés',
      'Hospitales, clínicas, colegios y universidades',
    ],
    equipamiento: [
      'Sky bar',
      'Zonas de estar en cubierta',
      'Piscina y zona de jardín',
      'Quinchos',
      'Gimnasio',
      'Sala multiuso',
      'Sala de coworking',
      'Lavandería equipada',
      'Bicicletero cerrado',
      'Pet spa',
      'Casilleros e-lockers',
      'Estacionamiento con carga eléctrica',
    ],
    terminaciones: [
      'Cocina full eléctrica con horno, microondas y campana',
      'Baño en suite con shower door',
      'Baños secundarios con tina',
      'Piso fotolaminado',
      'Cerámico en baños y terrazas',
      'Ventanas de aluminio con termopanel',
      'Citofonía IP',
    ],
    tipologias: [
      { codigo: '412', descripcion: 'Studio', util: 31.62, terraza: 4.72, total: 36.34 },
      { codigo: '411', descripcion: '1 dormitorio · 1 baño', util: 34.11, terraza: 6.52, total: 40.63 },
      { codigo: '405', descripcion: '2 dormitorios · 2 baños', util: 45.87, terraza: 5.36, total: 51.23 },
      { codigo: '408', descripcion: '2 dormitorios · 2 baños', util: 44.92, terraza: 8.57, total: 53.49 },
      { codigo: '409', descripcion: '2 dormitorios · 2 baños', util: 48.23, terraza: 9.59, total: 57.82 },
      { codigo: '401', descripcion: '2 dormitorios · 2 baños', util: 50.84, terraza: 9.85, total: 60.69 },
      { codigo: '413', descripcion: '2 dormitorios · 2 baños', util: 51.87, terraza: 10.72, total: 62.59 },
    ],
  },
  beneficios: [
    { rotulo: 'Precio desde', valor: 'UF 3.400', nota: 'Sujeto a disponibilidad.' },
    { rotulo: 'Entrega', valor: '2027' },
    { rotulo: 'Bono pie', valor: '10 %', nota: 'Sujeto a condiciones comerciales.' },
    { rotulo: 'Ubicación', valor: 'Metro Irarrázaval' },
  ],
  imagenes: {
    fachada: img('fachada-torre--986x988.jpg', 'Render de la torre Seminario 775', 986, 988),
    arquitectura: [
      img('comun-piscina-sky--870x618.jpg', 'Piscina del sky bar', 870, 618),
      img('comun-lobby--1576x870.jpg', 'Lobby del edificio', 1576, 870),
      img('comun-hall-acceso--870x720.jpg', 'Hall de acceso', 870, 720),
      img('comun-sala-multiuso--869x618.jpg', 'Sala multiuso', 869, 618),
      img('interior-cocina-comedor--1580x870.jpg', 'Cocina y comedor', 1580, 870),
      img('interior-dormitorio-principal--1216x755.jpg', 'Dormitorio principal', 1216, 755),
      img('interior-terraza--870x679.jpg', 'Terraza del departamento', 870, 679),
      img('interior-living--621x427.jpg', 'Living', 621, 427),
    ],
    entorno: [
      img('estilo-vida-barrio-italia--1067x722.jpg', 'Barrio Italia', 1067, 722),
      img('estilo-vida-pareja--1576x680.jpg', 'Vida en el departamento', 1576, 680),
    ],
  },
  copy: {
    impacto: {
      rotulo: 'Proyectos de inversión',
      titular: 'Seminario 775',
      bajada: 'Ñuñoa · studios, 1 y 2 dormitorios',
      dato: 'Desde UF 3.400',
      capsulas: ['Entrega 2027', 'Bono pie 10 %', 'Metro Irarrázaval'],
      foto: 'fachada-torre--986x988.jpg',
    },
    beneficios: {
      rotulo: 'Las condiciones',
      titular: 'Las condiciones, sin letra chica',
      foto: 'interior-cocina-comedor--1580x870.jpg',
    },
    arquitectura: {
      rotulo: 'El edificio',
      titular: 'Un edificio pensado para arrendarse bien',
      items: [
        'Sky bar con piscina y zonas de estar en cubierta',
        'Quinchos, jardín, gimnasio y sala multiuso',
        'Sala de coworking, lavandería equipada y pet spa',
        'Bicicletero cerrado, e-lockers y carga eléctrica',
        'Cocina full eléctrica, baño en suite y termopanel',
      ],
      fotos: [
        'comun-piscina-sky--870x618.jpg',
        'comun-lobby--1576x870.jpg',
        'comun-sala-multiuso--869x618.jpg',
        'interior-dormitorio-principal--1216x755.jpg',
        'interior-terraza--870x679.jpg',
      ],
      planos: [
        { foto: 'comun-piscina-sky--870x618.jpg', rotulo: 'Sky bar y piscina' },
        { foto: 'comun-lobby--1576x870.jpg', rotulo: 'Lobby y accesos' },
        { foto: 'interior-cocina-comedor--1580x870.jpg', rotulo: 'Cocina y comedor' },
        { foto: 'interior-dormitorio-principal--1216x755.jpg', rotulo: 'Dormitorio principal' },
      ],
    },
    ubicacion: {
      rotulo: 'La ubicación',
      titular: 'Entre el Metro Irarrázaval y Barrio Italia',
      items: [
        'Estación de metro Irarrázaval',
        'Vicuña Mackenna, Irarrázaval y Bilbao',
        'Barrio Italia y Parque Bustamante',
        'Supermercados, restaurantes y cafés',
        'Hospitales, clínicas, colegios y universidades',
      ],
      foto: 'estilo-vida-barrio-italia--1067x722.jpg',
    },
    inversion: {
      rotulo: 'Por qué mirarlo',
      titular: 'Decidir hoy una entrega que llega en 2027',
      cuerpo:
        'Studios desde 36,34 m² totales y departamentos de dos dormitorios hasta 62,59 m², en una de las comunas más pedidas para arrendar en Santiago. Se compra en verde, con entrega en 2027 y bono pie de 10 %, sujeto a las condiciones comerciales vigentes.',
      datos: [
        { rotulo: 'Desde', valor: 'UF 3.400' },
        { rotulo: 'Studio', valor: '36,34 m²' },
        { rotulo: '2 dormitorios', valor: 'hasta 62,59 m²' },
      ],
      foto: 'estilo-vida-pareja--1576x680.jpg',
    },
    conversion: {
      rotulo: 'Conversemos',
      titular: 'Te mandamos las tipologías y los valores al día',
      cuerpo:
        'Déjanos tus datos y un especialista de Cota Clara te escribe con los precios por tipología, la disponibilidad y el calendario de entrega.',
      boton: 'Más información',
      foto: 'comun-lobby--1576x870.jpg',
    },
  },
  faltantes: [
    'Mes de entrega en 2027.',
    'Render de fachada en alta resolución: el disponible es de 986 px.',
    'Número de unidades disponibles.',
  ],
};

export const proyectos: Proyecto[] = [parqueMackenna, martinDeSolier, seminario775];

/**
 * Las medidas reales de una foto, para no agrandarla nunca. Una imagen de
 * 764 px puesta a 1080 se ve blanda, y en una campaña de inversión eso resta.
 */
export function fotoDe(p: Proyecto, archivo: string): Imagen | undefined {
  const todas = [p.imagenes.fachada, ...p.imagenes.arquitectura, ...p.imagenes.entorno];
  return todas.find((i): i is Imagen => Boolean(i) && i!.archivo === archivo);
}

export const campana = {
  marca: 'Cota Clara',
  bajada: 'Patrimonio Inmobiliario',
  eslogan: 'El valor de saber.',
  eslonganCampana: 'Tu próxima inversión comienza con una buena decisión.',
  titulo: 'Oportunidades de inversión inmobiliaria',
  sitio: 'www.cotaclara.cl',
  cta: 'Más información',
  /** Datos que pide el formulario de captación de Meta. */
  formulario: [
    'Nombre',
    'Teléfono',
    'Correo electrónico',
    'Proyecto de interés',
    'Objetivo de compra',
    'Plazo estimado para invertir',
    'Preferencia de contacto',
  ],
  /** Va al pie de toda pieza con precios o características. */
  descargo:
    'Imágenes y textos referenciales. Precios en UF sujetos a disponibilidad y a condiciones comerciales vigentes. Ley 19.472.',
} as const;
