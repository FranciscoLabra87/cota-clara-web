import type { Metadata } from 'next';
import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { propiedadesPublicadas } from '@/lib/propiedades';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Oficinas disponibles',
  description: 'Consulta oficinas disponibles en venta y arriendo. Filtra por comuna y revisa los precios y las fotos de cada propiedad.',
  alternates: { canonical: '/oficinas' },
};

export default async function OficinasPage() {
  return (
    <ListadoPropiedades
      title="Oficinas disponibles"
      miga="Oficinas"
      lead="Explora por comuna y encuentra los precios, detalles y fotos de cada oficina."
      propiedades={await propiedadesPublicadas(undefined, 'oficina')}
      soloOficinas
    />
  );
}
