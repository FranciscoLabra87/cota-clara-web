import Image from 'next/image';
import type { Tipologia } from '@/data/properties';
import { formatNumero } from '@/lib/format';

const superficie = (metros: number) => `${formatNumero(metros, 2)} m²`;

export function PlanosTipologias({ tipologias }: { tipologias: Tipologia[] }) {
  const grupos = new Map<number, Tipologia[]>();
  for (const tipologia of tipologias) {
    const grupo = grupos.get(tipologia.dormitorios) ?? [];
    grupo.push(tipologia);
    grupos.set(tipologia.dormitorios, grupo);
  }
  const dormitorios = [...grupos.keys()].sort((a, b) => a - b);
  const nombreGrupo = (cantidad: number) =>
    cantidad === 0 ? 'Estudio' : `${cantidad} ${cantidad === 1 ? 'dormitorio' : 'dormitorios'}`;

  return (
    <section className="section tipologias" aria-labelledby="tipologias">
      <div className="container">
        <div className="section-head">
          <div className="section-head__text">
            <h2 className="section-head__title" id="tipologias">Tipologías y planos</h2>
            <p className="tipologias__nota">Las superficies son aproximadas. Algunos modelos pueden compartir una ilustración referencial.</p>
          </div>
        </div>
        {dormitorios.length > 1 ? (
          <nav className="tipologias__navegacion" aria-label="Tipologías por dormitorios">
            {dormitorios.map((cantidad) => (
              <a className="button button--outline" key={cantidad} href={`#tipologias-${cantidad}`}>
                {nombreGrupo(cantidad)}
              </a>
            ))}
          </nav>
        ) : null}
        {dormitorios.map((cantidad) => (
          <div className="tipologias__grupo" id={`tipologias-${cantidad}`} key={cantidad}>
            <h3 className="tipologias__grupo-titulo">{nombreGrupo(cantidad)}</h3>
            <ul className="tipologias__lista" role="list">
              {grupos.get(cantidad)?.map((tipologia) => (
                <li className="tipologias__modelo" key={tipologia.id}>
                  <div className="tipologias__encabezado">
                    <h4 className="tipologias__codigo">Modelo {tipologia.codigo}</h4>
                    {tipologia.banos > 0 ? <span>{tipologia.banos} {tipologia.banos === 1 ? 'baño' : 'baños'}</span> : null}
                  </div>
                  {tipologia.plano ? (
                    <a
                      className="tipologias__plano"
                      href={tipologia.plano}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ampliar plano del modelo ${tipologia.codigo} (abre en otra pestaña)`}
                    >
                      <Image
                        src={tipologia.plano}
                        alt={`Distribución referencial del modelo ${tipologia.codigo}`}
                        fill
                        sizes="(max-width: 560px) 90vw, (max-width: 820px) 44vw, 288px"
                      />
                      <span className="tipologias__ampliar">Ampliar plano</span>
                    </a>
                  ) : null}
                  <dl className="tipologias__superficies">
                    <div>
                      <dt>Útil</dt>
                      <dd>{tipologia.superficieUtil > 0 ? superficie(tipologia.superficieUtil) : '—'}</dd>
                    </div>
                    <div>
                      <dt>Terraza</dt>
                      <dd>{tipologia.superficieTerraza > 0 ? superficie(tipologia.superficieTerraza) : '—'}</dd>
                    </div>
                    <div>
                      <dt>Total</dt>
                      <dd>{tipologia.superficieUtil > 0 ? superficie(tipologia.superficieUtil + tipologia.superficieTerraza) : '—'}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
