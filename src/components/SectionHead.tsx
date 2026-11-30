import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from './Icon';

type Props = {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  link?: { href: string; label: string };
  light?: boolean;
  /** Titular centrado en columna angosta, para las secciones sin enlace al costado. */
  center?: boolean;
  id?: string;
};

export function SectionHead({ eyebrow, title, lead, link, light = false, center = false, id }: Props) {
  const clases = ['section-head'];
  if (light) clases.push('section-head--light');
  if (center) clases.push('section-head--center');

  return (
    <div className={clases.join(' ')}>
      <div className="section-head__text">
        {eyebrow ? <span className={`eyebrow${light ? ' eyebrow--light' : ''}`}>{eyebrow}</span> : null}
        <h2 className="section-head__title" id={id}>
          {title}
        </h2>
        {lead ? <p className="section-head__lead">{lead}</p> : null}
      </div>
      {link ? (
        <Link className="link-arrow" href={link.href}>
          {link.label}
          <Icon name="arrow" className="link-arrow__icon" />
        </Link>
      ) : null}
    </div>
  );
}
