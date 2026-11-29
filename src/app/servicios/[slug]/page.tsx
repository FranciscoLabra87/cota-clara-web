import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EjemploInformeValor } from '@/components/EjemploInformeValor';
import { Icon } from '@/components/Icon';
import { LeadForm } from '@/components/LeadForm';
import { PageHero } from '@/components/PageHero';
import { SectionHead } from '@/components/SectionHead';
import { buscarServicio, servicios } from '@/data/services';
import { comunas } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';
import '@/styles/blocks/owner-services.css';

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return servicios.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const s = buscarServicio(slug);
  if (!s) return { title: 'Servicio no encontrado' };
  return metadatosPagina(s.seo.titulo, s.seo.descripcion, `/servicios/${s.slug}`);
}

export default async function ServicioPage({ params }: Params) {
  const { slug } = await params;
  const s = buscarServicio(slug);
  if (!s) notFound();
  const otros = servicios.filter((o) => o.slug !== s.slug);
  const esCorretaje = s.slug === 'corretaje';
  const esTasacion = s.slug === 'tasaciones';
  const paraPropietarios = esCorretaje || esTasacion;
  const accion = esCorretaje ? 'Quiero vender' : esTasacion ? 'Solicitar tasación' : 'Enviar consulta';

  return (
    <div className={paraPropietarios ? 'owner-service' : undefined}>
      <PageHero
        migas={[{ href: '/', label: 'Inicio' }, ...(paraPropietarios ? [{ href: '/vender-y-tasar', label: 'Vender y tasar' }] : []), { label: s.nombre }]}
        title={esTasacion ? 'Conoce el valor de mercado de tu propiedad' : s.titular}
        lead={esTasacion ? 'Recibe un rango de valor respaldado por comparables y un precio recomendado para publicar.' : s.bajada}
      >
        <div className="page-hero__actions">
          <a className="button button--primary" href="#solicitud">
            {accion}
            <Icon name="arrow" className="button__icon" />
          </a>
          {esTasacion ? <a className="button button--outline-light" href="#informe-titulo">Ver informe de ejemplo</a> : null}
        </div>
      </PageHero>

      {esTasacion ? (
        <section className="section section--after-hero section--tint owner-service__report" aria-labelledby="informe-titulo">
          <div className="container report">
            <div className="report__copy">
              <h2 className="report__title" id="informe-titulo">Así se lee un informe de tasación</h2>
              <p className="report__lead">El rango se estima a partir de comparables del sector, con ajustes por superficie, estado y características del inmueble.</p>
              <p>El precio sugerido es una recomendación para salir al mercado. El equipo te explica los supuestos del análisis y cómo se llegó a ese precio.</p>
              {/* Las mismas comunas del formulario de tasación (site.ts). */}
              <p>
                Tasamos casas, departamentos y oficinas en {comunas.slice(0, -1).join(', ')} y {comunas[comunas.length - 1]}. Si tu propiedad está en otra comuna,
                escríbenos y te confirmamos la cobertura. Si está en Las Condes, revisa cómo hacemos la{' '}
                <Link href="/servicios/tasaciones/las-condes">tasación de propiedades en Las Condes</Link>.
              </p>
              <a className="button button--dark" href="#incluye-titulo">Ver alcance y honorarios</a>
            </div>
            <EjemploInformeValor />
          </div>
        </section>
      ) : null}

      <section className={esTasacion ? 'section' : 'section section--after-hero'} aria-labelledby="incluye-titulo">
        <div className="container split">
          <div className="split__main">
            <SectionHead
              id="incluye-titulo"
              eyebrow={paraPropietarios ? undefined : s.nombre}
              title={esTasacion ? 'Qué incluye la tasación' : esCorretaje ? 'Qué incluye el corretaje' : 'Qué incluye'}
            />
            <ul className="checklist checklist--grid">
              {s.incluye.map((item) => (
                <li key={item} className="checklist__item">
                  <Icon name="check" className="checklist__icon" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="split__aside">
            <div className="fees" id="honorarios">
              <h2 className="fees__title">Qué cobramos y por qué</h2>
              <dl className="fees__list">
                {s.honorarios.map((h) => (
                  <div key={h.concepto} className="fees__item">
                    <dt className="fees__concept">{h.concepto}</dt>
                    <dd className="fees__detail">{h.detalle}</dd>
                  </div>
                ))}
              </dl>
              <p className="fees__note">Valores referenciales. Te entregamos los honorarios por escrito, sin letra chica, antes de firmar.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--tint" aria-labelledby="pasos-titulo">
        <div className="container">
          <SectionHead id="pasos-titulo" eyebrow="Proceso" title="Cómo lo hacemos" />
          <ol className="process">
            {s.pasos.map((p, i) => (
              <li key={p.titulo} className="process__step">
                <span className="process__number">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="process__title">{p.titulo}</h3>
                <p className="process__text">{p.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section" aria-labelledby="solicitud-titulo" id={paraPropietarios ? undefined : 'solicitud'}>
        <div className="container split split--center">
          <div className="split__main">
            <SectionHead id="solicitud-titulo" eyebrow="Antes de empezar" title="Preguntas frecuentes" />
            <div className="faq">
              {s.preguntas.map((q) => (
                <details key={q.pregunta} className="faq__item">
                  <summary className="faq__question">
                    <h3 className="faq__question-text">{q.pregunta}</h3>
                    <Icon name="plus" className="faq__icon" />
                  </summary>
                  <p className="faq__answer">{q.respuesta}</p>
                </details>
              ))}
            </div>
          </div>
          <div className="split__aside" id={paraPropietarios ? 'solicitud' : undefined}>
            <LeadForm
              variante={s.formulario}
              titulo={esCorretaje ? 'Cuéntanos qué propiedad quieres vender' : esTasacion ? 'Solicita tu tasación' : `Conversemos sobre ${s.nombre.toLowerCase()}`}
              bajada={paraPropietarios ? 'Te contactaremos para confirmar el alcance del servicio en tu comuna.' : 'Te contactaremos para revisar tu solicitud.'}
              boton={esCorretaje ? 'Enviar solicitud de venta' : accion}
              motivoTasacion={esCorretaje ? 'Vender' : undefined}
              captacion={esCorretaje}
            />
          </div>
        </div>
      </section>

      <section className="section section--tint" aria-labelledby="otros-titulo">
        <div className="container">
          <SectionHead id="otros-titulo" eyebrow="Servicios" title="Otros servicios" />
          <ul className="services">
            {otros.map((o) => (
              <li key={o.slug} className="service-card">
                <span className="service-card__icon">
                  <Icon name={o.icono} />
                </span>
                <h3 className="service-card__title">{o.nombre}</h3>
                <p className="service-card__text">{o.resumen}</p>
                <Link className="service-card__link link-arrow" href={`/servicios/${o.slug}`}>
                  Conocer más
                  <Icon name="arrow" className="link-arrow__icon" />
                  <span className="visually-hidden"> sobre {o.nombre}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
