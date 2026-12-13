import { FormularioRequisitos, type PropiedadConsultada } from './FormularioRequisitos';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { PageHero } from './PageHero';
import { site } from '@/data/site';

/** La página del formulario de requisitos, con o sin la propiedad del enlace. */
export function PaginaRequisitos({ propiedad }: { propiedad?: PropiedadConsultada }) {
  return (
    <>
      <PageHero
        compacto
        migas={[{ href: '/', label: 'Inicio' }, { label: 'Requisitos para visitar' }]}
        title="Requisitos para visitar"
        lead="Seis preguntas y coordinamos tu visita. Te toma menos de un minuto."
      />
      <section className="section section--after-hero section--tint">
        <div className="container">
          <div className="requisitos">
            <aside className="requisitos__marca">
              <Logo variant="negativo" className="requisitos__logo" />
              <p className="requisitos__marca-texto">
                Con estos datos revisamos que la propiedad calce contigo antes de visitarla. Así nadie pierde el viaje.
              </p>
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
            <FormularioRequisitos propiedad={propiedad} />
          </div>
        </div>
      </section>
    </>
  );
}
