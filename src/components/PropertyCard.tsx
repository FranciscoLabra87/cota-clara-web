import Image from 'next/image';
import Link from 'next/link';
import { Icon } from './Icon';
import { PropertyMedia } from './PropertyMedia';
import { formatNumero, formatPrecio, periodoPrecio, precioEsDesde } from '@/lib/format';
import { alianzaDe } from '@/data/alianzas';
import { tituloPropiedad, type Propiedad } from '@/data/properties';

export function PropertyCard({
  propiedad,
  headingLevel = 3,
  mostrarResumen = false,
}: {
  propiedad: Propiedad;
  headingLevel?: 2 | 3;
  mostrarResumen?: boolean;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const periodo = periodoPrecio(propiedad.precio);
  const titulo = tituloPropiedad(propiedad);
  const alianza = alianzaDe(propiedad.slug);

  // Las unidades cargadas dan los rangos de dormitorios y superficie.
  const stock = propiedad.stock?.total ? propiedad.stock : null;
  const rango = (minimo: number, maximo: number, sufijo = '') =>
    Math.round(minimo) === Math.round(maximo)
      ? `${formatNumero(maximo)}${sufijo}`
      : `${formatNumero(minimo)}–${formatNumero(maximo)}${sufijo}`;

  const dormitorios =
    stock && stock.dormitoriosMax > 0
      ? rango(stock.dormitoriosMin, stock.dormitoriosMax)
      : propiedad.dormitorios > 0
        ? formatNumero(propiedad.dormitorios)
        : null;
  const superficie =
    stock && stock.superficieMax > 0
      ? rango(stock.superficieMin, stock.superficieMax, ' m²')
      : propiedad.superficieUtil > 0
        ? `${formatNumero(propiedad.superficieUtil)} m²`
        : null;

  const tieneSpecs = !!dormitorios || !!superficie || propiedad.banos > 0 || propiedad.estacionamientos > 0;
  return (
    <article className="property-card">
      <div className="property-card__media">
        <PropertyMedia propiedad={propiedad} className="property-card__image" />
        <span className={`badge badge--${propiedad.operacion} property-card__badge`}>
          {propiedad.operacion === 'venta' ? 'En venta' : 'En arriendo'}
        </span>
        {propiedad.etiquetas[0] ? <span className="property-card__tag">{propiedad.etiquetas[0]}</span> : null}
        {alianza ? (
          <span className="property-card__alianza">
            <Image
              className={`property-card__alianza-logo${alianza.horizontal ? ' property-card__alianza-logo--horizontal' : ''}`}
              src={alianza.logo}
              alt={`En alianza con ${alianza.nombre}`}
              width={alianza.ancho}
              height={alianza.alto}
            />
          </span>
        ) : null}
      </div>
      <div className="property-card__body">
        <Heading className="property-card__title">
          <Link className="property-card__link" href={`/propiedades/${propiedad.slug}`}>
            {titulo}
          </Link>
        </Heading>
        {mostrarResumen && propiedad.resumen ? <p className="property-card__summary">{propiedad.resumen}</p> : null}
        {tieneSpecs ? (
          <ul className="property-card__specs" aria-label="Características principales">
            {dormitorios ? (
              <li className="property-card__spec">
                <Icon name="bed" className="property-card__spec-icon" />
                {dormitorios}
                <span className="visually-hidden"> dormitorios</span>
              </li>
            ) : null}
            {propiedad.banos > 0 ? (
              <li className="property-card__spec">
                <Icon name="bath" className="property-card__spec-icon" />
                {propiedad.banos}
                <span className="visually-hidden"> baños</span>
              </li>
            ) : null}
            {propiedad.estacionamientos > 0 ? (
              <li className="property-card__spec">
                <Icon name="car" className="property-card__spec-icon" />
                {propiedad.estacionamientos}
                <span className="visually-hidden"> estacionamientos</span>
              </li>
            ) : null}
            {superficie ? (
              <li className="property-card__spec">
                <Icon name="area" className="property-card__spec-icon" />
                {superficie}
              </li>
            ) : null}
          </ul>
        ) : null}
        {stock ? (
          <p className="property-card__stock">
            {stock.disponibles > 0
              ? `${formatNumero(stock.disponibles)} ${stock.disponibles === 1 ? 'unidad disponible' : 'unidades disponibles'}`
              : 'Sin unidades disponibles'}
          </p>
        ) : null}
        <div className="property-card__footer">
          <p className="property-card__price">
            {precioEsDesde(propiedad) ? <span className="property-card__desde">Desde </span> : null}
            {formatPrecio(propiedad.precio)}
            {periodo ? <span className="property-card__period"> {periodo}</span> : null}
          </p>
          <span className="property-card__go" aria-hidden="true">
            <Icon name="arrow" className="property-card__go-icon" />
          </span>
        </div>
      </div>
    </article>
  );
}
