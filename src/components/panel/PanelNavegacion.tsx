'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { LogoSymbol } from '@/components/Logo';
import { CerrarSesion } from './CerrarSesion';

export type EnlacePanel = { href: string; label: string; pendientes?: number };

type Props = {
  enlaces: EnlacePanel[];
  nombre: string;
  rol: string;
  inicio: string;
};

export function PanelNavegacion({ enlaces, nombre, rol, inicio }: Props) {
  const ruta = usePathname();
  const navId = useId();
  const boton = useRef<HTMLButtonElement>(null);
  const [menuEn, setMenuEn] = useState<string | null>(null);
  const abierto = menuEn === ruta;
  const rutaDeSeccion = /^\/panel\/propiedades\/[^/]+\/seguimiento$/.test(ruta) ? '/panel/crm' : ruta;
  const actual = enlaces.find(({ href }) => rutaDeSeccion === href || (href !== '/panel' && rutaDeSeccion.startsWith(`${href}/`)));

  return (
    <header className="panel__bar">
      <div className="panel__bar-inner container">
        <Link className="panel__marca" href={inicio} onClick={() => setMenuEn(null)}>
          <span className="logo logo--negativo panel__marca-logo"><LogoSymbol /></span>
          Corporativos
        </Link>
        <div className="panel__cuenta">
          <div className="panel__identidad">
            <p className="panel__usuario">{nombre}</p>
            <p className="panel__rol">{rol}</p>
          </div>
          <CerrarSesion />
        </div>
      </div>
      <div className="panel__navegacion" onKeyDown={(e) => {
        if (abierto && e.key === 'Escape') {
          setMenuEn(null);
          boton.current?.focus();
        }
      }}>
        <div className="panel__navegacion-inner container">
          <button
            className="panel__menu"
            type="button"
            ref={boton}
            aria-controls={navId}
            aria-expanded={abierto}
            onClick={() => setMenuEn(abierto ? null : ruta)}
          >
            <Icon name="menu" className="panel__menu-icono" />
            <span>Secciones</span>
            <span className="panel__menu-actual">{actual?.label ?? (ruta === '/panel/clave' ? 'Cambiar contraseña' : '')}</span>
            <Icon name="chevronDown" className="panel__menu-icono panel__menu-flecha" />
          </button>
          <nav className="panel__nav" id={navId} aria-label="Corporativos" data-abierto={abierto}>
            <ul className="panel__nav-lista">
              {enlaces.map((enlace) => (
                <li key={enlace.href}>
                  <Link
                    className="panel__nav-link"
                    href={enlace.href}
                    aria-current={actual === enlace ? (ruta === enlace.href ? 'page' : 'location') : undefined}
                    onClick={() => setMenuEn(null)}
                  >
                    {enlace.label}
                    {enlace.pendientes ? (
                      <span className="panel__contador">
                        {enlace.pendientes}<span className="visually-hidden"> sin responder</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="panel__identidad-movil">{nombre} · {rol}</p>
          </nav>
        </div>
      </div>
    </header>
  );
}
