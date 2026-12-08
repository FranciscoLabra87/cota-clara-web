import { Suspense } from 'react';
import { LeadForm } from './LeadForm';
import { PageHero } from './PageHero';
import { PropertyExplorer } from './PropertyExplorer';
import type { Propiedad } from '@/data/properties';

const ANCLA_CONSULTA = 'consulta-busqueda';

// El explorador corre en el navegador y recibe la lista completa. La tarjeta
// muestra solo la portada y los datos cortos: mandar además la descripción,
// las características y la galería entera de cada propiedad engordaba la
// página con texto y direcciones de fotos que nadie llegaba a ver acá.
const paraListado = (p: Propiedad): Propiedad => ({
  ...p,
  descripcion: [],
  caracteristicas: [],
  ...(p.imagenes?.length ? { imagenes: p.imagenes.slice(0, 1) } : {}),
  ...(p.altImagenes?.length ? { altImagenes: p.altImagenes.slice(0, 1) } : {}),
});

type Props = { title: string; lead: string; propiedades: Propiedad[]; miga?: string; soloOficinas?: boolean };

/** El listado con filtros: lo comparten /propiedades y las páginas de cada segmento. */
export function ListadoPropiedades({ title, lead, propiedades, miga = title, soloOficinas }: Props) {
  return (
    <>
      <PageHero migas={[{ href: '/', label: 'Inicio' }, { label: miga }]} title={title} lead={lead} compacto />
      <section className="section section--tint section--after-hero">
        <div className="container">
          <Suspense fallback={<p className="explorer__count">Cargando propiedades…</p>}>
            <PropertyExplorer propiedades={propiedades.map(paraListado)} soloOficinas={soloOficinas} anclaConsulta={ANCLA_CONSULTA} />
          </Suspense>
          <section className="split catalogo-consulta" id={ANCLA_CONSULTA} aria-labelledby="consulta-busqueda-titulo" tabIndex={-1}>
            <div className="split__aside section-head__text">
              <h2 className="section-head__title" id="consulta-busqueda-titulo">¿No encontraste lo que buscabas?</h2>
              <p className="section-head__lead">Cuéntanos qué buscas y un ejecutivo se pondrá en contacto contigo.</p>
            </div>
            <div className="split__main">
              <LeadForm
                variante="contacto"
                titulo="Envía tu consulta"
                etiquetaMensaje="¿Qué propiedad buscas?"
                motivoContacto="Búsqueda de propiedad"
                boton="Enviar consulta"
              />
            </div>
          </section>
        </div>
      </section>
    </>
  );
}
