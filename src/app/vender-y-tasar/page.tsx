import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { PageHero } from '@/components/PageHero';
import { metadatosPagina } from '@/lib/metadata';
import '@/styles/blocks/owner-services.css';

export const metadata = metadatosPagina(
  'Vende o tasa tu propiedad en Santiago',
  'Te ayudamos a vender tu propiedad en Santiago o a conocer su valor de mercado con un informe de tasación con comparables reales.',
  '/vender-y-tasar',
);

export default function VenderYTasarPage() {
  return (
    <>
      <PageHero
        migas={[{ href: '/', label: 'Inicio' }, { label: 'Vender y tasar' }]}
        title="Vende o tasa tu propiedad"
        lead={<>Conoce qué incluye el corretaje y qué información recibirás en una <Link href="/servicios/tasaciones">tasación de propiedades</Link>.</>}
      />

      <section className="section section--after-hero section--tint" aria-label="Servicios para propietarios">
        <div className="container">
          <ul className="owner-options">
            <li className="owner-options__card">
              <p className="owner-options__label"><Icon name="key" /> Corretaje</p>
              <h2 className="owner-options__title">Quiero vender mi propiedad</h2>
              <p className="owner-options__description">Definimos contigo el precio de publicación, coordinamos las visitas y te informamos de las consultas y ofertas que recibimos.</p>
              <div className="owner-options__actions">
                <Link className="button button--dark" href="/servicios/corretaje#solicitud">Iniciar una venta</Link>
                <Link className="owner-options__link" href="/servicios/corretaje">Cómo funciona el corretaje <Icon name="arrow" /></Link>
              </div>
            </li>
            <li className="owner-options__card">
              <p className="owner-options__label"><Icon name="target" /> Tasación</p>
              <h2 className="owner-options__title">Quiero conocer su valor</h2>
              <p className="owner-options__description">Recibes un informe con el rango de valor de mercado, las propiedades que usamos como referencia y la recomendación explicada por el equipo.</p>
              <div className="owner-options__actions">
                <Link className="button button--dark" href="/servicios/tasaciones#solicitud">Solicitar tasación</Link>
                <Link className="owner-options__link" href="/servicios/tasaciones#informe-titulo">Ver informe de ejemplo <Icon name="arrow" /></Link>
              </div>
            </li>
          </ul>
        </div>
      </section>
    </>
  );
}
