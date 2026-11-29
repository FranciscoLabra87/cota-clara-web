import Image from 'next/image';
import { Illustration, type IllustrationVariant } from './Illustration';
import type { PropiedadResumen, TipoPropiedad } from '@/data/properties';
import { altPropiedad } from '@/lib/seo';

export const varianteTipo = (tipo: TipoPropiedad): IllustrationVariant =>
  tipo === 'casa' ? 'casa' : tipo === 'oficina' ? 'oficina' : 'edificio';

type Props = {
  propiedad: Pick<PropiedadResumen, 'portada' | 'tipo' | 'ilustracion' | 'operacion' | 'condicion' | 'comuna' | 'sector'>;
  className?: string;
  sizes?: string;
  priority?: boolean;
};

/** Foto real si existe; si no, la ilustración de marca de la propiedad. */
export function PropertyMedia({ propiedad, className, sizes = '(max-width: 700px) 100vw, 33vw', priority = false }: Props) {
  const foto = propiedad.portada;
  if (foto) {
    // El alt dice qué propiedad es y dónde, con los mismos datos de la ficha.
    return <Image src={foto} alt={altPropiedad(propiedad)} fill sizes={sizes} className={className} preload={priority} />;
  }
  return (
    <Illustration
      variant={varianteTipo(propiedad.tipo)}
      seed={propiedad.ilustracion.seed}
      tono={propiedad.ilustracion.tono}
      className={className}
    />
  );
}
