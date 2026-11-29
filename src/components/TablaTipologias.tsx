import { nombreEstadoUnidad, type TipologiaConStock, type Unidad } from '@/data/properties';
import { formatNumero } from '@/lib/format';

// El stock del proyecto en la ficha pública. Solo se muestran las unidades
// disponibles y las reservadas: lo vendido y lo bloqueado no se publica, y la
// consulta ya las deja fuera (ESTADOS_PUBLICOS en src/lib/unidades.ts).

type Props = { tipologias: TipologiaConStock[]; unidades: Unidad[] };

export function TablaTipologias({ tipologias, unidades }: Props) {
  return (
    <>
      {tipologias.length ? (
        <ul className="stock__tipologias" aria-label="Tipologías del proyecto">
          {tipologias.map((t) => (
            <li key={t.id} className="stock__tipologia">
              <h3 className="stock__tipo-titulo">{t.codigo}</h3>
              <dl className="stock__medidas">
                {t.dormitorios ? <div><dt>Dormitorios</dt><dd>{t.dormitorios}</dd></div> : null}
                {t.banos ? <div><dt>Baños</dt><dd>{t.banos}</dd></div> : null}
                {t.superficieUtil ? <div><dt>Superficie útil</dt><dd>{formatNumero(t.superficieUtil, 2)} m²</dd></div> : null}
                {t.superficieTerraza ? <div><dt>Terraza</dt><dd>{formatNumero(t.superficieTerraza, 2)} m²</dd></div> : null}
              </dl>
              <div className="stock__tipo-oferta">
                <p className="stock__tipo-precio">{t.desdeUF != null ? `Desde UF ${formatNumero(t.desdeUF)}` : 'Precio por confirmar'}</p>
                <p className="stock__detalle">
                  {t.disponibles ? `${formatNumero(t.disponibles)} ${t.disponibles === 1 ? 'unidad publicada como disponible' : 'unidades publicadas como disponibles'}` : 'Sin unidades disponibles publicadas'}
                </p>
              </div>
              {t.disponibles > 0 ? (
                <a className="button button--outline button--sm stock__cotizar" href={`#solicitar-tipologia=${encodeURIComponent(t.codigo)}`} aria-label={`Cotizar esta tipología: ${t.codigo}`}>
                  Cotizar esta tipología
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {unidades.length ? (
        <div className="stock__envoltorio" role="region" aria-label="Detalle de unidades publicadas" tabIndex={0}>
          <table className="stock__tabla">
            <caption className="stock__caption">Unidades publicadas</caption>
            <thead>
              <tr>
                <th scope="col">Unidad</th>
                <th scope="col">Tipología</th>
                <th scope="col">Piso</th>
                <th scope="col">Orientación</th>
                <th scope="col">Superficie</th>
                <th scope="col">Precio</th>
                <th scope="col">Estado</th>
              </tr>
            </thead>
            <tbody>
              {unidades.map((u) => (
                <tr key={u.id} className={u.estado === 'reservada' ? 'stock__fila--reservada' : undefined}>
                  <th scope="row">{u.numero}</th>
                  <td>{tipologias.find((t) => t.id === u.tipologiaId)?.codigo ?? '—'}</td>
                  <td>{u.piso ?? '—'}</td>
                  <td>{u.orientacion || '—'}</td>
                  <td>{u.superficieUtil ? `${formatNumero(u.superficieUtil, 2)} m²` : '—'}</td>
                  <td>UF {formatNumero(u.precioUF)}</td>
                  <td>{nombreEstadoUnidad(u.estado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
