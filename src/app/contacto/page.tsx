import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { LeadForm } from '@/components/LeadForm';
import { PageHero } from '@/components/PageHero';
import { mapaEmbed, mapaHref, site, whatsappHref } from '@/data/site';
import { metadatosPagina } from '@/lib/metadata';

export const metadata = metadatosPagina(
  'Contacto y oficina en Las Condes',
  'Escríbenos para buscar, vender, arrendar, tasar o administrar una propiedad. Oficina en Av. Manquehue Norte 882, Las Condes, y atención por WhatsApp.',
  '/contacto',
);

type ParametrosContacto = Promise<Record<string, string | string[] | undefined>>;

export default async function ContactoPage({ searchParams }: { searchParams: ParametrosContacto }) {
  const parametros = await searchParams;
  const valor = (clave: string) => {
    const dato = parametros[clave];
    return Array.isArray(dato) ? dato[0] : dato;
  };
  const busqueda = valor('motivo') === 'busqueda' ? {
    operacion: valor('operacion'),
    comuna: valor('comuna'),
    tipo: valor('tipo'),
    precio: valor('precio'),
  } : undefined;

  return (
    <>
      <PageHero
        migas={[{ href: '/', label: 'Inicio' }, { label: 'Contacto' }]}
        title={busqueda ? 'Cuéntanos qué propiedad buscas' : 'Contacta al equipo de Cota Clara'}
        lead={busqueda ? 'Revisaremos tus criterios y te contactaremos para ayudarte a buscar.' : 'Conversemos sobre tu búsqueda, venta, arriendo, tasación o gestión patrimonial.'}
      />
      <section className="section section--after-hero section--tint">
        <div className="container contact">
          <div className="contact__form">
            <LeadForm
              variante="contacto"
              titulo={busqueda ? 'Tu búsqueda' : 'Escríbenos'}
              bajada={busqueda ? 'Revisa los criterios y agrega los detalles que te importan.' : undefined}
              boton={busqueda ? 'Enviar mi búsqueda' : 'Enviar mensaje'}
              busqueda={busqueda}
            />
          </div>
          <section className="contact__info" id="equipo" aria-labelledby="contacto-equipo-titulo">
            <h2 className="contact__info-title" id="contacto-equipo-titulo">Equipo Cota Clara</h2>
            <ul className="contact__list">
              <li className="contact__item">
                <Icon name="phone" className="contact__icon" />
                <div>
                  <p className="contact__label">Teléfono</p>
                  <a className="contact__value" href={`tel:${site.telefonoHref}`}>
                    {site.telefono}
                  </a>
                </div>
              </li>
              <li className="contact__item">
                <Icon name="mail" className="contact__icon" />
                <div>
                  <p className="contact__label">Correo</p>
                  <a className="contact__value" href={`mailto:${site.email}`}>
                    {site.email}
                  </a>
                </div>
              </li>
              <li className="contact__item">
                <Icon name="whatsapp" className="contact__icon" />
                <div>
                  <p className="contact__label">WhatsApp</p>
                  <a className="contact__value" href={whatsappHref()} target="_blank" rel="noopener noreferrer">
                    Escríbenos
                  </a>
                </div>
              </li>
              <li className="contact__item">
                <Icon name="pin" className="contact__icon" />
                <div>
                  <p className="contact__label">Oficina</p>
                  <a className="contact__value" href={mapaHref} target="_blank" rel="noopener noreferrer">
                    {site.calle}
                  </a>
                  <p className="contact__text">
                    {site.edificio}, {site.comuna}
                  </p>
                </div>
              </li>
              <li className="contact__item">
                <Icon name="clock" className="contact__icon" />
                <div>
                  <p className="contact__label">Horario</p>
                  <p className="contact__value">{site.horario}</p>
                </div>
              </li>
            </ul>
            <div className="contact__brand">
              <span className="contact__brand-label">Cota Clara · Patrimonio Inmobiliario</span>
              <p className="contact__brand-motto">{site.lema}</p>
              <p className="contact__brand-location">{site.direccion}</p>
            </div>
            <div className="contact__privacy" id="privacidad">
              <p className="contact__label">Privacidad</p>
              <p className="contact__text">
                Usamos los datos del formulario para responder y dar seguimiento a tu solicitud. Conoce los proveedores que intervienen y cómo
                solicitar acceso, corrección o eliminación en nuestra <Link href="/privacidad">política de privacidad</Link>.
              </p>
            </div>
          </section>
        </div>
      </section>

      <section className="section" aria-labelledby="oficina-titulo">
        <div className="container office-map">
          <div className="office-map__info">
            <span className="eyebrow">Dónde estamos</span>
            <h2 className="office-map__title" id="oficina-titulo">
              Nuestra oficina
            </h2>
            <address className="office-map__address">
              {site.calle}
              <br />
              {site.edificio}
              <br />
              {site.comuna}, Santiago
            </address>
            <p className="office-map__hours">{site.horario}</p>
            <a className="button button--primary" href={mapaHref} target="_blank" rel="noopener noreferrer">
              Cómo llegar
            </a>
          </div>
          <div className="office-map__frame">
            <iframe
              className="office-map__iframe"
              src={mapaEmbed}
              title={`Mapa de la oficina de Cota Clara en ${site.direccion}`}
              loading="lazy"
              allowFullScreen
            />
          </div>
        </div>
      </section>
    </>
  );
}
