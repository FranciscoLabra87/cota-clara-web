import type { Metadata } from 'next';
import { PaginaRequisitos } from '@/components/PaginaRequisitos';

export const metadata: Metadata = {
  title: 'Requisitos para visitar',
  description: 'Antes de coordinar la visita a una propiedad en arriendo, cuéntanos un poco de ti.',
  // Es el enlace que se manda a cada interesado, no una página para buscadores.
  robots: { index: false, follow: true },
};

/** Sin propiedad: el formulario general. Lo que llegue queda solo en Solicitudes. */
export default function RequisitosPage() {
  return <PaginaRequisitos />;
}
