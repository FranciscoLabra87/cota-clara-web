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
    />
  );
}
