import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { CompartirPropiedad } from '@/components/CompartirPropiedad';
import { ContadorVisita } from '@/components/ContadorVisita';
import { BeneficiosProyecto, DistanciasProyecto, NumerosInversionista, RecorridosVirtuales } from '@/components/ExtrasProyecto';
import { Gallery, type GalleryItem } from '@/components/Gallery';
import { Icon } from '@/components/Icon';
import { Illustration } from '@/components/Illustration';
import { LeadForm } from '@/components/LeadForm';
import { MortgageCalculator } from '@/components/MortgageCalculator';
import { PageHero } from '@/components/PageHero';
import { PropertyCard } from '@/components/PropertyCard';
import { varianteTipo } from '@/components/PropertyMedia';
import { TablaTipologias } from '@/components/TablaTipologias';
import { PlanosTipologias } from '@/components/PlanosTipologias';
import { alianzaDe } from '@/data/alianzas';
import { extrasDe } from '@/data/extras-proyectos';
import { motivosFicha, tituloPropiedad, type Propiedad } from '@/data/properties';
import { site, whatsappHref } from '@/data/site';
import { formatMetros, formatNumero, formatPrecio, formatPrecioPropiedad, periodoPrecio, precioEsDesde, sinPrecio } from '@/lib/format';
import { numerosInversion } from '@/lib/inversion';
import { propiedadPorSlug, propiedadesPublicadas } from '@/lib/propiedades';
import { perfilVisita } from '@/lib/requisitos';
import { stockPublicoPorSlug, tipologiasConPlanoPublicas } from '@/lib/unidades';

type Params = { params: Promise<{ slug: string }> };

// Sin generateStaticParams: las fichas salen de D1 y se arman en cada visita,
// para que publicar desde el panel no dependa de un deploy.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = await propiedadPorSlug(slug);
  if (!p) return { title: 'Propiedad no encontrada' };

  // Sin monto el título queda en el nombre de la propiedad: «… · Consultar»
  // no le dice nada a quien ve el resultado en el buscador.
  const titulo = sinPrecio(p.precio) ? tituloPropiedad(p) : `${tituloPropiedad(p)} · ${formatPrecioPropiedad(p)}`;

  // La portada es la vista previa al compartir la ficha por WhatsApp o redes.
  // Su URL se arma con el host que recibió la visita y no con site.url: hasta
  // que el dominio propio apunte al sitio, una URL de cotaclara.cl no carga y
  // la vista previa saldría sin foto.
  const host = (await headers()).get('host');
  const portada = p.imagenes?.[0] && host ? `https://${host}${p.imagenes[0]}` : null;
  // Sin fotos, la vista previa es la imagen de marca, no la primera foto que
  // encuentre el robot de la red social.
  const vistaPrevia = portada ?? (host ? `https://${host}/og.png` : '/og.png');

  return {
    title: titulo,
    description: p.resumen,
    // La canónica sí va al dominio propio (metadataBase): es la que deben
    // guardar los buscadores, aunque la ficha se abra desde otra dirección.
    alternates: { canonical: `/propiedades/${p.slug}` },
    // Next no mezcla este bloque con el del layout: lo reemplaza entero, así
    // que el nombre del sitio y el idioma se repiten acá.
    openGraph: {
      type: 'website',
      locale: 'es_CL',
      siteName: 'Cota Clara · Patrimonio Inmobiliario',
      title: titulo,
      description: p.resumen,
      images: [{ url: vistaPrevia, alt: tituloPropiedad(p) }],
    },
    twitter: {
      card: 'summary_large_image',
      title: titulo,
      description: p.resumen,
      images: [vistaPrevia],
    },
  };
}

function galeria(p: Propiedad): GalleryItem[] {
  const tope = p.tipo === 'oficina' ? 4 : undefined;
  const imagenes = tope ? p.imagenes?.slice(0, tope) : p.imagenes;
  const alts = tope ? p.altImagenes?.slice(0, tope) : p.altImagenes;
  if (imagenes?.length) {
    return imagenes.map((src, i) => {
      // El alt que se escribió al cargar la foto describe lo que se ve; el
      // genérico solo sirve cuando no hay ninguno.
      const propio = alts?.[i]?.trim();
      return {
        kind: 'foto' as const,
        src,
        label: propio || `Foto ${i + 1}`,
        alt: propio ? `${propio} · ${tituloPropiedad(p)}` : `${tituloPropiedad(p)}, foto ${i + 1} de ${imagenes.length}`,
      };
    });
  }
  const fotos: GalleryItem[] = [
    { kind: 'ilustracion', label: 'Fachada', variant: varianteTipo(p.tipo), seed: p.ilustracion.seed, tono: p.ilustracion.tono },
    {
      kind: 'ilustracion',
      label: 'Vista al atardecer',
      variant: varianteTipo(p.tipo),
      seed: p.ilustracion.seed,
      tono: p.ilustracion.tono === 'dia' ? 'atardecer' : 'dia',
    },
  ];
  const items = [...fotos];
  if (p.superficieUtil > 0) {
    items.push({
      kind: 'ilustracion',
      label: 'Planta referencial',
      variant: 'plano',
      dormitorios: p.dormitorios,
      superficie: p.superficieUtil,
      planta: p.tipo === 'oficina' ? 'oficina' : 'vivienda',
    });
  }
  return items;
}

export default async function PropiedadPage({ params }: Params) {
  const { slug } = await params;
  const p = await propiedadPorSlug(slug);
  if (!p) notFound();

  const periodo = periodoPrecio(p.precio);
  const desde = precioEsDesde(p);
  const catalogo = p.tipo === 'oficina'
    ? { href: '/oficinas', label: 'Oficinas' }
    : { href: '/propiedades', label: 'Propiedades' };
  const esProyecto = p.condicion === 'nuevo' && p.operacion === 'venta';
  // Toda ficha lleva su botón para visitar. Un arriendo de vivienda parte por
  // los requisitos; lo demás, por la solicitud de visita. Mismo formulario.
  const esArriendo = perfilVisita(p) === 'arriendo';
  const visitar = esArriendo ? 'Requisitos para visitar' : 'Solicitar visita';
  const alianza = alianzaDe(p.slug);
  const extras = extrasDe(p.slug);
  // Los números del inversionista solo van en una venta en UF con precio: es
  // lo mismo que pide el simulador de dividendo.
  const numeros = extras && p.operacion === 'venta' && p.precio.moneda === 'UF' && !sinPrecio(p.precio)
    ? numerosInversion(p.precio.valor, extras.arriendoUF)
    : null;
  const [stock, tipologias, publicadas] = await Promise.all([
    p.stock?.total ? stockPublicoPorSlug(p.slug) : null,
    esProyecto ? tipologiasConPlanoPublicas(p.slug) : [],
    propiedadesPublicadas(),
  ]);
  // Antes bastaba con compartir comuna u operación, así que la ficha de un
  // departamento de 2 dormitorios cerraba recomendando tres locales
  // comerciales. El tipo ahora no se negocia; dentro de ese grupo pesan la
  // operación, la comuna y un precio parecido, en ese orden.
  const precioCerca = (o: Propiedad) =>
    o.precio.moneda === p.precio.moneda && Math.abs(o.precio.valor - p.precio.valor) <= p.precio.valor * 0.35;
  const parecido = (o: Propiedad) =>
    (o.operacion === p.operacion ? 4 : 0) + (o.comuna === p.comuna ? 2 : 0) + (precioCerca(o) ? 1 : 0);
  const relacionadas = publicadas
    .filter((o) => o.slug !== p.slug && o.tipo === p.tipo)
    .sort((a, b) => parecido(b) - parecido(a) || b.publicada.localeCompare(a.publicada))
    .slice(0, 3);

  const ficha = [
    p.dormitorios > 0 ? { icono: 'bed' as const, label: 'Dormitorios', valor: String(p.dormitorios) } : null,
    p.banos > 0 ? { icono: 'bath' as const, label: 'Baños', valor: String(p.banos) } : null,
    p.estacionamientos > 0 ? { icono: 'car' as const, label: 'Estacionamientos', valor: String(p.estacionamientos) } : null,
    p.superficieUtil > 0 ? { icono: 'area' as const, label: 'Superficie útil', valor: `${formatNumero(p.superficieUtil)} m²` } : null,
    p.terreno && p.terreno > 0
      ? { icono: 'area' as const, label: 'Terreno', valor: `${formatNumero(p.terreno)} m²` }
      : p.superficieTotal > p.superficieUtil ? { icono: 'area' as const, label: 'Superficie total', valor: `${formatNumero(p.superficieTotal)} m²` } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  const datos = [
    p.orientacion ? { label: 'Orientación', valor: p.orientacion } : null,
    p.anio > 0 ? { label: 'Año de construcción', valor: String(p.anio) } : null,
    p.piso ? { label: 'Piso', valor: String(p.piso) } : null,
    p.bodegas > 0 ? { label: 'Bodegas', valor: String(p.bodegas) } : null,
    // Con las dos medidas va una sola línea; con una sola, se dice cuál es.
    p.frente && p.fondo
      ? { label: 'Dimensiones del terreno', valor: `${formatMetros(p.frente)} de frente × ${formatMetros(p.fondo)} de fondo` }
      : p.frente
        ? { label: 'Frente del terreno', valor: formatMetros(p.frente) }
        : p.fondo
          ? { label: 'Fondo del terreno', valor: formatMetros(p.fondo) }
          : null,
    p.gastosComunes ? { label: 'Gastos comunes', valor: `$${formatNumero(p.gastosComunes)} aprox.` } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <>
      <ContadorVisita slug={p.slug} />
      <PageHero
        migas={[{ href: '/', label: 'Inicio' }, catalogo, { label: tituloPropiedad(p) }]}
        title={tituloPropiedad(p)}
        compacto
      >
        <div className="property-head">
          <div className="property-head__meta">
            <span className={`badge badge--${p.operacion}`}>{p.operacion === 'venta' ? 'En venta' : 'En arriendo'}</span>
            {p.etiquetas.map((e) => (
              <span key={e} className="badge badge--outline-light">
                {e}
              </span>
            ))}
            {alianza ? (
              <span className="property-head__alianza">
                <span className="property-head__alianza-texto">En alianza con</span>
                <Image
                  className={`property-head__alianza-logo${alianza.horizontal ? ' property-head__alianza-logo--horizontal' : ''}`}
                  src={alianza.logo}
                  alt={alianza.nombre}
                  width={alianza.ancho}
                  height={alianza.alto}
                />
              </span>
            ) : null}
            {tipologias.length ? (
              <a className="button button--outline-light button--sm" href="#tipologias">
                Ver tipologías
              </a>
            ) : null}
          </div>
          <div className="property-head__cierre">
            <p className="property-head__price">
              {desde ? <span className="property-head__desde">Desde </span> : null}
              {formatPrecio(p.precio)}
              {periodo ? <span className="property-head__period"> {periodo}</span> : null}
            </p>
            {/* El propósito de la ficha: que pidan información o una reunión. Llevan al formulario de la columna. */}
            <div className="property-head__acciones">
              <a className="button button--primary" href="#solicitar">
                Pedir información
              </a>
              <a className="button button--outline-light" href="#solicitar-reunion">
                Agendar una reunión
              </a>
              {/* Sin prefetch: el formulario es dinámico y precargarlo en cada
                  vista de la ficha gastaría CPU del Worker por nada. */}
              <Link className="button button--outline-light" href={`/requisitos/${p.slug}`} prefetch={false}>
                {visitar}
              </Link>
            </div>
          </div>
        </div>
      </PageHero>

      <section className="section section--after-hero section--tint">
        <div className="container property">
          <div className="property__main">
            <Gallery items={galeria(p)} />

            <CompartirPropiedad url={`${site.url}/propiedades/${p.slug}`} titulo={tituloPropiedad(p)} />

            {p.folleto ? (
              <div className="property__block">
                <a className="button button--outline button--sm" href={p.folleto} download rel="noopener">
                  Descargar folleto (PDF)
                </a>
              </div>
            ) : null}

            {extras?.beneficios ? <BeneficiosProyecto {...extras.beneficios} /> : null}

            {p.video ? (
              <section className="property-video" aria-labelledby="video-propiedad-titulo">
                <h2 className="property__title" id="video-propiedad-titulo">Recorrido en video</h2>
                {/* El póster pide la portada reducida: para un cuadro de 540 px
                    no hace falta el original de R2. */}
                <video
                  className="property-video__player"
                  controls
                  playsInline
                  preload="metadata"
                  poster={p.imagenes?.[0] ? `${p.imagenes[0]}?w=640` : undefined}
                  aria-label={`Recorrido en video de ${tituloPropiedad(p)}`}
                >
                  <source src={p.video} type="video/mp4" />
                  Tu navegador no permite reproducir este video.
                </video>
              </section>
            ) : null}

            {extras?.recorridos?.length ? <RecorridosVirtuales recorridos={extras.recorridos} /> : null}

            {ficha.length ? <ul className="specs">
              {ficha.map((f) => (
                <li key={f.label} className="specs__item">
                  <Icon name={f.icono} className="specs__icon" />
                  <span className="specs__value">{f.valor}</span>
                  <span className="specs__label">{f.label}</span>
                </li>
              ))}
            </ul> : null}

            <div className="property__block">
              <h2 className="property__title">Descripción</h2>
              <div className="property__text">
                {/* La posición como clave: dos párrafos pueden empezar igual. */}
                {p.descripcion.map((parrafo, i) => (
                  <p key={i}>{parrafo}</p>
                ))}
              </div>
              {datos.length ? <dl className="facts">
                {datos.map((d) => (
                  <div key={d.label} className="facts__item">
                    <dt className="facts__label">{d.label}</dt>
                    <dd className="facts__value">{d.valor}</dd>
                  </div>
                ))}
              </dl> : null}
            </div>

            {extras?.distancias?.length ? <DistanciasProyecto distancias={extras.distancias} /> : null}

            {stock ? (
              <div className="property__block" id="unidades">
                <h2 className="property__title">Unidades y tipologías</h2>
                <p className="property__text">
                  {stock.resumen.disponibles > 0
                    ? `${formatNumero(stock.resumen.disponibles)} ${stock.resumen.disponibles === 1 ? 'unidad disponible' : 'unidades disponibles'}. Los precios están en UF y pueden cambiar sin aviso.`
                    : 'No quedan unidades disponibles en este proyecto. Escríbenos y te avisamos de la próxima etapa.'}
                </p>
                <TablaTipologias tipologias={stock.tipologias} unidades={stock.unidades} />
              </div>
            ) : null}

            {/* Los avisos que llegan de una planilla no traen características: sin
                esta guarda la ficha muestra el título con la lista vacía debajo. */}
            {p.caracteristicas.length ? (
              <div className="property__block">
                <h2 className="property__title">Características</h2>
                <ul className="features">
                  {p.caracteristicas.map((c) => (
                    <li key={c} className="features__item">
                      <Icon name="check" className="features__icon" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Sin unidades cargadas el precio no se marca «desde», pero con varios modelos lo es. */}
            {numeros ? <NumerosInversionista numeros={numeros} desde={desde || tipologias.length > 1} cuotasPie={extras?.cuotasPie} /> : null}

            {p.operacion === 'venta' && p.precio.moneda === 'UF' && !sinPrecio(p.precio) ? (
              <div className="property__block">
                <h2 className="property__title">Calcula tu dividendo</h2>
                <p className="property__text">Ajusta el pie, el plazo y la tasa para estimar el dividendo mensual de un crédito hipotecario.</p>
                <MortgageCalculator precioUF={p.precio.valor} />
              </div>
            ) : null}
          </div>

          <aside className="property__aside" aria-label="Contacto">
            <div className="property__requisitos">
              <p className="property__requisitos-titulo">{esProyecto ? '¿Quieres visitar el proyecto?' : '¿Quieres visitarla?'}</p>
              <p className="property__requisitos-texto">
                {esArriendo
                  ? 'Completa tus requisitos: seis preguntas, menos de un minuto. Con eso coordinamos la visita.'
                  : 'Cuéntanos qué buscas y cuándo te acomoda: menos de un minuto. Te confirmamos por WhatsApp.'}
              </p>
              <Link className="button button--primary" href={`/requisitos/${p.slug}`} prefetch={false}>
                {esArriendo ? 'Completar requisitos para visitar' : 'Solicitar visita'}
              </Link>
            </div>
            <LeadForm
              variante="visita"
              titulo="¿Te interesa esta propiedad?"
              bajada={sinPrecio(p.precio) ? tituloPropiedad(p) : `${tituloPropiedad(p)} · ${formatPrecioPropiedad(p)}${periodo ? ` ${periodo}` : ''}`}
              propiedad={p.slug}
              boton="Enviar solicitud"
              motivos={motivosFicha}
              ancla="solicitar"
            />
            <div className="agent-card">
              <span className="agent-card__avatar" aria-hidden="true">
                CC
              </span>
              <div className="agent-card__body">
                <p className="agent-card__name">Equipo Cota Clara</p>
                <p className="agent-card__role">{site.horario}</p>
              </div>
              <div className="agent-card__actions">
                <a className="agent-card__action" href={`tel:${site.telefonoHref}`} aria-label={`Llamar al ${site.telefono}`}>
                  <Icon name="phone" />
                </a>
                <a
                  className="agent-card__action"
                  href={whatsappHref(`Hola, me interesa la propiedad ${tituloPropiedad(p)} (${p.slug}).`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Escribir por WhatsApp"
                >
                  <Icon name="whatsapp" />
                </a>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {tipologias.length ? <PlanosTipologias tipologias={tipologias} /> : null}

      {relacionadas.length ? (
        <section className="section" aria-labelledby="relacionadas-titulo">
          <div className="container">
            <div className="section-head">
              <div className="section-head__text">
                <span className="eyebrow">También te puede interesar</span>
                <h2 className="section-head__title" id="relacionadas-titulo">
                  Propiedades similares
                </h2>
              </div>
              <Link className="link-arrow" href="/propiedades">
                Ver todas
                <Icon name="arrow" className="link-arrow__icon" />
              </Link>
            </div>
            <ul className="properties">
              {relacionadas.map((o) => (
                <li key={o.slug} className="properties__item">
                  <PropertyCard propiedad={o} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Solo se ve en el teléfono: ahí el formulario queda al final de una
          ficha larga y no hay nada a la vista para pedir información. */}
      <div className="property-cta">
        <p className="property-cta__price">
          {desde ? <span className="property-cta__desde">Desde </span> : null}
          {formatPrecio(p.precio)}
          {periodo ? <span className="property-cta__period"> {periodo}</span> : null}
        </p>
        {/* La visita es lo que se tiene a la mano en el teléfono, que es por
            donde llega casi todo desde Marketplace y Meta. */}
        <Link className="button button--primary property-cta__action" href={`/requisitos/${p.slug}`} prefetch={false}>
          {visitar}
        </Link>
      </div>
    </>
  );
}
