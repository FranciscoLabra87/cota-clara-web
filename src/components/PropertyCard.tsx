import Link from 'next/link';
import { Icon } from './Icon';
import { PropertyMedia } from './PropertyMedia';
import { formatNumero, formatPrecio, periodoPrecio, totalMensualArriendo } from '@/lib/format';
import { tituloPropiedad, type PropiedadResumen } from '@/data/properties';

export function PropertyCard({ propiedad, headingLevel = 3 }: { propiedad: PropiedadResumen; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  const periodo = periodoPrecio(propiedad.precio);
  const titulo = tituloPropiedad(propiedad);
  const totalMensual = totalMensualArriendo(propiedad);

  // En un proyecto con unidades cargadas la tarjeta muestra rangos y un
  // "desde": los números sueltos de la propiedad describen una vivienda sola.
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
      </div>
      <div className="property-card__body">
        <div className="property-card__heading">
          <Heading className="property-card__title">{titulo}</Heading>
          <p className="property-card__location">{propiedad.sector || propiedad.comuna}</p>
        </div>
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
              ? `${formatNumero(stock.disponibles)} ${stock.disponibles === 1 ? 'unidad publicada como disponible' : 'unidades publicadas como disponibles'}`
              : 'Sin unidades disponibles publicadas'}
          </p>
        ) : null}
        <div className="property-card__footer">
          <div className="property-card__pricing">
            <p className="property-card__price">
              {stock && stock.disponibles > 0 ? <span className="property-card__desde">Desde </span> : null}
              {formatPrecio(propiedad.precio)}
              {periodo ? <span className="property-card__period"> {periodo}</span> : null}
            </p>
            {propiedad.operacion === 'arriendo' ? (
              <div className="property-card__costs">
                <p>{propiedad.gastosComunes != null ? `Gastos comunes: ${formatPrecio({ valor: propiedad.gastosComunes, moneda: 'CLP' })} aprox.` : 'Gastos comunes por confirmar'}</p>
                {totalMensual != null ? (
                  <>
                    <p className="property-card__total">Total mensual referencial: {formatPrecio({ valor: totalMensual, moneda: 'CLP' })}</p>
                    <p>Consumos y otros cargos aparte.</p>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
          <Link className="property-card__link" href={`/propiedades/${propiedad.slug}`} aria-label={`Ver ficha de ${titulo}`}>
            Ver ficha
            <Icon name="arrow" className="property-card__go-icon" />
          </Link>
        </div>
      </div>
    </article>
  );
}
