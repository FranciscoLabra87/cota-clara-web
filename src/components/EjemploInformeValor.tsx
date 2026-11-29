import { formatNumero } from '@/lib/format';

const ejemplo = { bajo: 9400, base: 9640, alto: 9850, publicar: 9990, min: 9200, max: 10200 };
const posicion = (valor: number) => `${((valor - ejemplo.min) / (ejemplo.max - ejemplo.min)) * 100}%`;

export function EjemploInformeValor() {
  return (
    <figure className="report__card" aria-label="Ejemplo de informe de valor">
      <div className="report__head">
        <span className="report__label">Departamento · Providencia · 96 m²</span>
        <span>Ejemplo con datos ficticios</span>
      </div>
      <p className="report__range-title">Rango de valor de mercado</p>
      <p className="report__figure">
        UF {formatNumero(ejemplo.bajo)} <span className="report__dash">–</span> {formatNumero(ejemplo.alto)}
      </p>
      <div className="range" aria-hidden="true">
        <div className="range__track" />
        <div className="range__band" style={{ left: posicion(ejemplo.bajo), width: `calc(${posicion(ejemplo.alto)} - ${posicion(ejemplo.bajo)})` }} />
        <span className="range__mark range__mark--base" style={{ left: posicion(ejemplo.base) }}>
          <span className="range__tag range__tag--base">Base {formatNumero(ejemplo.base)}</span>
        </span>
        <span className="range__mark range__mark--publicar" style={{ left: posicion(ejemplo.publicar) }} />
        <span className="range__end" style={{ left: posicion(ejemplo.bajo) }}>{formatNumero(ejemplo.bajo)}</span>
        <span className="range__end" style={{ left: posicion(ejemplo.alto) }}>{formatNumero(ejemplo.alto)}</span>
      </div>
      <dl className="report__stats">
        <div className="report__stat">
          <dt>Valor base</dt>
          <dd>UF {formatNumero(ejemplo.base)}</dd>
        </div>
        <div className="report__stat">
          <dt>Precio sugerido</dt>
          <dd>UF {formatNumero(ejemplo.publicar)}</dd>
        </div>
        <div className="report__stat">
          <dt>Revisión sugerida</dt>
          <dd>En 21 días</dd>
        </div>
      </dl>
      <figcaption className="report__note">
        El informe que recibas incluirá la fuente y fecha de los comparables, los ajustes aplicados y los supuestos del análisis.
      </figcaption>
    </figure>
  );
}
