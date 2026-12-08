'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import type { ReactNode } from 'react';

type Props = { children: ReactNode; cabecera: ReactNode; pie: ReactNode; contacto: ReactNode };

export function SitioPublico({ children, cabecera, pie, contacto }: Props) {
  if (useSelectedLayoutSegment() === 'panel') return children;

  return (
    <>
      {cabecera}
      <main id="contenido" className="site-main" tabIndex={-1}>{children}</main>
      {pie}
      {contacto}
    </>
  );
}
