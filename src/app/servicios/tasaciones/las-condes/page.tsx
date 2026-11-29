import Link from 'next/link';
import { LeadForm } from '@/components/LeadForm';
import { PageHero } from '@/components/PageHero';
import { site } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';

// Página local de tasación. El texto es propio de la comuna: otra comuna se
// agrega solo con su propio texto, nunca copiando este con el nombre cambiado.
// No lleva cifras de precios ni plazos: lo que dice sale del servicio de
// tasaciones (src/data/services.ts).

export const metadata = metadatosPagina(
  'Tasación de propiedades en Las Condes',
  'Tasación comercial de casas, departamentos y oficinas en Las Condes, con comparables del mismo sector, rango de valor y precio de publicación recomendado.',
  '/servicios/tasaciones/las-condes',
);

export default function TasacionLasCondesPage() {
  return (
    <>
      <PageHero
        migas={[
          { href: '/', label: 'Inicio' },
          { href: '/vender-y-tasar', label: 'Vender y tasar' },
          { href: '/servicios/tasaciones', label: 'Tasaciones' },
          { label: 'Las Condes' },
        ]}
        title="Tasación de propiedades en Las Condes"
        lead="Un informe de valor con comparables del mismo sector, para vender, heredar o decidir con respaldo."
      >
        <div className="page-hero__actions">
          <a className="button button--primary" href="#solicitud">
            Solicitar tasación
          </a>
        </div>
      </PageHero>

      <section className="section section--after-hero" aria-label="Tasación en Las Condes">
        <div className="container split">
          <div className="split__main catalog-intro">
            <h2 className="catalog-intro__title">Por qué tasar con comparables de Las Condes</h2>
            <p className="catalog-intro__text">
              Las Condes no se comporta como un solo mercado. Un departamento cerca de Apoquindo y una casa en Los Dominicos o San Carlos de
              Apoquindo responden a compradores y precios distintos. Un promedio de toda la comuna esconde esas diferencias.
            </p>
            <p className="catalog-intro__text">
              Por eso comparamos con propiedades del mismo sector y del mismo tipo. Nuestra oficina está en {site.calle}, en la misma comuna, y la
              visita técnica incluye una revisión del entorno de la propiedad.
            </p>

            <h2 className="catalog-intro__title">Qué miramos en una propiedad de Las Condes</h2>
            <p className="catalog-intro__text">
              Partimos por la superficie útil y total, el estado de conservación y las terminaciones. En un departamento también pesan el piso, la
              orientación, la vista, los estacionamientos y la bodega. En una casa importan el terreno, la distribución y las ampliaciones regularizadas.
            </p>
            <p className="catalog-intro__text">Los gastos comunes y el estado del edificio también inciden en el valor de un departamento.</p>
            <p className="catalog-intro__text">
              Después seleccionamos operaciones comparables del sector y ajustamos por cada diferencia relevante. El informe muestra qué comparables
              usamos, cuáles descartamos y por qué.
            </p>

            <h2 className="catalog-intro__title">Qué recibes</h2>
            <p className="catalog-intro__text">
              Recibes un rango de valor bajo, base y alto, y un precio de publicación recomendado si piensas vender. Los supuestos y las limitaciones
              quedan a la vista, junto con la fecha del análisis. Te lo explicamos todo en una reunión.
            </p>
            <p className="catalog-intro__text">
              Ten en cuenta que el avalúo fiscal del SII tiene fines tributarios. No representa el valor comercial de tu propiedad, así que no sirve
              como referencia para fijar un precio de venta.
            </p>

            <h2 className="catalog-intro__title">Para qué sirve</h2>
            <p className="catalog-intro__text">
              Sirve para vender o comprar con una referencia sólida, y también para herencias y particiones, divorcios, inversiones o negociaciones. Si
              después nos encargas la venta, el valor del informe se descuenta de la comisión.
            </p>
            <p className="catalog-intro__text">
              La tarifa es fija y depende del tipo y la complejidad de la propiedad. Te confirmamos el plazo al agendar la visita. Revisa el detalle
              del servicio en <Link href="/servicios/tasaciones">tasación de propiedades</Link>.
            </p>
          </div>
          <div className="split__aside" id="solicitud">
            <LeadForm
              variante="tasacion"
              titulo="Solicita tu tasación en Las Condes"
              bajada="Te contactaremos para coordinar la visita técnica."
              boton="Solicitar tasación"
              comunaTasacion="Las Condes"
            />
          </div>
        </div>
      </section>
    </>
  );
}
