'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { navegacion, site, whatsappHref } from '@/data/site';

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const mobileMenu = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const links = mobileMenu.current?.querySelectorAll<HTMLAnchorElement>('a[href]');
    const last = links?.[links.length - 1];
    const focus = requestAnimationFrame(() => links?.[0]?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
      if (event.key !== 'Tab') return;
      if (event.shiftKey && document.activeElement === toggle.current && last) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        toggle.current?.focus();
      }
    };
    const onResize = () => {
      if (window.matchMedia('(min-width: 1024px)').matches) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(focus);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className={`site-header${open ? ' site-header--open' : ''}`}>
      <div className="site-header__inner container">
        <Link href="/" className="site-header__brand" aria-label="Cota Clara Patrimonio Inmobiliario, ir al inicio" onClick={() => setOpen(false)}>
          <Logo variant={open ? 'negativo' : 'color'} />
        </Link>

        <nav className="nav" aria-label="Principal">
          <ul className="nav__list">
            {navegacion.map((item) => (
              <li key={item.href} className="nav__item">
                <Link
                  href={item.href}
                  className={`nav__link${item.href === '/contacto' ? ' nav__link--contacto' : ''}${isActive(item.href) ? ' nav__link--active' : ''}`}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-header__actions">
          <Link
            href="/acceso"
            className={`nav__link nav__link--acceso${isActive('/acceso') ? ' nav__link--active' : ''}`}
            aria-current={isActive('/acceso') ? 'page' : undefined}
          >
            <Icon name="key" className="nav__link-icon" />
            Acceso corporativo
          </Link>
          <button
            ref={toggle}
            type="button"
            className="site-header__toggle"
            aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={open}
            aria-controls="menu-movil"
            onClick={() => setOpen((v) => !v)}
          >
            <span className="site-header__toggle-bars" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </div>

      <nav
        ref={mobileMenu}
        id="menu-movil"
        className={`mobile-menu${open ? ' mobile-menu--open' : ''}`}
        aria-label="Menú móvil"
        aria-hidden={!open}
        inert={!open}
      >
        <ul className="mobile-menu__list">
          {navegacion.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`mobile-menu__link${isActive(item.href) ? ' mobile-menu__link--active' : ''}`}
                aria-current={isActive(item.href) ? 'page' : undefined}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mobile-menu__footer">
          <Link
            href="/acceso"
            className="mobile-menu__contact"
            aria-current={isActive('/acceso') ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            <Icon name="key" /> Acceso corporativo
          </Link>
          <a className="mobile-menu__contact" href={`tel:${site.telefonoHref}`}>
            <Icon name="phone" /> {site.telefono}
          </a>
          <a className="mobile-menu__contact" href={whatsappHref()} target="_blank" rel="noopener noreferrer">
            <Icon name="whatsapp" /> Escríbenos por WhatsApp
          </a>
        </div>
      </nav>
    </header>
  );
}
