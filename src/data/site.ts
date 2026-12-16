export const site = {
  nombre: 'Cota Clara',
  bajada: 'Patrimonio Inmobiliario',
  lema: 'El valor de saber.',
  concepto:
    'Cota Clara es una firma inmobiliaria que combina precisión técnica, transparencia y experiencia para proteger y potenciar tu patrimonio.',
  url: 'https://www.cotaclara.cl',
  email: 'contacto@cotaclara.cl',
  telefono: '+56 9 4001 2319',
  telefonoHref: '+56940012319',
  whatsapp: '56940012319',
  direccion: 'Av. Manquehue Norte 882, Las Condes',
  calle: 'Av. Manquehue Norte 882',
  edificio: 'Edificio Spot Residence Manquehue',
  comuna: 'Las Condes',
  horario: 'Lunes a viernes de 9:00 a 18:30 · Sábados con cita',
};

// Lo que se le pide a Google Maps: calle, número y comuna bastan para el pin.
const direccionMapa = `${site.calle}, ${site.comuna}, Santiago, Chile`;

/** Abre la oficina en Google Maps (app en el celular, web en el computador). */
export const mapaHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccionMapa)}`;

/** El mapa embebido de /contacto. Su origen va en frame-src de la CSP (next.config.ts). */
export const mapaEmbed = `https://www.google.com/maps?q=${encodeURIComponent(direccionMapa)}&z=16&output=embed`;

/** `destacado` lo pinta en terracota en el submenú: es para una sección especial, no para cualquier enlace. */
export type EnlaceNav = { href: string; label: string; destacado?: boolean };
/** Un grupo del menú: su botón abre el submenú con los enlaces. No tiene página propia. */
export type GrupoNav = { label: string; items: EnlaceNav[] };
export type ItemNav = EnlaceNav | GrupoNav;

export const esGrupoNav = (item: ItemNav): item is GrupoNav => 'items' in item;

/**
 * El menú público, en dos grupos con submenú: el inventario y los servicios.
 * Un servicio nuevo se suma como un enlace más en `items` de Servicios; el
 * submenú crece sin tocar la cabecera. Acceso Corporativo y Contacto van
 * aparte en el Header: no son navegación de contenido.
 */
export const navegacion: ItemNav[] = [
  {
    label: 'Propiedades',
    items: [
      { href: '/distrito-nunoa', label: 'Distrito Ñuñoa', destacado: true },
      { href: '/proyectos-de-inversion', label: 'Proyectos de inversión' },
      { href: '/retail', label: 'Retail' },
      { href: '/comercial', label: 'Comercial' },
      { href: '/oficinas', label: 'Oficinas' },
      { href: '/propiedades', label: 'Ver todo el inventario' },
    ],
  },
  {
    label: 'Servicios',
    items: [
      { href: '/propietarios', label: 'Vende o arrienda tu propiedad' },
      { href: '/servicios/corretaje', label: 'Corretaje' },
      { href: '/servicios/tasaciones', label: 'Tasaciones' },
      { href: '/servicios/asesoria', label: 'Asesoría' },
      { href: '/servicios/gestion-patrimonial', label: 'Gestión de Patrimonio' },
      { href: '/te-llamamos', label: 'Te llamamos' },
    ],
  },
];

export const comunas = ['Providencia', 'Las Condes', 'Vitacura', 'Ñuñoa', 'La Reina', 'Lo Barnechea'];

export const whatsappHref = (texto = 'Hola, quiero hablar con Cota Clara.') =>
  `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(texto)}`;
