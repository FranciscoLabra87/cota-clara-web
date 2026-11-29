import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { catalogosPorOperacion } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';

export const metadata: Metadata = metadatosPagina(
  'Propiedades en venta y arriendo en Santiago y regiones',
  'Departamentos, casas y oficinas en venta y arriendo en las regiones Metropolitana, de Valparaíso y de Coquimbo. Filtra por comuna, tipo y presupuesto.',
  '/propiedades',
);

export default async function PropiedadesPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { operacion, ...resto } = await searchParams;
  const operacionInicial = Array.isArray(operacion) ? operacion[0] : operacion;

  if (operacionInicial === 'venta' || operacionInicial === 'arriendo') {
    const params = new URLSearchParams();
    for (const [clave, valores] of Object.entries(resto)) {
      for (const valor of Array.isArray(valores) ? valores : [valores]) {
        if (valor !== undefined) params.append(clave, valor);
      }
    }
    const destino = catalogosPorOperacion[operacionInicial];
    permanentRedirect(params.size ? `${destino}?${params}` : destino);
  }

  return (
    <ListadoPropiedades
      title="Propiedades en venta y arriendo"
      miga="Propiedades"
      lead="Explora las propiedades disponibles y filtra por comuna, tipo y presupuesto."
    />
  );
}
