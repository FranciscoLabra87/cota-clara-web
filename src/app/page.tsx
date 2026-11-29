import Link from 'next/link';
import { preload } from 'react-dom';
import { EjemploInformeValor } from '@/components/EjemploInformeValor';
import { Icon, type IconName } from '@/components/Icon';
import { HeroStats } from '@/components/HeroStats';
import { Illustration } from '@/components/Illustration';
import { JsonLd } from '@/components/JsonLd';
import { LeadForm } from '@/components/LeadForm';
import { PartnersCarousel } from '@/components/PartnersCarousel';
import { PropertyCard } from '@/components/PropertyCard';
import { PropertyMap, type MapProperty } from '@/components/PropertyMap';
import { SearchBar } from '@/components/SearchBar';
import { SectionHead } from '@/components/SectionHead';
import { comunasDisponibles, segmentos, tituloPropiedad } from '@/data/properties';
import { servicios } from '@/data/services';
import { mapaHref, site, whatsappHref } from '@/data/site';
import { formatPrecio } from '@/lib/format';
import { metadatosPagina } from '@/lib/metadata';
import { resumenesPublicados, vitrina } from '@/lib/propiedades';

// La portada muestra una vitrina por segmento y cuenta propiedades por comuna, así que
// también lee de D1 en cada visita.
export const dynamic = 'force-dynamic';

export const metadata = {
  ...metadatosPagina(
    'Corredora de propiedades y tasaciones en Santiago · Cota Clara',
    'Corretaje, tasaciones y administración de arriendos en Santiago, Viña del Mar y Quilpué. Equipo con más de 10 años de experiencia. Escríbenos por WhatsApp.',
    '/',
  ),
  title: { absolute: 'Corredora de propiedades y tasaciones en Santiago · Cota Clara' },
};

const pilares: { icono: IconName; titulo: string; texto: string }[] = [
  { icono: 'target', titulo: 'Precisión técnica', texto: 'Valoramos con comparables reales y metodología, no con intuición.' },
  { icono: 'doc', titulo: 'Transparencia', texto: 'Te mostramos qué sabemos, qué no y por qué recomendamos lo que recomendamos.' },
  { icono: 'shield', titulo: 'Experiencia', texto: 'Acompañamos cada etapa, desde la tasación hasta la firma de la escritura.' },
];

const pasos = [
  { titulo: 'Diagnóstico', texto: 'Entendemos tu objetivo y visitamos la propiedad.' },
  { titulo: 'Informe de valor', texto: 'Rango de precio, comparables y escenarios.' },
  { titulo: 'Estrategia', texto: 'Definimos contigo precio, difusión y plazos.' },
  { titulo: 'Ejecución y seguimiento', texto: 'Reporte semanal y ajustes con evidencia.' },
];

const preguntas = [
  {
    pregunta: '¿Por qué hacer una tasación antes de publicar?',
    respuesta:
      'Porque publicar con un precio mal calibrado alarga los plazos y debilita la negociación. El informe de valor te da un rango defendible y una estrategia antes de salir al mercado.',
  },
  {
    pregunta: '¿Cuánto cobran?',
    respuesta: 'Publicamos nuestros honorarios y te los entregamos por escrito antes de firmar. Revisa el detalle en cada servicio.',
  },
  {
    pregunta: '¿En qué comunas trabajan?',
    respuesta: 'Publicamos propiedades en distintas comunas de las regiones Metropolitana, de Valparaíso y de Coquimbo. Revisa el buscador para ver la oferta disponible y consúltanos por otras zonas.',
  },
  {
    pregunta: '¿Qué recibo cada semana mientras vendo?',
    respuesta: 'Un reporte con visitas, consultas calificadas, ofertas, comentarios de los interesados y nuestra recomendación: mantener, ajustar la presentación o revisar el precio.',
  },
];

export default async function HomePage() {
  // La foto del hero es un fondo CSS: sin esto el navegador la descubre recién al aplicar el CSS, y es la que define el LCP.
  // Va antes de leer D1 para que React alcance a ponerla en el <head>.
  preload('/images/santiago-hero.webp', { as: 'image', fetchPriority: 'high' });
  const propiedades = await resumenesPublicados();
  // Una vitrina por segmento; la que no tiene propiedades publicadas no se muestra.
  const vitrinas = (['usado', 'nuevo'] as const)
    .map((condicion) => ({ condicion, lista: vitrina(propiedades, condicion) }))
    .filter((v) => v.lista.length > 0);
  const comunasConPropiedades = comunasDisponibles(propiedades);
  const propiedadesMapa: MapProperty[] = propiedades.flatMap((p) =>
    p.latitud != null && p.longitud != null && Number.isFinite(p.latitud) && Number.isFinite(p.longitud)
      ? [{
          slug: p.slug,
          titulo: tituloPropiedad(p),
          comuna: p.comuna,
          sector: p.sector,
          latitud: p.latitud,
          longitud: p.longitud,
          precio: formatPrecio(p.precio),
          operacion: p.operacion,
        }]
      : [],
  );

  return (
    <>
      {/* WebSite le dice a Google el nombre del sitio: «Cota Clara», no la bajada. */}
      <JsonLd datos={{ '@context': 'https://schema.org', '@type': 'WebSite', name: site.nombre, url: site.url }} />
      <JsonLd
        datos={{
          '@context': 'https://schema.org',
          '@type': 'RealEstateAgent',
          // La marca es «Cota Clara». «Patrimonio Inmobiliario» es la bajada y además
          // el nombre de otra inmobiliaria de Las Condes.
          name: site.nombre,
          url: site.url,
          image: `${site.url}/og.png`,
          logo: `${site.url}/icon.svg`,
          email: site.email,
          telephone: site.telefonoHref,
          address: {
            '@type': 'PostalAddress',
            // TODO(dueño): agregar el número de oficina cuando esté confirmado.
            streetAddress: site.calle,
            addressLocality: site.comuna,
            addressRegion: 'Región Metropolitana',
            addressCountry: 'CL',
          },
          hasMap: mapaHref,
          slogan: site.lema,
          // El horario de site.ts: lunes a viernes de 9:00 a 18:30. Los sábados son con cita, sin horario fijo.
          openingHoursSpecification: [
            {
              '@type': 'OpeningHoursSpecification',
              dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
              opens: '09:00',
              closes: '18:30',
            },
          ],
          areaServed: [
            { '@type': 'AdministrativeArea', name: 'Región Metropolitana' },
            { '@type': 'AdministrativeArea', name: 'Región de Valparaíso' },
            { '@type': 'AdministrativeArea', name: 'Región de Coquimbo' },
            ...comunasConPropiedades.map((c) => ({ '@type': 'City', name: c })),
          ],
          sameAs: [site.facebook, site.instagram],
        }}
      />

      <section className="hero" aria-labelledby="hero-titulo">
        <div className="hero__media" aria-hidden="true">
          <Illustration variant="skyline" seed={8} tono="atardecer" className="hero__art" />
          <div className="hero__photo" />
        </div>
        <div className="hero__overlay" aria-hidden="true" />
        <div className="hero__inner container">
          <div className="hero__content">
            <h1 className="hero__title" id="hero-titulo">
              Tu patrimonio inmobiliario, <span className="hero__title-emphasis">con respaldo.</span>
            </h1>
            <p className="hero__lead">
              Encuentra una propiedad o conoce el valor de la tuya con comparables de mercado.
            </p>
          </div>
          <div className="hero__search">
            <SearchBar comunas={{
              arriendo: comunasDisponibles(propiedades.filter((p) => p.operacion === 'arriendo')),
              venta: comunasDisponibles(propiedades.filter((p) => p.operacion === 'venta')),
            }} />
            <Link className="button button--outline-light" href="/servicios/tasaciones">
              Tasar mi propiedad
              <Icon name="arrow" className="button__icon" />
            </Link>
          </div>
        </div>
      </section>

      {vitrinas.map(({ condicion, lista }, i) => {
        const segmento = segmentos[condicion];
        return (
          // La segunda va pegada a la primera: son dos vitrinas seguidas, no dos bandas.
          <section key={condicion} className={i > 0 ? 'section section--vitrina section--flush' : 'section section--vitrina'} aria-labelledby={`vitrina-${condicion}-titulo`}>
            <div className="container">
              <SectionHead
                id={`vitrina-${condicion}-titulo`}
                title={segmento.label}
                link={{ href: segmento.href, label: condicion === 'nuevo' ? 'Ver todos los proyectos' : 'Ver todas las propiedades usadas' }}
              />
              <ul className="properties">
                {lista.map((p) => (
                  <li key={p.slug} className="properties__item">
                    <PropertyCard propiedad={p} />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        );
      })}

      <section className="section section--tint" aria-labelledby="informe-titulo">
        <div className="container report">
          <div className="report__copy">
            <h2 className="report__title" id="informe-titulo">
              Qué incluye una tasación de Cota Clara
            </h2>
            <p className="report__lead">
              Seleccionamos operaciones comparables por sector y tipo de propiedad. Ajustamos el valor según superficie, estado y otras diferencias, y explicamos los supuestos en el informe.
            </p>
            <ul className="checklist">
              {['Comparables verificados', 'Rango bajo, base y alto', 'Supuestos y limitaciones a la vista', 'Reunión para explicártelo'].map((t) => (
                <li key={t} className="checklist__item">
                  <Icon name="check" className="checklist__icon" />
                  {t}
                </li>
              ))}
            </ul>
            <Link className="button button--dark" href="/servicios/tasaciones#solicitud">
              Solicitar tasación
              <Icon name="arrow" className="button__icon" />
            </Link>
          </div>

          <EjemploInformeValor />
        </div>
      </section>

      <section className="section" aria-labelledby="concepto-titulo">
        <div className="container intro">
          <div className="intro__statement">
            <h2 className="intro__title" id="concepto-titulo">
              Precisión técnica para tu patrimonio
            </h2>
            <p className="intro__lead">{site.concepto}</p>
            <p className="intro__motto">{site.lema}</p>
          </div>
          <ul className="intro__pillars">
            {pilares.map((p) => (
              <li key={p.titulo} className="pillar">
                <span className="pillar__icon">
                  <Icon name={p.icono} />
                </span>
                <div className="pillar__body">
                  <h3 className="pillar__title">{p.titulo}</h3>
                  <p className="pillar__text">{p.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section section--tint" aria-labelledby="servicios-titulo">
        <div className="container">
          <SectionHead
            id="servicios-titulo"
            title="Servicios inmobiliarios"
          />
          <ul className="services">
            {servicios.map((s) => (
              <li key={s.slug} className="service-card">
                <span className="service-card__icon">
                  <Icon name={s.icono} />
                </span>
                <h3 className="service-card__title">{s.nombre}</h3>
                <p className="service-card__text">{s.resumen}</p>
                <Link className="service-card__link link-arrow" href={`/servicios/${s.slug}`}>
                  Conocer más
                  <Icon name="arrow" className="link-arrow__icon" />
                  <span className="visually-hidden"> sobre {s.nombre}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section section--dark appraisal-section" aria-labelledby="tasacion-titulo">
        <div className="container appraisal">
          <div className="appraisal__copy">
            <span className="eyebrow eyebrow--light">Tasaciones</span>
            <h2 className="appraisal__title" id="tasacion-titulo">
              ¿Cuánto vale realmente tu propiedad?
            </h2>
            <p className="appraisal__lead">
              Cuéntanos qué propiedad quieres tasar y para qué. Te contactamos para agendar la visita técnica.
            </p>
            <ul className="appraisal__list">
              <li>
                <Icon name="check" /> Para vender, arrendar, heredar o comprar con respaldo
              </li>
              <li>
                <Icon name="check" /> Visita técnica y comparables reales del sector
              </li>
              <li>
                <Icon name="check" /> El avalúo fiscal no es el valor comercial: te explicamos la diferencia
              </li>
            </ul>
          </div>
          <div className="appraisal__form">
            <LeadForm variante="tasacion" titulo="Solicita tu tasación" bajada="Te contactaremos para confirmar cobertura, alcance y plazo." boton="Solicitar tasación" />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="proceso-titulo">
        <div className="container">
          <SectionHead id="proceso-titulo" eyebrow="Cómo trabajamos" title="Primero entendemos el valor. Después tomamos la decisión." />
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

      <section className="section section--dark" aria-labelledby="equipo-titulo">
        <div className="container home-evidence">
          <SectionHead id="equipo-titulo" light title="El equipo que te acompaña" lead="Atendemos desde nuestra oficina en Las Condes. Coordinamos visitas, evaluamos el valor y hacemos seguimiento a tu operación." link={{ href: '/contacto#equipo', label: 'Hablar con el equipo' }} />
          <div className="home-evidence__details">
            <HeroStats />
            <PartnersCarousel />
          </div>
        </div>
      </section>

      {propiedadesMapa.length ? (
        <section className="section section--tint" aria-labelledby="comunas-titulo">
          <div className="container">
            <SectionHead id="comunas-titulo" eyebrow="Explora por comuna" title="Encuentra propiedades por ubicación" lead="Revisa las propiedades disponibles en cada comuna." />
            <PropertyMap propiedades={propiedadesMapa} />
          </div>
        </section>
      ) : null}

      <section className="section" aria-labelledby="faq-titulo">
        <div className="container faq-layout">
          <SectionHead id="faq-titulo" eyebrow="Lo que más nos preguntan" title="Preguntas frecuentes" />
          <div className="faq">
            {preguntas.map((q) => (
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
      </section>

      <section className="section section--flush" id="contacto" aria-labelledby="conversemos-titulo">
        <div className="container">
          <div className="talk">
            <div className="talk__copy">
              <span className="eyebrow eyebrow--light">¿Conversemos?</span>
              <h2 className="talk__title" id="conversemos-titulo">
                Cuéntanos qué necesitas
              </h2>
              <p className="talk__lead">Vender, arrendar, tasar o administrar: escríbenos y revisaremos tu caso contigo.</p>
              <div className="talk__channels">
                <a className="talk__channel" href={`mailto:${site.email}`}>
                  <Icon name="mail" /> {site.email}
                </a>
                <a className="talk__channel" href={whatsappHref()} target="_blank" rel="noopener noreferrer">
                  <Icon name="whatsapp" /> WhatsApp
                </a>
              </div>
              <p className="talk__lead">{site.horario}</p>
            </div>
            <div className="talk__form">
              <LeadForm variante="contacto" titulo="Hablemos de tu proyecto" bajada="Deja tu consulta y te responderemos por correo." boton="Enviar consulta" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
