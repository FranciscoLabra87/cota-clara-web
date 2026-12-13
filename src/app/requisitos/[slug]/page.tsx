import type { Metadata } from 'next';
import { PaginaRequisitos } from '@/components/PaginaRequisitos';
import type { PropiedadConsultada } from '@/components/FormularioRequisitos';
import { tituloPropiedad } from '@/data/properties';
import { formatPrecio, periodoPrecio, sinPrecio } from '@/lib/format';
import { publicadaParaAviso } from '@/lib/propiedades';

type Params = { params: Promise<{ slug: string }> };

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Requisitos para visitar',
  description: 'Antes de coordinar la visita a una propiedad en arriendo, cuéntanos un poco de ti.',
  robots: { index: false, follow: true },
};

/**
 * El enlace que va en cada publicación: /requisitos/<slug>. La propiedad sale
 * de la dirección, así que el formulario llega sabiendo por cuál consulta la
 * persona y lo muestra arriba; la campaña viaja en los `utm_*`, que anota el
 * navegador. La caché de borde guarda una copia por propiedad.
 *
 * Si la propiedad ya no está publicada, el formulario sale igual, sin ella:
 * quien llegó por un enlace viejo no se queda sin dónde escribir.
 */
export default async function RequisitosPropiedadPage({ params }: Params) {
  const { slug } = await params;
  const p = await publicadaParaAviso(slug).catch(() => null);

  const propiedad: PropiedadConsultada | undefined = p
    ? {
        slug: p.slug,
        titulo: tituloPropiedad(p),
        detalle: [
          `${p.operacion === 'arriendo' ? 'Arriendo' : 'Venta'} ${formatPrecio(p.precio)}${sinPrecio(p.precio) ? '' : ` ${periodoPrecio(p.precio) ?? ''}`}`.trim(),
          p.comuna,
        ].join(' · '),
      }
    : undefined;

  return <PaginaRequisitos propiedad={propiedad} />;
}
