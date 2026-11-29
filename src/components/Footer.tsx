import Link from 'next/link';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { catalogosPorOperacion, mapaHref, site, whatsappHref } from '@/data/site';
import { servicios } from '@/data/services';
import { segmentos } from '@/data/properties';
import { comunasVenta } from '@/data/comunas';

export function Footer() {
  const anio = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <Logo variant="negativo" />
            <p className="site-footer__concept">{site.concepto}</p>
            <p className="site-footer__motto">{site.lema}</p>
            <nav aria-label="Redes sociales">
              <ul className="site-footer__social">
                <li><a className="site-footer__link" href={site.facebook} target="_blank" rel="noopener noreferrer">Facebook</a></li>
                <li><a className="site-footer__link" href={site.instagram} target="_blank" rel="noopener noreferrer">Instagram</a></li>
              </ul>
            </nav>
          </div>

          <nav className="site-footer__col" aria-label="Servicios">
            <h2 className="site-footer__title">Servicios</h2>
            <ul className="site-footer__list">
              <li><Link className="site-footer__link" href="/vender-y-tasar">Vender y tasar</Link></li>
              {servicios.map((s) => (
                <li key={s.slug}>
                  <Link className="site-footer__link" href={`/servicios/${s.slug}`}>
                    {s.nombre}
                  </Link>
                </li>
              ))}
              <li><Link className="site-footer__link" href="/servicios/tasaciones/las-condes">Tasación en Las Condes</Link></li>
            </ul>
          </nav>

          <nav className="site-footer__col" aria-label="Propiedades">
            <h2 className="site-footer__title">Propiedades</h2>
            <ul className="site-footer__list">
              <li><Link className="site-footer__link" href={catalogosPorOperacion.arriendo}>Arriendos</Link></li>
              <li><Link className="site-footer__link" href={catalogosPorOperacion.venta}>Comprar</Link></li>
              <li><Link className="site-footer__link" href="/proyectos-de-inversion">Proyectos nuevos</Link></li>
              <li><Link className="site-footer__link" href={segmentos.usado.href}>Propiedades usadas</Link></li>
              {comunasVenta.map((c) => (
                <li key={c.slug}><Link className="site-footer__link" href={`${catalogosPorOperacion.venta}/${c.slug}`}>En venta en {c.nombre}</Link></li>
              ))}
              <li><Link className="site-footer__link" href="/propiedades">Ver todas</Link></li>
            </ul>
          </nav>

          <div className="site-footer__col site-footer__col--contact">
            <h2 className="site-footer__title">Contacto</h2>
            <ul className="site-footer__list">
              <li>
                <a className="site-footer__link site-footer__link--icon" href={`tel:${site.telefonoHref}`}>
                  <Icon name="phone" /> {site.telefono}
                </a>
              </li>
              <li>
                <a className="site-footer__link site-footer__link--icon" href={`mailto:${site.email}`}>
                  <Icon name="mail" /> {site.email}
                </a>
              </li>
              <li>
                <a className="site-footer__link site-footer__link--icon" href={whatsappHref()} target="_blank" rel="noopener noreferrer">
                  <Icon name="whatsapp" /> WhatsApp
                </a>
              </li>
              <li>
                <a className="site-footer__link site-footer__link--icon" href={mapaHref} target="_blank" rel="noopener noreferrer">
                  <Icon name="pin" /> {site.direccion}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="site-footer__bottom">
          <p>
            © {anio} {site.nombre} · {site.bajada}
          </p>
          <ul className="site-footer__legal">
            <li>
              <Link className="site-footer__link" href="/privacidad">
                Política de privacidad
              </Link>
            </li>
            <li><Link className="site-footer__link" href="/terminos">Términos de uso</Link></li>
            <li><Link className="site-footer__link" href="/cookies">Cookies y preferencias</Link></li>
            <li><Link className="site-footer__link" href="/acceso">Acceso corporativo</Link></li>
            <li>
              <Link className="site-footer__link" href="/servicios/corretaje#honorarios">
                Qué cobramos y por qué
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
