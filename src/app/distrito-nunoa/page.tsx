import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon, type IconName } from '@/components/Icon';
import { PageHero } from '@/components/PageHero';
import { PropertyCard } from '@/components/PropertyCard';
import { SectionHead } from '@/components/SectionHead';
import { DISTRITO, bloquesDistrito } from '@/lib/distrito-nunoa';
import { PLAZO_ESTIMACION } from '@/lib/propietarios';
import { propiedadesPublicadas } from '@/lib/propiedades';

// Lee el inventario de D1 en cada visita, como los listados: una ficha nueva
// en Ñuñoa aparece sola, en su bloque.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Distrito Ñuñoa · Proyectos, arriendos y oficinas en Ñuñoa',
  description:
    'Todo lo que tenemos en Ñuñoa en un solo lugar: proyectos de inversión, departamentos en arriendo y venta, y oficinas. Fotos, precios y detalles de cada propiedad.',
  alternates: { canonical: DISTRITO.href },
};

const barrio: { icono: IconName; titulo: string; texto: string }[] = [
  {
    icono: 'compass',
    titulo: 'Tres líneas de Metro',
    texto: 'Las líneas 3, 5 y 6 cruzan la comuna y la conectan en minutos con Providencia, el centro y Las Condes.',
  },
  {
    icono: 'pin',
    titulo: 'Vida de barrio',
    texto: 'Plaza Ñuñoa, Irarrázaval y sus calles arboladas: cafés, restaurantes, teatros y comercio para hacer todo a pie.',
  },
  {
    icono: 'target',
    titulo: 'Parques y deporte',
    texto: 'El Estadio Nacional y su parque, plazas de barrio y ciclovías para moverse sin auto.',
  },
  {
    icono: 'building',
    titulo: 'Para vivir o invertir',
    texto: 'Una comuna buscada por estudiantes, profesionales y familias, con proyectos nuevos, usados y oficinas.',
  },
];

export default async function DistritoNunoaPage() {
  const bloques = bloquesDistrito(await propiedadesPublicadas());
  const total = bloques.reduce((n, b) => n + b.propiedades.length, 0);

  return (
    <>
      <PageHero
        migas={[{ href: '/', label: 'Inicio' }, { href: '/propiedades', label: 'Propiedades' }, { label: DISTRITO.nombre }]}
        title={
          <>
            Distrito <span className="distrito__acento">Ñuñoa</span>
          </>
        }
        lead="Todo lo que tenemos en Ñuñoa, en un solo lugar: proyectos de inversión, departamentos para vivir y oficinas para trabajar, en una de las comunas mejor conectadas de Santiago."
      >
        <nav className="distrito__saltos" aria-label="Secciones de Distrito Ñuñoa">
          {bloques.map((b) => (
            <a key={b.clave} className="distrito__salto" href={`#${b.clave}`}>
              <span className="distrito__salto-nombre">{b.titulo}</span>
              <span className="distrito__salto-cuenta">{b.propiedades.length}</span>
            </a>
          ))}
        </nav>
        <p className="distrito__total">
          {total === 1 ? '1 propiedad publicada' : `${total} propiedades publicadas`} en Ñuñoa
        </p>
      </PageHero>

      {bloques.map((b, i) => (
        <section
          key={b.clave}
          id={b.clave}
          className={i > 0 ? 'section section--flush distrito__bloque' : 'section distrito__bloque'}
          aria-labelledby={`distrito-${b.clave}-titulo`}
        >
          <div className="container">
            <SectionHead
              id={`distrito-${b.clave}-titulo`}
              eyebrow={b.eyebrow}
              title={b.titulo}
              lead={b.lead}
              link={b.propiedades.length ? b.verTodos : undefined}
            />
            <ul className="properties">
              {b.propiedades.map((p) => (
                <li key={p.slug} className="properties__item">
                  <PropertyCard propiedad={p} />
                </li>
              ))}
              {/* Igual que en la portada: con menos de tres, la invitación llena el hueco.
                  Sin ninguna, es lo único que se ve, y avisa que se suman pronto. */}
              {b.propiedades.length < 3 ? (
                <li className="properties__item properties__item--invitacion">
                  <div className="vitrina-invita">
                    <p className="vitrina-invita__titulo">
                      {b.propiedades.length ? b.invitacion.titulo : `Pronto, ${b.titulo.toLowerCase()} en Distrito Ñuñoa`}
                    </p>
                    <p className="vitrina-invita__texto">{b.invitacion.texto}</p>
                    <Link className="button button--primary" href="/te-llamamos">
                      Que me llamen
                    </Link>
                  </div>
                </li>
              ) : null}
            </ul>
          </div>
        </section>
      ))}

      <section className="section section--tint" aria-labelledby="distrito-barrio-titulo">
        <div className="container">
          <SectionHead
            id="distrito-barrio-titulo"
            eyebrow="Por qué Ñuñoa"
            title="Una comuna para quedarse"
            lead="Ñuñoa combina la calma de un barrio residencial con la cercanía de los polos de trabajo y estudio de Santiago."
            center
          />
          <ul className="distrito__barrio">
            {barrio.map((item) => (
              <li key={item.titulo} className="distrito__razon">
                <span className="distrito__razon-icono">
                  <Icon name={item.icono} />
                </span>
                <h3 className="distrito__razon-titulo">{item.titulo}</h3>
                <p className="distrito__razon-texto">{item.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section distrito__cierre" aria-labelledby="distrito-cierre-titulo">
        <div className="container distrito__cierre-inner">
          <div className="distrito__cierre-texto">
            <span className="eyebrow eyebrow--light">Propietarios en Ñuñoa</span>
            <h2 className="distrito__cierre-titulo" id="distrito-cierre-titulo">
              ¿Tienes una propiedad en Ñuñoa?
            </h2>
            <p className="distrito__cierre-lead">
              Te enviamos una estimación de valor gratis en {PLAZO_ESTIMACION} y, si quieres, la vendemos o arrendamos por ti desde Distrito Ñuñoa.
            </p>
          </div>
          <div className="distrito__cierre-acciones">
            <Link className="button button--primary" href="/propietarios">
              Quiero mi estimación
              <Icon name="arrow" className="button__icon" />
            </Link>
            <Link className="button button--outline-light" href="/te-llamamos">
              Que me llamen
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
