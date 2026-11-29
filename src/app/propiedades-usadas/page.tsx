import Link from 'next/link';
import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { catalogosPorOperacion } from '@/data/site';
import { segmentos } from '@/data/properties';
import { metadatosPagina } from '@/lib/metadata';

export const metadata = metadatosPagina(
  'Propiedades usadas en venta y arriendo',
  'Departamentos, casas y oficinas usados en venta y arriendo en Santiago, Viña del Mar, Quilpué, Ovalle y otras comunas de tres regiones de Chile.',
  segmentos.usado.href,
);

export default function PropiedadesUsadasPage() {
  return (
    <ListadoPropiedades
      title={segmentos.usado.label}
      lead={segmentos.usado.lead}
      condicion="usado"
      intro={{
        titulo: 'Propiedades usadas en venta y arriendo',
        antes: [
          'Acá están todas las propiedades usadas que tenemos publicadas, en venta y en arriendo: departamentos, casas y oficinas. Cada ficha muestra el precio, la superficie, los dormitorios, los baños y las fotos.',
          <>
            Si buscas una propiedad a estrenar, revisa los <Link href={segmentos.nuevo.href}>proyectos nuevos</Link>.
          </>,
        ],
        queHay: 'propiedades usadas',
        despues: [
          <>
            Si prefieres ver solo un tipo de operación, entra a los <Link href={catalogosPorOperacion.arriendo}>arriendos</Link> o a las{' '}
            <Link href={catalogosPorOperacion.venta}>propiedades en venta</Link>. En los dos listados puedes filtrar por comuna, tipo y presupuesto. Desde cada ficha puedes pedir más información o coordinar una visita.
          </>,
        ],
      }}
    />
  );
}
