import { Icon } from './Icon';
import type { Beneficio, Distancia, Recorrido } from '@/data/extras-proyectos';
import { formatNumero } from '@/lib/format';
import type { NumerosInversion } from '@/lib/inversion';

// Los bloques que la ficha de un proyecto suma cuando tiene extras
// (`src/data/extras-proyectos.ts`). Cada uno es un bloque más de la columna.

export function BeneficiosProyecto({ titulo, items, nota }: { titulo: string; items: Beneficio[]; nota: string }) {
  return (
    <section className="property__block" aria-labelledby="beneficios-titulo">
      <h2 className="property__title" id="beneficios-titulo">
        {titulo}
      </h2>
      <ul className="cifras">
        {items.map((b) => (
          <li key={b.valor} className="cifras__item">
            <span className="cifras__valor">{b.valor}</span>
            <span className="cifras__texto">{b.texto}</span>
          </li>
        ))}
      </ul>
      <p className="property__nota">{nota}</p>
    </section>
  );
}

type Cifra = { etiqueta: string; valor: string; texto?: string };

export function NumerosInversionista({
  numeros,
  desde,
  cuotasPie,
}: {
  numeros: NumerosInversion;
  desde: boolean;
  cuotasPie?: number;
}) {
  const cifras: Cifra[] = [
    { etiqueta: desde ? 'Precio desde' : 'Precio', valor: `UF ${formatNumero(numeros.precio)}` },
    {
      etiqueta: `Pie del ${numeros.porcentajePie} %`,
      valor: `UF ${formatNumero(numeros.pie, 1)}`,
      texto: cuotasPie ? `En hasta ${cuotasPie} cuotas` : undefined,
    },
    {
      etiqueta: 'Dividendo referencial',
      valor: `UF ${formatNumero(numeros.dividendo, 2)}`,
      texto: `Al mes · ${numeros.plazo} años, tasa ${formatNumero(numeros.tasa, 1)} %`,
    },
  ];
  if (numeros.arriendo != null && numeros.rentabilidadBruta != null) {
    cifras.push(
      { etiqueta: 'Arriendo estimado', valor: `UF ${formatNumero(numeros.arriendo, 1)}`, texto: 'Al mes' },
      { etiqueta: 'Rentabilidad bruta', valor: `${formatNumero(numeros.rentabilidadBruta, 1)} %`, texto: 'Arriendo de un año sobre el precio' },
    );
  }
  return (
    <section className="property__block" aria-labelledby="numeros-titulo">
      <h2 className="property__title" id="numeros-titulo">
        Números del inversionista
      </h2>
      <ul className="cifras">
        {cifras.map((c) => (
          <li key={c.etiqueta} className="cifras__item">
            <span className="cifras__etiqueta">{c.etiqueta}</span>
            <span className="cifras__valor">{c.valor}</span>
            {c.texto ? <span className="cifras__texto">{c.texto}</span> : null}
          </li>
        ))}
      </ul>
      <p className="property__nota">
        Cifras referenciales, con los mismos supuestos del simulador de dividendo. No son una oferta de crédito.
      </p>
    </section>
  );
}

export function RecorridosVirtuales({ recorridos }: { recorridos: Recorrido[] }) {
  return (
    <section className="property__block" aria-labelledby="recorridos-titulo">
      <h2 className="property__title" id="recorridos-titulo">
        Recorrido virtual en 360°
      </h2>
      <p className="property__text">Entra al departamento antes de visitarlo. Cada recorrido se abre en otra pestaña.</p>
      <ul className="recorridos">
        {recorridos.map((r) => (
          <li key={r.url}>
            <a className="recorridos__enlace" href={r.url} target="_blank" rel="noopener noreferrer">
              <Icon name="recorrido" className="recorridos__icono" />
              <span className="recorridos__cuerpo">
                <span className="recorridos__titulo">{r.titulo}</span>
                <span className="recorridos__accion">Abrir recorrido</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DistanciasProyecto({ distancias }: { distancias: Distancia[] }) {
  return (
    <section className="property__block" aria-labelledby="distancias-titulo">
      <h2 className="property__title" id="distancias-titulo">
        Qué queda cerca
      </h2>
      <dl className="distancias">
        {distancias.map((d) => (
          <div key={d.lugar} className="distancias__fila">
            <dt className="distancias__lugar">{d.lugar}</dt>
            <dd className="distancias__valor">{d.distancia}</dd>
          </div>
        ))}
      </dl>
      <p className="property__nota">
        Distancias aproximadas, en línea recta. La dirección exacta te la damos al coordinar la visita.
      </p>
    </section>
  );
}
