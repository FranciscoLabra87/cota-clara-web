import { FormularioRequisitos, type PropiedadConsultada } from './FormularioRequisitos';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { PageHero } from './PageHero';
import { site } from '@/data/site';
import type { Perfil } from '@/lib/requisitos';

const CABEZA: Record<Perfil, { titulo: string; bajada: string; marca: string }> = {
  arriendo: {
    titulo: 'Requisitos para visitar',
    bajada: 'Seis preguntas y coordinamos tu visita. Te toma menos de un minuto.',
    marca: 'Con estos datos revisamos que la propiedad calce contigo antes de visitarla. Así nadie pierde el viaje.',
  },
  venta: {
    titulo: 'Solicita tu visita',
    bajada: 'Seis preguntas y coordinamos tu visita. Te toma menos de un minuto.',
    marca: 'Con estos datos preparamos la visita a tu medida y te confirmamos el día y la hora.',
  },
  comercial: {
    titulo: 'Solicita tu visita',
    bajada: 'Cinco preguntas y coordinamos tu visita. Te toma menos de un minuto.',
    marca: 'Con estos datos preparamos la visita a tu medida y te confirmamos el día y la hora.',
  },
};

/**
 * La página del formulario para visitar, con o sin la propiedad del enlace.
 * El perfil sale de la propiedad: requisitos para un arriendo de vivienda,
 * solicitud de visita para lo demás.
 */
export function PaginaRequisitos({ propiedad, perfil = 'arriendo' }: { propiedad?: PropiedadConsultada; perfil?: Perfil }) {
  const cabeza = CABEZA[perfil];
  return (
    <>
      <PageHero
        compacto
        migas={[{ href: '/', label: 'Inicio' }, { label: cabeza.titulo }]}
        title={cabeza.titulo}
        lead={cabeza.bajada}
      />
      <section className="section section--after-hero section--tint">
        <div className="container">
          <div className="requisitos">
            <aside className="requisitos__marca">
              <Logo variant="negativo" className="requisitos__logo" />
              <p className="requisitos__marca-texto">{cabeza.marca}</p>
              <ul className="requisitos__lista">
                <li className="requisitos__punto">
                  <Icon name="shield" className="requisitos__punto-icono" />
                  Tus datos los ve solo el equipo de Cota Clara.
                </li>
                <li className="requisitos__punto">
                  <Icon name="clock" className="requisitos__punto-icono" />
                  Te respondemos dentro de un día hábil.
                </li>
                <li className="requisitos__punto">
                  <Icon name="doc" className="requisitos__punto-icono" />
                  Los documentos se piden después, no ahora.
                </li>
              </ul>
              <p className="requisitos__lema">{site.lema}</p>
            </aside>
            <FormularioRequisitos propiedad={propiedad} perfil={perfil} />
          </div>
        </div>
      </section>
    </>
  );
}
