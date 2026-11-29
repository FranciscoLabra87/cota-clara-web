import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { segmentos } from '@/data/properties';
import { metadatosPagina } from '@/lib/metadata';

export const metadata = metadatosPagina(
  segmentos.nuevo.label,
  'Proyectos inmobiliarios nuevos para invertir o para vivir: departamentos y casas a estrenar.',
  segmentos.nuevo.href,
);

export default function ProyectosDeInversionPage() {
  return (
    <ListadoPropiedades
      title={segmentos.nuevo.label}
      lead={segmentos.nuevo.lead}
      condicion="nuevo"
    />
  );
}
