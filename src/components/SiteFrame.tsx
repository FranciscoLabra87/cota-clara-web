'use client';

import { useSelectedLayoutSegment } from 'next/navigation';
import type { ReactNode } from 'react';

type Props = {
  cabecera: ReactNode;
  pie: ReactNode;
  children: ReactNode;
};

export function SiteFrame({ cabecera, pie, children }: Props) {
  const interno = useSelectedLayoutSegment() === 'panel';

  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      {interno ? children : (
        <>
          {cabecera}
          <main id="contenido" className="site-main">
            {children}
          </main>
          {pie}
        </>
      )}
    </>
  );
}
