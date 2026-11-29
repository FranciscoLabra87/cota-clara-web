import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { segmentos } from '@/data/properties';
import { metadatosPagina } from '@/lib/metadata';

export const metadata = metadatosPagina(
  'Proyectos inmobiliarios nuevos para invertir o vivir',
  'Proyectos inmobiliarios nuevos para invertir o para vivir: departamentos y casas a estrenar, con tipologías, unidades disponibles y precio desde en UF.',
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
