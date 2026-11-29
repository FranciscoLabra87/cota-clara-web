import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { catalogosPorOperacion } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';

const titulo = 'Propiedades en venta';
const descripcion = 'Explora departamentos, casas y oficinas en venta. Filtra por comuna, tipo y presupuesto.';

export const metadata = metadatosPagina(titulo, descripcion, catalogosPorOperacion.venta);

export default function ComprarPage() {
  return (
    <ListadoPropiedades
      title={titulo}
      miga="Comprar"
      lead="Filtra por comuna, tipo de propiedad y presupuesto."
      operacion="venta"
    />
  );
}
