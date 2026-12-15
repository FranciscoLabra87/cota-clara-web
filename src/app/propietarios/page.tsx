import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { Illustration } from '@/components/Illustration';
import { LeadForm } from '@/components/LeadForm';
import { SectionHead } from '@/components/SectionHead';
import { site, whatsappHref } from '@/data/site';
import { PLAZO_ESTIMACION } from '@/lib/propietarios';

// La landing para captar propietarios: el destino de las campañas dirigidas a
// dueños y el enlace «Vende o arrienda tu propiedad» del menú. Lo que llega
// entra a Solicitudes como una tasación con motivo «Estimación gratis · …».

export const metadata: Metadata = {
  title: 'Vende o arrienda tu propiedad · Estimación gratis',
  description: `Cuéntanos de tu propiedad y te enviamos una estimación de valor gratis en ${PLAZO_ESTIMACION}, sin compromiso. Después, si quieres, la vendemos o arrendamos por ti.`,
  alternates: { canonical: '/propietarios' },
};

const recibes = [
  'Rango de valor referencial de venta o de arriendo',
  'Las propiedades comparables del sector que usamos',
  'Precio de publicación recomendado',
  'Una llamada para explicártelo y resolver dudas',
];

const caminos = [
  {
    titulo: 'Si quieres vender',
    puntos: [
      'Informe de valor con comparables antes de publicar',
      'Fotografía profesional y plano de la propiedad',
      'Difusión en portales y en nuestra red de corredores',
      'Filtro de interesados y visitas acompañadas',
      'Reporte semanal de visitas, consultas y ofertas',
      'Acompañamiento legal hasta la escritura',
    ],
    enlace: { href: '/servicios/corretaje', label: 'Cómo vendemos' },
  },
  {
    titulo: 'Si quieres arrendar',
    puntos: [
      'Canon de arriendo estimado con el mercado del sector',
      'Publicación y agenda de visitas',
      'Evaluación de los arrendatarios antes de firmar',
      'Contrato, garantías e inventario',
      'Si lo prefieres, administración mensual completa',
    ],
    enlace: { href: '/servicios/gestion-patrimonial', label: 'Cómo administramos' },
  },
];

const pasos = [
  { titulo: 'Nos cuentas', texto: 'Llenas el formulario en dos minutos: tipo de propiedad, comuna y cómo contactarte.' },
  { titulo: 'Te llamamos', texto: 'Dentro de un día hábil confirmamos contigo los datos de la propiedad.' },
  { titulo: 'Estimación', texto: `Te enviamos el rango de valor y el precio recomendado en ${PLAZO_ESTIMACION}.` },
  { titulo: 'Tú decides', texto: 'Si te hace sentido, visitamos la propiedad y preparamos la publicación. Si no, no pasa nada.' },
];

const preguntas = [
  {
    pregunta: '¿La estimación tiene algún costo?',
    respuesta:
      'No. Es una estimación referencial que hacemos con los datos de tu propiedad y las operaciones del sector, sin visita. Si necesitas un informe formal con visita técnica, por ejemplo para una herencia o una partición, te cotizamos la tasación por separado.',
  },
  {
    pregunta: '¿Me obliga a publicar con ustedes?',
    respuesta: 'No. La estimación es tuya y la puedes usar como quieras. Si después decides vender o arrendar con nosotros, la conversamos.',
  },
  {
    pregunta: '¿Qué diferencia hay entre la estimación y una tasación?',
    respuesta:
      'La estimación se hace por escritorio y da un rango referencial. La tasación incluye visita técnica, comparables verificados uno a uno y un informe por escrito con sus supuestos y limitaciones.',
  },
  {
    pregunta: '¿Cuánto cobran por vender o arrendar?',
    respuesta: 'Te entregamos los honorarios por escrito, sin letra chica, antes de firmar cualquier cosa. Puedes ver los valores de referencia en la página de corretaje.',
  },
  {
    pregunta: '¿Necesito darles exclusividad?',
    respuesta:
      'Te recomendamos un mandato con plazo definido, porque nos permite invertir en fotografía y difusión, pero lo conversamos según tu caso.',
  },
];

export default function PropietariosPage() {
  return (
    <>
      <section className="page-hero propietarios" aria-labelledby="propietarios-titulo">
        <div className="page-hero__media" aria-hidden="true">
          <Illustration variant="skyline" seed={7} tono="atardecer" className="page-hero__art" />
        </div>
        <div className="container propietarios__inner">
          <div className="propietarios__copy">
            <span className="eyebrow eyebrow--light">Para propietarios</span>
            <h1 className="page-hero__title" id="propietarios-titulo">
              Vende o arrienda tu propiedad sabiendo cuánto vale
            </h1>
            <p className="page-hero__lead">
              Cuéntanos de tu propiedad y te enviamos una estimación de valor gratis en {PLAZO_ESTIMACION}. Sin compromiso de publicar con
              nosotros.
            </p>
            <ul className="appraisal__list propietarios__lista">
              <li>
                <Icon name="check" /> Rango de valor y precio de publicación recomendado
              </li>
              <li>
                <Icon name="check" /> Basado en propiedades comparables de tu sector
              </li>
              <li>
                <Icon name="check" /> Más de 10 años de experiencia del equipo
              </li>
            </ul>
          </div>
          <div className="propietarios__form" id="estimacion">
            <LeadForm
              variante="propietario"
              titulo="Pide tu estimación gratis"
              bajada={`Te la enviamos en ${PLAZO_ESTIMACION}, desde que confirmamos los datos contigo.`}
              boton="Quiero mi estimación"
            />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="recibes-titulo">
        <div className="container">
          <SectionHead
            id="recibes-titulo"
            eyebrow="Estimación gratis"
            title="Qué recibes, sin costo"
            lead="Un número solo no sirve para decidir. Te mostramos de dónde sale y qué precio conviene."
          />
          <ul className="checklist checklist--grid">
            {recibes.map((item) => (
              <li key={item} className="checklist__item">
                <Icon name="check" className="checklist__icon" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section section--tint" aria-labelledby="caminos-titulo">
        <div className="container">
          <SectionHead
            id="caminos-titulo"
            eyebrow="Después de la estimación"
            title="Si decides seguir con nosotros"
            lead="Vender o arrendar: cada camino parte por entender el valor."
          />
          <ul className="propietarios__caminos">
            {caminos.map((c) => (
              <li key={c.titulo} className="propietarios__camino">
                <h3 className="propietarios__camino-titulo">{c.titulo}</h3>
                <ul className="checklist">
                  {c.puntos.map((p) => (
                    <li key={p} className="checklist__item">
                      <Icon name="check" className="checklist__icon" />
                      {p}
                    </li>
                  ))}
                </ul>
                <Link className="link-arrow propietarios__camino-enlace" href={c.enlace.href}>
                  {c.enlace.label}
                  <Icon name="arrow" className="link-arrow__icon" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" aria-labelledby="pasos-titulo">
        <div className="container">
          <SectionHead center id="pasos-titulo" eyebrow="Cómo funciona" title="De tu solicitud a la estimación" />
          <ol className="process">
            {pasos.map((p, i) => (
              <li key={p.titulo} className="process__step">
                <span className="process__number">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="process__title">{p.titulo}</h3>
                <p className="process__text">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--flush" aria-labelledby="preguntas-titulo">
        <div className="container faq-layout">
          <SectionHead id="preguntas-titulo" eyebrow="Preguntas frecuentes" title="Antes de pedirla" />
          <div className="faq">
            {preguntas.map((q) => (
              <details key={q.pregunta} className="faq__item">
                <summary className="faq__question">
                  {q.pregunta}
                  <Icon name="plus" className="faq__icon" />
                </summary>
                <p className="faq__answer">{q.respuesta}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--flush" aria-labelledby="cierre-titulo">
        <div className="container">
          <div className="talk">
            <div className="talk__copy">
              <span className="eyebrow eyebrow--light">¿Prefieres conversar?</span>
              <h2 className="talk__title" id="cierre-titulo">
                Háblanos de tu propiedad
              </h2>
              <p className="talk__lead">Escríbenos por WhatsApp o llámanos, y vemos tu caso contigo.</p>
            </div>
            <div className="talk__channels">
              <a className="button button--primary" href="#estimacion">
                Pedir mi estimación gratis
                <Icon name="arrow" className="button__icon" />
              </a>
              <a
                className="talk__channel"
                href={whatsappHref('Hola, tengo una propiedad y quiero saber cuánto vale.')}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="whatsapp" /> WhatsApp
              </a>
              <a className="talk__channel" href={`tel:${site.telefonoHref}`}>
                <Icon name="phone" /> {site.telefono}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
