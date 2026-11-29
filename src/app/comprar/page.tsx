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
    />
  );
}
