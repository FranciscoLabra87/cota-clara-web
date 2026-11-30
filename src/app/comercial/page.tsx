import type { Metadata } from 'next';
import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { segmentos } from '@/data/properties';
import { propiedadesPublicadas } from '@/lib/propiedades';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Comercial: locales, oficinas y kioscos',
  description: 'Locales comerciales, oficinas y kioscos en arriendo y venta.',
  alternates: { canonical: segmentos.comercial.href },
};

export default async function ComercialPage() {
  return (
    <ListadoPropiedades
      title={segmentos.comercial.label}
      lead={segmentos.comercial.lead}
      propiedades={await propiedadesPublicadas('comercial')}
    />
  );
}
