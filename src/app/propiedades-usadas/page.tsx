import { ListadoPropiedades } from '@/components/ListadoPropiedades';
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
    />
  );
}
