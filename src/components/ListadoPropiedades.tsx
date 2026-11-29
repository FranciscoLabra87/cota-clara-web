import { connection } from 'next/server';
import type { Condicion, Operacion } from '@/data/properties';
import { resumenesPublicados } from '@/lib/propiedades';
import { PageHero } from './PageHero';
import { PropertyExplorer } from './PropertyExplorer';

type Props = { title: string; lead: string; miga?: string; operacion?: Operacion; condicion?: Condicion };

/** El listado con filtros: lo comparten /propiedades y las páginas de cada segmento. */
export async function ListadoPropiedades({ title, lead, miga = title, operacion, condicion }: Props) {
  // El inventario vendido o publicado en el panel cambia entre peticiones.
  await connection();
  const propiedades = await resumenesPublicados({ operacion, condicion });

  return (
    <>
      <PageHero migas={[{ href: '/', label: 'Inicio' }, { label: miga }]} title={title} lead={lead} variant="catalog" />
      <section className="section section--tint section--catalog">
        <div className="container">
          <PropertyExplorer propiedades={propiedades} operacionFija={operacion} />
        </div>
      </section>
    </>
  );
}
