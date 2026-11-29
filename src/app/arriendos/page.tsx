import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { catalogosPorOperacion } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';

const titulo = 'Propiedades en arriendo';
const descripcion = 'Encuentra departamentos, casas y oficinas en arriendo. Filtra por comuna, tipo y presupuesto mensual.';

export const metadata = metadatosPagina(titulo, descripcion, catalogosPorOperacion.arriendo);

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
