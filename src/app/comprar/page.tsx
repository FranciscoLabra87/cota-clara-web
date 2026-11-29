import Link from 'next/link';
import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { catalogosPorOperacion } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';

const titulo = 'Propiedades en venta';

export const metadata = metadatosPagina(
  'Casas y departamentos en venta en Santiago y Viña',
  'Propiedades en venta en Viña del Mar, Quilpué, Providencia, Peñalolén, La Florida y Ovalle. Filtra por comuna, tipo y presupuesto.',
  catalogosPorOperacion.venta,
);

export default function ComprarPage() {
  return (
    <ListadoPropiedades
      title={titulo}
      miga="Comprar"
      lead="Filtra por comuna, tipo de propiedad y presupuesto."
      operacion="venta"
      intro={{
        titulo: 'Casas, departamentos y oficinas en venta',
        antes: [
          'Publicamos casas, departamentos y oficinas en venta, tanto usadas como en proyectos nuevos. Cada ficha muestra el precio, la superficie, los dormitorios y los baños, junto con las fotos de la propiedad. Si una te interesa, desde la ficha puedes pedir más información o coordinar una visita.',
          'En las propiedades con precio en UF puedes simular el dividendo de un crédito hipotecario con el pie, el plazo y la tasa que elijas.',
        ],
        queHay: 'propiedades en venta',
        despues: [
          <>
            ¿Quieres vender? Antes de publicar te recomendamos conocer su valor con una{' '}
            <Link href="/servicios/tasaciones">tasación de propiedades</Link>. Después te acompañamos con el{' '}
            <Link href="/servicios/corretaje">corretaje</Link> hasta la firma de la escritura.
          </>,
        ],
      }}
    />
  );
}
