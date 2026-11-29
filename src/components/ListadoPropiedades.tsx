import Link from 'next/link';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import type { Condicion, Operacion, PropiedadResumen } from '@/data/properties';
import { comunasVenta, mismaComuna, MINIMO_PROPIEDADES_COMUNA } from '@/data/comunas';
import { resumenesPublicados } from '@/lib/propiedades';
import { PageHero } from './PageHero';
import { PropertyExplorer } from './PropertyExplorer';

/** El texto bajo el listado. La frase con las comunas se arma con lo publicado, así nunca queda vieja. */
export type IntroListado = {
  titulo: string;
  /** Párrafos fijos antes de la frase con las comunas. */
  antes: ReactNode[];
  /** Cómo nombrar lo publicado: «propiedades en arriendo», «propiedades usadas»… */
  queHay: string;
  /** Párrafos fijos después de la frase con las comunas. */
  despues: ReactNode[];
};

type Props = {
  title: string;
  lead: string;
  miga?: string;
  migas?: { href?: string; label: string }[];
  operacion?: Operacion;
  condicion?: Condicion;
  /** Solo las propiedades de esta comuna (las páginas por comuna). */
  comuna?: string;
  intro?: IntroListado;
};

const enumerar = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}` : items[0] ?? '');

/** Las comunas con propiedades publicadas, primero las que tienen más. */
function comunasPorCantidad(propiedades: PropiedadResumen[]): string[] {
  const cuenta = new Map<string, number>();
  for (const p of propiedades) {
    const c = p.comuna.trim();
    if (c) cuenta.set(c, (cuenta.get(c) ?? 0) + 1);
  }
  return [...cuenta].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es-CL')).map(([c]) => c);
}

/** El listado con filtros: lo comparten /propiedades, las páginas de cada segmento y las de cada comuna. */
export async function ListadoPropiedades({ title, lead, miga = title, migas, operacion, condicion, comuna, intro }: Props) {
  // El inventario vendido o publicado en el panel cambia entre peticiones.
  await connection();
  const todas = await resumenesPublicados({ operacion, condicion });
  const propiedades = comuna ? todas.filter((p) => mismaComuna(p.comuna, comuna)) : todas;
  const comunas = comunasPorCantidad(propiedades);
  // Las páginas por comuna que tienen stock suficiente, para enlazarlas desde el listado de venta.
  const paginasComuna = operacion === 'venta' && !comuna ? comunasVenta.filter((c) => todas.filter((p) => mismaComuna(p.comuna, c.nombre)).length >= MINIMO_PROPIEDADES_COMUNA) : [];

  return (
    <>
      <PageHero migas={migas ?? [{ href: '/', label: 'Inicio' }, { label: miga }]} title={title} lead={lead} variant="catalog" />
      <section className="section section--tint section--catalog">
        <div className="container">
          <PropertyExplorer propiedades={propiedades} operacionFija={operacion} />
        </div>
      </section>
      {intro ? (
        <section className="section" aria-labelledby="intro-listado-titulo">
          <div className="container catalog-intro">
            <h2 className="catalog-intro__title" id="intro-listado-titulo">{intro.titulo}</h2>
            {intro.antes.map((parrafo, i) => (
              <p key={`antes-${i}`} className="catalog-intro__text">{parrafo}</p>
            ))}
            {comunas.length ? (
              <p className="catalog-intro__text">
                Hoy tenemos {propiedades.length === 1 ? `1 ${intro.queHay.replace(/^propiedades/, 'propiedad')}` : `${propiedades.length} ${intro.queHay}`} {propiedades.length === 1 ? 'publicada' : 'publicadas'}.
                {comunas.length === 1 ? ` Están en ${comunas[0]}.` : ` Las encuentras en ${enumerar(comunas)}.`}
                {paginasComuna.length ? (
                  <>
                    {' '}También puedes ver solo las{' '}
                    {paginasComuna.map((c, i) => (
                      <span key={c.slug}>
                        {i > 0 ? (i === paginasComuna.length - 1 ? ' y las ' : ', las ') : null}
                        <Link href={`/comprar/${c.slug}`}>propiedades en venta en {c.nombre}</Link>
                      </span>
                    ))}
                    .
                  </>
                ) : null}
              </p>
            ) : null}
            {intro.despues.map((parrafo, i) => (
              <p key={`despues-${i}`} className="catalog-intro__text">{parrafo}</p>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
