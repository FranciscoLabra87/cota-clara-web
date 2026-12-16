'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { esGrupoNav, navegacion, site, whatsappHref } from '@/data/site';

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  // El submenú abierto, por su label. Solo uno a la vez.
  const [grupo, setGrupo] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
    setGrupo(null);
  }, [pathname]);

  // Un clic fuera de la cabecera cierra el submenú abierto.
  useEffect(() => {
    if (!grupo) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target instanceof Node)) return;
      if (!document.querySelector('.site-header')?.contains(e.target)) setGrupo(null);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [grupo]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    if (open) document.body.style.overflow = 'hidden';
    // Escape cierra primero el submenú; si no hay ninguno abierto, el menú móvil.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (grupo) setGrupo(null);
      else setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 900) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open, grupo]);

  const transparent = !scrolled && !open;
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const alternar = (label: string) => setGrupo((v) => (v === label ? null : label));

  const modifiers = [transparent ? 'site-header--transparent' : '', open ? 'site-header--open' : ''].filter(Boolean).join(' ');

  return (
    <header className={`site-header ${modifiers}`.trim()}>
      <div className="site-header__inner container">
        <Link href="/" className="site-header__brand" aria-label="Cota Clara, ir al inicio" onClick={() => setOpen(false)}>
          <Logo variant={transparent || open ? 'negativo' : 'color'} />
        </Link>

        <nav className="nav" aria-label="Principal">
          <ul className="nav__list">
            {navegacion.map((item, i) => {
              if (!esGrupoNav(item)) {
                return (
                  <li key={item.href} className="nav__item">
                    <Link
                      href={item.href}
                      className={`nav__link${isActive(item.href) ? ' nav__link--active' : ''}`}
                      aria-current={isActive(item.href) ? 'page' : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              }

              const abierto = grupo === item.label;
              const activo = item.items.some((sub) => isActive(sub.href));
              const id = `nav-grupo-${i}`;

              // El submenú se abre con clic, no al pasar el mouse: el mismo
              // gesto sirve en el escritorio y en pantallas táctiles, y el clic
              // sobre el botón abierto lo cierra sin pelear con el hover.
              return (
                <li
                  key={item.label}
                  className="nav__item nav__item--grupo"
                  onBlur={(e) => {
                    // Salir del grupo con el tabulador también lo cierra.
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setGrupo((v) => (v === item.label ? null : v));
                    }
                  }}
                >
                  <button
                    type="button"
                    className={`nav__link nav__trigger${activo ? ' nav__link--active' : ''}`}
                    aria-expanded={abierto}
                    aria-controls={id}
                    onClick={() => alternar(item.label)}
                  >
                    {item.label}
                    <Icon name="chevronDown" className={`nav__chevron${abierto ? ' nav__chevron--abierto' : ''}`} />
                  </button>
                  <ul id={id} className={`nav__panel${abierto ? ' nav__panel--open' : ''}`} inert={!abierto}>
                    {item.items.map((sub) => (
                      <li key={sub.href}>
                        <Link
                          href={sub.href}
                          className={`nav__panel-link${isActive(sub.href) ? ' nav__panel-link--active' : ''}${sub.destacado ? ' nav__panel-link--destacado' : ''}`}
                          aria-current={isActive(sub.href) ? 'page' : undefined}
                          onClick={() => setGrupo(null)}
                        >
                          {sub.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
            <li className="nav__item">
              <Link
                href="/acceso"
                className={`nav__link nav__link--acceso${isActive('/acceso') ? ' nav__link--active' : ''}`}
                aria-current={isActive('/acceso') ? 'page' : undefined}
              >
                <Icon name="key" className="nav__link-icon" />
                Acceso Corporativo
              </Link>
            </li>
          </ul>
        </nav>

        {/* El teléfono queda en el menú móvil, el pie y la página de contacto. */}
        <div className="site-header__actions">
          <Link className="button button--primary button--sm site-header__cta" href="/contacto">
            Contacto
          </Link>
          <button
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
        id="menu-movil"
        className={`mobile-menu${open ? ' mobile-menu--open' : ''}`}
        aria-label="Menú móvil"
        aria-hidden={!open}
        inert={!open}
      >
        <p className="mobile-menu__eyebrow">Explora Cota Clara</p>
        <ul className="mobile-menu__list">
          {navegacion.map((item, i) => {
            if (!esGrupoNav(item)) {
              return (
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
              );
            }

            const abierto = grupo === item.label;
            const activo = item.items.some((sub) => isActive(sub.href));
            const id = `movil-grupo-${i}`;

            return (
              <li key={item.label}>
                <button
                  type="button"
                  className={`mobile-menu__link mobile-menu__trigger${activo ? ' mobile-menu__link--active' : ''}`}
                  aria-expanded={abierto}
                  aria-controls={id}
                  onClick={() => alternar(item.label)}
                >
                  {item.label}
                  <Icon name="chevronDown" className={`mobile-menu__chevron${abierto ? ' mobile-menu__chevron--abierto' : ''}`} />
                </button>
                <ul id={id} className={`mobile-menu__sub${abierto ? ' mobile-menu__sub--open' : ''}`} inert={!abierto}>
                  {item.items.map((sub) => (
                    <li key={sub.href}>
                      <Link
                        href={sub.href}
                        className={`mobile-menu__sub-link${isActive(sub.href) ? ' mobile-menu__sub-link--active' : ''}${sub.destacado ? ' mobile-menu__sub-link--destacado' : ''}`}
                        aria-current={isActive(sub.href) ? 'page' : undefined}
                        onClick={() => setOpen(false)}
                      >
                        {sub.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
          <li>
            <Link
              href="/contacto"
              className={`mobile-menu__link${isActive('/contacto') ? ' mobile-menu__link--active' : ''}`}
              aria-current={isActive('/contacto') ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              Contacto
            </Link>
          </li>
          <li>
            <Link
              href="/acceso"
              className={`mobile-menu__link mobile-menu__link--acceso${isActive('/acceso') ? ' mobile-menu__link--active' : ''}`}
              aria-current={isActive('/acceso') ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon name="key" /> Acceso Corporativo
            </Link>
          </li>
        </ul>
        <div className="mobile-menu__footer">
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
