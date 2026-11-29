import Link from 'next/link';
import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { catalogosPorOperacion } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';

const titulo = 'Propiedades en arriendo';

export const metadata = metadatosPagina(
  'Arriendo de departamentos y casas en Santiago',
  'Departamentos, casas y oficinas en arriendo en La Florida, Ñuñoa, Providencia, Santiago Centro, Viña del Mar y más comunas.',
  catalogosPorOperacion.arriendo,
);

export default function ArriendosPage() {
  return (
    <ListadoPropiedades
      title={titulo}
      miga="Arriendos"
      lead="Filtra por comuna, tipo de propiedad y presupuesto mensual."
      operacion="arriendo"
      intro={{
        titulo: 'Departamentos, casas y oficinas en arriendo',
        antes: [
          'En Cota Clara publicamos departamentos, casas y oficinas en arriendo. Cada ficha muestra el canon y, cuando están informados, los gastos comunes y el total mensual referencial, para que compares con números claros.',
          'Las fichas indican si el valor está en pesos o en UF. Desde cada una puedes escribirnos para pedir más información o coordinar una visita.',
        ],
        queHay: 'propiedades en arriendo',
        despues: [
          'Usa los filtros de arriba para acotar por comuna, tipo de propiedad y presupuesto mensual.',
          <>
            ¿Tienes una propiedad para arrendar? Te ayudamos a publicarla y elegir arrendatario con el{' '}
            <Link href="/servicios/corretaje">corretaje</Link>, o a cuidarla mes a mes con la{' '}
            <Link href="/servicios/gestion-patrimonial">administración de arriendos</Link>.
          </>,
        ],
      }}
    />
  );
}
