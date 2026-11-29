import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ContadorVisita } from '@/components/ContadorVisita';
import { Gallery, type GalleryItem } from '@/components/Gallery';
import { Icon } from '@/components/Icon';
import { LeadForm } from '@/components/LeadForm';
import { MortgageCalculator } from '@/components/MortgageCalculator';
import { PageHero } from '@/components/PageHero';
import { PropertyCard } from '@/components/PropertyCard';
import { varianteTipo } from '@/components/PropertyMedia';
import { TablaTipologias } from '@/components/TablaTipologias';
import { motivosFicha, tituloPropiedad, type Propiedad } from '@/data/properties';
import { site, whatsappHref } from '@/data/site';
import { fechaPublica } from '@/lib/fecha';
import { formatMetros, formatNumero, formatPrecio, periodoPrecio, totalMensualArriendo } from '@/lib/format';
import { propiedadPorSlug, propiedadesRelacionadas } from '@/lib/propiedades';
import { descripcionSeoPropiedad, resumenEnProsa, tituloSeoPropiedad } from '@/lib/seo';
import { stockPublicoPorSlug } from '@/lib/unidades';

type Params = { params: Promise<{ slug: string }> };

// Sin generateStaticParams: las fichas salen de D1 y se arman en cada visita,
// para que publicar desde el panel no dependa de un deploy.
export const dynamic = 'force-dynamic';

const cargarPropiedad = cache(propiedadPorSlug);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = await cargarPropiedad(slug);
  if (!p) return { title: 'Propiedad no encontrada' };

  // Tipo, operación, comuna, dormitorios y m²: lo que se busca, no el nombre interno del aviso.
  const titulo = tituloSeoPropiedad(p);
  const descripcion = descripcionSeoPropiedad(p);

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
    description: descripcion,
    // La canónica sí va al dominio propio (metadataBase): es la que deben
    // guardar los buscadores, aunque la ficha se abra desde otra dirección.
    alternates: { canonical: `/propiedades/${p.slug}` },
    // Next no mezcla este bloque con el del layout: lo reemplaza entero, así
    // que el nombre del sitio y el idioma se repiten acá.
    openGraph: {
      type: 'website',
      locale: 'es_CL',
      siteName: site.nombre,
      title: titulo,
      description: descripcion,
      url: `/propiedades/${p.slug}`,
      images: [{ url: vistaPrevia, alt: tituloPropiedad(p) }],
    },
    twitter: {
      card: 'summary_large_image',
      title: titulo,
      description: descripcion,
      images: [vistaPrevia],
    },
  };
}

function galeria(p: Propiedad): GalleryItem[] {
  if (p.imagenes?.length) return p.imagenes.map((src, i) => ({ kind: 'foto' as const, src, label: `Foto ${i + 1}`, alt: `Fotografía ${i + 1} de ${tituloPropiedad(p)} en ${p.comuna}` }));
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
  if (p.sector) items.push({ kind: 'ilustracion', label: 'Entorno', variant: 'mapa', seed: p.ilustracion.seed, etiqueta: p.sector });
  return items;
}

export default async function PropiedadPage({ params }: Params) {
  const { slug } = await params;
  const p = await cargarPropiedad(slug);
  if (!p) notFound();

  const periodo = periodoPrecio(p.precio);
  const totalMensual = totalMensualArriendo(p);
  const arriendo = p.operacion === 'arriendo';
  const proyecto = p.condicion === 'nuevo';
  const ubicacion = [p.sector, p.comuna].filter(Boolean).join(', ');
  const fechaDisponibilidad = fechaPublica(p.disponibilidadConfirmadaEn);
  const fechaPublicacion = fechaPublica(p.publicada);
  // Las tipologías de un proyecto se pueden publicar antes de cargar sus unidades.
  const [stock, relacionadas] = await Promise.all([
    proyecto ? stockPublicoPorSlug(p.slug) : null,
    propiedadesRelacionadas(p),
  ]);
  const tipologiasCotizables = stock?.tipologias.filter((tipologia) => tipologia.disponibles > 0).map((tipologia) => tipologia.codigo);
  const whatsapp = whatsappHref(`Hola, me interesa la propiedad ${tituloPropiedad(p)} (${p.slug}).`);
  const mapaComuna = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.comuna}, Chile`)}`;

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
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <>
      <ContadorVisita slug={p.slug} />
      <PageHero
        migas={[{ href: '/', label: 'Inicio' }, { href: '/propiedades', label: 'Propiedades' }, { label: tituloPropiedad(p) }]}
        title={tituloPropiedad(p)}
        variant="property"
      >
        <div className="property-head__meta">
          <span className={`badge badge--${p.operacion}`}>{arriendo ? 'En arriendo' : 'En venta'}</span>
          <span className="property-head__location">
            <Icon name="pin" /> {ubicacion}
          </span>
          {p.etiquetas.map((e) => (
            <span key={e} className="property-head__tag">
              {e}
            </span>
          ))}
        </div>
      </PageHero>

      <section className="section section--tint section--property">
        <div className="container property">
          <div className="property__overview">
            <div className="property__gallery">
              <Gallery items={galeria(p)} />
            </div>
            <div className="property-head__cierre">
              <p className="property-head__price">
                {p.stock?.disponibles ? <span className="property-head__desde">Desde </span> : null}
                {formatPrecio(p.precio)}
                {periodo ? <span className="property-head__period"> {periodo}</span> : null}
              </p>
              {arriendo || p.gastosComunes != null ? (
                <div className="property-head__costs">
                  <p>{p.gastosComunes != null ? `Gastos comunes: $${formatNumero(p.gastosComunes)} aprox.` : 'Gastos comunes por confirmar'}</p>
                  {totalMensual != null ? <p className="property-head__total">Total mensual referencial: ${formatNumero(totalMensual)}</p> : null}
                  {arriendo ? <p>Consumos y otros cargos aparte.</p> : null}
                </div>
              ) : null}
              <div className="property-head__vigencia">
                <p className="property-head__disponibilidad">
                  {fechaDisponibilidad ? (
                    <>Disponibilidad revisada el <time dateTime={p.disponibilidadConfirmadaEn}>{fechaDisponibilidad}</time></>
                  ) : 'Disponibilidad por confirmar'}
                </p>
                {fechaPublicacion ? <p>Publicado el <time dateTime={p.publicada}>{fechaPublicacion}</time></p> : null}
              </div>
              <div className="property-head__acciones">
                <a className="button button--primary" href="#solicitar-visita">
                  Solicitar visita
                </a>
                <a className="button button--outline" href={whatsapp} target="_blank" rel="noopener noreferrer">
                  <Icon name="whatsapp" className="button__icon button__icon--static" /> WhatsApp
                </a>
              </div>
              {proyecto ? (
                <a className="link-arrow property-head__unidades" href="#unidades">
                  {stock?.tipologias.length ? 'Ver tipologías' : 'Consultar unidades'}
                  <Icon name="arrow" className="link-arrow__icon" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="property__content">
            <div className="property__main">
              {p.video ? (
                <section className="property-video" aria-labelledby="video-propiedad-titulo">
                  <h2 className="property__title" id="video-propiedad-titulo">Recorrido en video</h2>
                  <video
                    className="property-video__player"
                    controls
                    playsInline
                    preload="metadata"
                    poster={p.imagenes?.[0]}
                    aria-label={`Recorrido en video de ${tituloPropiedad(p)}`}
                  >
                    <source src={p.video} type="video/mp4" />
                    Tu navegador no permite reproducir este video.
                  </video>
                </section>
              ) : null}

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
                  {/* Los datos de la ficha en prosa, antes del texto del aviso. No agrega nada que la ficha no tenga. */}
                  <p>{resumenEnProsa(p)}</p>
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

              {proyecto ? (
                <div className="property__block property__block--unidades" id="unidades">
                  <h2 className="property__title">Unidades y tipologías</h2>
                  <p className="property__text">Entrega estimada: {p.entregaEstimada ?? 'por confirmar'}.</p>
                  {stock && (stock.tipologias.length > 0 || stock.unidades.length > 0) ? (
                    <>
                      <p className="property__text">Consulta el precio y la disponibilidad vigentes antes de reservar.</p>
                      <TablaTipologias tipologias={stock.tipologias} unidades={stock.unidades} />
                    </>
                  ) : (
                    <p className="property__text">Consulta las tipologías, los precios y el stock del proyecto.</p>
                  )}
                  {!tipologiasCotizables?.length ? (
                    <div><a className="button button--outline" href="#solicitar">Consultar unidades</a></div>
                  ) : null}
                </div>
              ) : null}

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

              <div className="property__block">
                <h2 className="property__title">Ubicación</h2>
                <p className="property__text">{ubicacion}.</p>
                <a className="link-arrow" href={mapaComuna} target="_blank" rel="noopener noreferrer">
                  Ver la comuna en el mapa <Icon name="arrow" className="link-arrow__icon" />
                </a>
              </div>

              {p.operacion === 'venta' && p.precio.moneda === 'UF' ? (
                <div className="property__block">
                  <h2 className="property__title">Calcula tu dividendo</h2>
                  <p className="property__text">Ajusta el pie, el plazo y la tasa para estimar el dividendo mensual de un crédito hipotecario.</p>
                  <MortgageCalculator precioUF={p.precio.valor} />
                </div>
              ) : null}
            </div>

            <aside className="property__aside" aria-label="Contacto">
              <LeadForm
                variante="visita"
                titulo="¿Te interesa esta propiedad?"
                bajada={`${tituloPropiedad(p)} · ${formatPrecio(p.precio)}${periodo ? ` ${periodo}` : ''}`}
                propiedad={p.slug}
                boton="Enviar solicitud"
                motivos={motivosFicha}
                tipologias={tipologiasCotizables}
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
                    href={whatsapp}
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
        </div>
      </section>

      {relacionadas.length ? (
        <section className="section" aria-labelledby="relacionadas-titulo">
          <div className="container">
            <div className="section-head">
              <div className="section-head__text">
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
    </>
  );
}
