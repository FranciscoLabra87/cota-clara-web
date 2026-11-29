import Link from 'next/link';
import type { ReactNode } from 'react';
import { site } from '@/data/site';
import { Illustration } from './Illustration';
import { JsonLd } from './JsonLd';

type Props = {
  migas: { href?: string; label: string }[];
  title: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
  variant?: 'property' | 'catalog';
};

/** Las mismas migas que se ven, como BreadcrumbList. La última es la página actual y va sin enlace. */
function migasEstructuradas(migas: Props['migas']) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: migas.map((m, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: m.label,
      ...(m.href ? { item: new URL(m.href, site.url).href } : {}),
    })),
  };
}

export function PageHero({ migas, title, lead, children, variant }: Props) {
  return (
    <section className={`page-hero${variant ? ` page-hero--${variant}` : ''}`}>
      <JsonLd datos={migasEstructuradas(migas)} />
      {variant === 'property' ? null : (
        <div className="page-hero__media" aria-hidden="true">
          <Illustration variant="skyline" seed={4} tono="atardecer" className="page-hero__art" />
        </div>
      )}
      <div className="page-hero__inner container">
        <nav aria-label="Ruta de navegación">
          <ol className="breadcrumb">
            {migas.map((m) => (
              <li key={m.label} className="breadcrumb__item">
                {m.href ? (
                  <Link className="breadcrumb__link" href={m.href}>
                    {m.label}
                  </Link>
                ) : (
                  <span aria-current="page">{m.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="page-hero__title">{title}</h1>
        {lead ? <p className="page-hero__lead">{lead}</p> : null}
        {children}
      </div>
    </section>
  );
}
