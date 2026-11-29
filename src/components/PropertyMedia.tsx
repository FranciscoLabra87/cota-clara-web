import Image from 'next/image';
import { Illustration, type IllustrationVariant } from './Illustration';
import type { PropiedadResumen, TipoPropiedad } from '@/data/properties';

export const varianteTipo = (tipo: TipoPropiedad): IllustrationVariant =>
  tipo === 'casa' ? 'casa' : tipo === 'oficina' ? 'oficina' : 'edificio';

type Props = {
  propiedad: Pick<PropiedadResumen, 'portada' | 'tipo' | 'ilustracion'>;
  className?: string;
  sizes?: string;
  priority?: boolean;
};

/** Foto real si existe; si no, la ilustración de marca de la propiedad. */
export function PropertyMedia({ propiedad, className, sizes = '(max-width: 700px) 100vw, 33vw', priority = false }: Props) {
  const foto = propiedad.portada;
  if (foto) {
    // La tarjeta ya enlaza con su título: la imagen es complementaria.
    return <Image src={foto} alt="" fill sizes={sizes} className={className} preload={priority} />;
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
