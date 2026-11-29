// Páginas de venta por comuna (/comprar/<slug>). Cada una lleva texto propio:
// una comuna no se agrega copiando otra con el nombre cambiado. La página se
// indexa y entra al sitemap solo mientras la comuna tenga 3 o más propiedades
// en venta publicadas; con menos, sigue abierta para quien tenga el enlace,
// pero con noindex.

export type PaginaComuna = {
  slug: string;
  /** Tal como está escrita la comuna en la base. */
  nombre: string;
  titulo: string;
  seo: { titulo: string; descripcion: string };
  lead: string;
  /** Párrafos propios, sin cifras que no salgan del inventario. */
  parrafos: string[];
};

export const MINIMO_PROPIEDADES_COMUNA = 3;

export const comunasVenta: PaginaComuna[] = [
  {
    slug: 'ovalle',
    nombre: 'Ovalle',
    titulo: 'Propiedades en venta en Ovalle',
    seo: {
      titulo: 'Casas y propiedades en venta en Ovalle',
      descripcion:
        'Casas y propiedades en venta en Ovalle, Región de Coquimbo, con precio, superficie, dormitorios y fotos de cada una. Pide información o agenda una visita.',
    },
    lead: 'Las propiedades en venta que tenemos publicadas en Ovalle, con precio, superficie y fotos de cada una.',
    parrafos: [
      'Ovalle es la capital de la provincia de Limarí, en la Región de Coquimbo. En esta página reunimos las propiedades en venta que publicamos en la comuna.',
      'Cada ficha muestra el precio, la superficie útil, los dormitorios y los baños, junto con las fotos de la propiedad. Si una te interesa, desde la misma ficha puedes pedir más información o coordinar una visita.',
    ],
  },
  {
    slug: 'quilpue',
    nombre: 'Quilpué',
    titulo: 'Propiedades en venta en Quilpué',
    seo: {
      titulo: 'Casas y departamentos en venta en Quilpué',
      descripcion:
        'Casas y departamentos en venta en Quilpué, Región de Valparaíso. Revisa precio, superficie, dormitorios y baños de cada propiedad y ordénalas por precio.',
    },
    lead: 'Las casas y departamentos en venta que tenemos publicados en Quilpué, con sus fotos y datos principales.',
    parrafos: [
      'Quilpué está en la provincia de Marga Marga, en la Región de Valparaíso, entre Viña del Mar y Villa Alemana. Acá están las propiedades en venta que publicamos en la comuna.',
      'Puedes ordenarlas por precio y abrir cada ficha para revisar la superficie, los dormitorios, los baños y las fotos. Si buscas en otras comunas de la región, el listado completo de venta reúne todo lo publicado.',
    ],
  },
];

export const buscarComunaVenta = (slug: string) => comunasVenta.find((c) => c.slug === slug);

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/** «Quilpue» y «Quilpué» son la misma comuna: así una tilde olvidada en el panel no saca la propiedad de su página. */
export const mismaComuna = (a: string, b: string) => normalizar(a) === normalizar(b);
