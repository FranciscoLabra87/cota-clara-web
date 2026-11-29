import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { segmentos } from '@/data/properties';
import { metadatosPagina } from '@/lib/metadata';

export const metadata = metadatosPagina(
  segmentos.usado.label,
  'Departamentos, casas y oficinas usados en venta y arriendo.',
  segmentos.usado.href,
);

export default function RetailPage() {
  return (
    <ListadoPropiedades
      title={segmentos.usado.label}
      lead={segmentos.usado.lead}
      condicion="usado"
    />
  );
}
