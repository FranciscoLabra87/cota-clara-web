import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ListadoPropiedades } from '@/components/ListadoPropiedades';
import { buscarComunaVenta, mismaComuna, MINIMO_PROPIEDADES_COMUNA } from '@/data/comunas';
import { catalogosPorOperacion } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';
import { resumenesPublicados } from '@/lib/propiedades';

type Params = { params: Promise<{ comuna: string }> };

// Lee el inventario de D1 en cada visita, igual que el listado de venta.
export const dynamic = 'force-dynamic';

const enVenta = cache(async (nombre: string) => (await resumenesPublicados({ operacion: 'venta' })).filter((p) => mismaComuna(p.comuna, nombre)).length);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { comuna } = await params;
  const pagina = buscarComunaVenta(comuna);
  if (!pagina) return { title: 'Página no encontrada' };
  const metadatos = metadatosPagina(pagina.seo.titulo, pagina.seo.descripcion, `${catalogosPorOperacion.venta}/${pagina.slug}`);
  // Con pocas propiedades la página queda delgada: se puede abrir, pero no se indexa.
  if ((await enVenta(pagina.nombre)) < MINIMO_PROPIEDADES_COMUNA) return { ...metadatos, robots: { index: false, follow: true } };
  return metadatos;
}

export default async function ComprarEnComunaPage({ params }: Params) {
  const { comuna } = await params;
  const pagina = buscarComunaVenta(comuna);
  if (!pagina) notFound();

  return (
    <ListadoPropiedades
      title={pagina.titulo}
      lead={pagina.lead}
      migas={[{ href: '/', label: 'Inicio' }, { href: catalogosPorOperacion.venta, label: 'Comprar' }, { label: pagina.nombre }]}
      operacion="venta"
      comuna={pagina.nombre}
      intro={{
        titulo: `Sobre las propiedades en venta en ${pagina.nombre}`,
        antes: pagina.parrafos,
        queHay: 'propiedades en venta',
        despues: [
          <>
            ¿Tienes una propiedad en {pagina.nombre} y quieres venderla? Escríbenos para revisar tu caso con el{' '}
            <Link href="/servicios/corretaje">corretaje</Link>, o parte por una <Link href="/servicios/tasaciones">tasación de propiedades</Link>.
            Si quieres ver más opciones, revisa el <Link href={catalogosPorOperacion.venta}>listado completo de venta</Link>.
          </>,
        ],
      }}
    />
  );
}
