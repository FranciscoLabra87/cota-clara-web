import type { Metadata } from 'next';
import { FormularioLlamada } from '@/components/FormularioLlamada';
import { Icon } from '@/components/Icon';
import { Illustration } from '@/components/Illustration';
import { site, whatsappHref } from '@/data/site';

// El formulario genérico para que un ejecutivo llame: compra, venta,
// arriendo, canje o tasación, residencial o comercial. Lo que llega entra a
// Solicitudes como una consulta con motivo «Llamada · …» (src/lib/llamada.ts).

export const metadata: Metadata = {
  title: 'Te llamamos · Asesoría inmobiliaria sin costo',
  description:
    'Cuéntanos qué buscas, si es residencial o comercial y en qué sector, y un ejecutivo de Cota Clara te llama dentro de un día hábil. Compra, venta, arriendo, canje y tasaciones.',
  alternates: { canonical: '/te-llamamos' },
};

export default function TeLlamamosPage() {
  return (
    <section className="page-hero llamada" aria-labelledby="llamada-titulo">
      <div className="page-hero__media" aria-hidden="true">
        <Illustration variant="skyline" seed={11} className="page-hero__art" />
      </div>
      <div className="container llamada__inner">
        <div className="llamada__copy">
          <span className="eyebrow eyebrow--light">Te llamamos</span>
          <h1 className="page-hero__title" id="llamada-titulo">
            Cuéntanos qué buscas y un ejecutivo te llama
          </h1>
          <p className="page-hero__lead">Responde cuatro preguntas. Dentro de un día hábil te llamamos para ver tu caso, sin costo ni compromiso.</p>
          <ul className="appraisal__list llamada__lista">
            <li>
              <Icon name="check" /> Compra, venta, arriendo y canje
            </li>
            <li>
              <Icon name="check" /> Propiedades residenciales y comerciales
            </li>
            <li>
              <Icon name="check" /> Tasaciones con respaldo técnico
            </li>
          </ul>
          <div className="llamada__canales">
            <a className="talk__channel" href={whatsappHref('Hola, quiero que un ejecutivo me contacte.')} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" /> WhatsApp
            </a>
            <a className="talk__channel" href={`tel:${site.telefonoHref}`}>
              <Icon name="phone" /> {site.telefono}
            </a>
          </div>
        </div>
        <div className="llamada__form" id="formulario">
          <FormularioLlamada />
        </div>
      </div>
    </section>
  );
}
