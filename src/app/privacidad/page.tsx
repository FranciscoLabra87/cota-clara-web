import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/PageHero';
import { site, whatsappHref } from '@/data/site';

export const metadata: Metadata = {
  title: 'Política de privacidad',
  description:
    'Qué datos personales recoge Cota Clara en su sitio, para qué los usa, cuánto los guarda y cómo pedir que los borremos.',
  alternates: { canonical: `${site.url}/privacidad` },
};

// Última revisión del texto. Se actualiza a mano cuando cambia lo que el
// sitio recoge, no en cada despliegue.
const ACTUALIZADA = '9 de diciembre de 2026';

export default function PrivacidadPage() {
  return (
    <>
      <PageHero
        migas={[{ href: '/', label: 'Inicio' }, { label: 'Política de privacidad' }]}
        title="Política de privacidad"
        lead="Qué datos recogemos, para qué los usamos y cómo pedirnos que los borremos."
        compacto
      />

      <section className="section section--after-hero">
        <div className="container legal">
          <p className="legal__fecha">Última actualización: {ACTUALIZADA}</p>

          <p className="legal__entrada">
            Esta política explica qué datos personales recoge {site.nombre} a través de{' '}
            {site.url.replace('https://', '')}, con qué fin y por cuánto tiempo. Está escrita para que
            se entienda sin abogado, y describe lo que el sitio hace de verdad, no lo que podría
            llegar a hacer.
          </p>

          <h2 className="legal__titulo">Quién responde por tus datos</h2>
          <p className="legal__parrafo">
            {site.nombre}, con oficina en {site.direccion}. Para cualquier asunto de esta política
            escribe a{' '}
            <a className="legal__enlace" href={`mailto:${site.email}`}>
              {site.email}
            </a>
            , llama al{' '}
            <a className="legal__enlace" href={`tel:${site.telefonoHref}`}>
              {site.telefono}
            </a>{' '}
            o escribe por{' '}
            <a className="legal__enlace" href={whatsappHref()} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
            .
          </p>

          <h2 className="legal__titulo">Qué datos recogemos</h2>

          <h3 className="legal__subtitulo">Los que nos entregas tú</h3>
          <p className="legal__parrafo">
            Cuando completas un formulario del sitio —el de contacto, el de una ficha de propiedad o
            el de tasación— guardamos lo que escribiste: nombre, correo electrónico, teléfono, el
            motivo de tu consulta, la comuna o el tipo de propiedad cuando corresponde, la fecha que
            propusiste para reunirnos y tu mensaje. Si la solicitud salió de una ficha, guardamos
            también de qué propiedad se trata.
          </p>
          <p className="legal__parrafo">
            No pedimos ni queremos RUT, renta, situación crediticia ni datos de tu familia en estos
            formularios. Si nos los escribes dentro del mensaje, quedan guardados con él.
          </p>

          <h3 className="legal__subtitulo">Los que recoge el sitio solo</h3>
          <ul className="legal__lista">
            <li>
              <strong>Tu dirección IP</strong>, y solo al enviar un formulario. Sirve para frenar el
              envío automático de solicitudes falsas. Se borra al día siguiente.
            </li>
            <li>
              <strong>Un conteo de visitas por propiedad y por día.</strong> Es un número: cuántas
              veces se abrió una ficha. No guarda quién la abrió, ni tu IP, ni tu navegador, ni
              cookies.
            </li>
            <li>
              <strong>Mediciones agregadas de tráfico</strong>, con Cloudflare Web Analytics. No usa
              cookies ni sigue a una persona entre sitios.
            </li>
          </ul>

          <h3 className="legal__subtitulo">Cookies</h3>
          <p className="legal__parrafo">
            El sitio público no usa cookies de publicidad ni de seguimiento, y no hay banner de
            cookies porque no hay nada que consentir. La única cookie que existe es la de sesión del
            acceso corporativo, que se crea cuando alguien del equipo entra al panel interno y
            desaparece al cerrar sesión. Si en algún formulario aparece una verificación
            anti-robots, la provee Cloudflare Turnstile.
          </p>

          <h2 className="legal__titulo">Para qué los usamos</h2>
          <ul className="legal__lista">
            <li>Responder tu consulta y coordinar una reunión, una visita o una tasación.</li>
            <li>
              Mandarte una confirmación automática de que recibimos tu solicitud, con nuestras vías
              de contacto y, cuando viene al caso, propiedades parecidas a la que consultaste.
            </li>
            <li>Llevar el seguimiento comercial de tu consulta dentro de nuestro equipo.</li>
            <li>Evitar el abuso de los formularios y mantener el sitio en pie.</li>
          </ul>
          <p className="legal__parrafo">
            No vendemos tus datos. No los cedemos a terceros para que te ofrezcan sus productos. No
            te inscribimos en una lista de correo por haber llenado un formulario.
          </p>

          <h2 className="legal__titulo">Con quién los compartimos</h2>
          <p className="legal__parrafo">
            Solo con los proveedores que necesitamos para que el sitio funcione, y solo con lo
            necesario:
          </p>
          <ul className="legal__lista">
            <li>
              <strong>Cloudflare</strong>, donde está alojado el sitio y su base de datos.
            </li>
            <li>
              <strong>Resend</strong>, que entrega los correos de aviso y de confirmación.
            </li>
            <li>
              <strong>WireNet</strong>, donde viven nuestras casillas de correo.
            </li>
            <li>
              <strong>Un corredor asociado</strong>, únicamente si llegaste por su enlace de difusión
              y solo para que sepa que tu consulta vino de ahí. El trato comercial lo lleva{' '}
              {site.nombre}.
            </li>
          </ul>
          <p className="legal__parrafo">
            Si llegas desde un anuncio en Instagram o Facebook y completas el formulario dentro de
            esa aplicación, Meta recoge tus datos según su propia política y nos los entrega a
            nosotros. Desde ese momento los tratamos como dice esta página.
          </p>

          <h2 className="legal__titulo">Cuánto tiempo los guardamos</h2>
          <ul className="legal__lista">
            <li>
              <strong>Tu dirección IP:</strong> un día.
            </li>
            <li>
              <strong>Tu solicitud y el seguimiento comercial:</strong> mientras la conversación siga
              abierta y por el tiempo que necesitemos para responder por nuestro trabajo. Si nos
              pides que los borremos, los borramos.
            </li>
            <li>
              <strong>El conteo de visitas:</strong> indefinidamente, porque no identifica a nadie.
            </li>
          </ul>

          <h2 className="legal__titulo">Tus derechos</h2>
          <p className="legal__parrafo">
            Puedes pedirnos que te digamos qué datos tuyos tenemos, que los corrijamos si están
            equivocados, que los borremos o que dejemos de usarlos. Escríbenos a{' '}
            <a className="legal__enlace" href={`mailto:${site.email}`}>
              {site.email}
            </a>{' '}
            y te respondemos dentro de los plazos que fija la ley chilena sobre protección de la
            vida privada. No te vamos a pedir que justifiques el motivo.
          </p>
          <p className="legal__parrafo">
            Los correos automáticos que mandamos son el acuse de una solicitud tuya, no publicidad.
            Si prefieres no recibirlos, dilo y no te los mandamos más.
          </p>

          <h2 className="legal__titulo">Seguridad</h2>
          <p className="legal__parrafo">
            El sitio viaja cifrado de punta a punta. Las solicitudes quedan en una base de datos a la
            que solo accede el equipo de {site.nombre} con usuario y contraseña propios, y cada
            ingreso queda registrado. Las contraseñas se guardan cifradas, nunca en texto claro.
            Ningún sistema es infalible: si algo pasara con tus datos, te lo diríamos.
          </p>

          <h2 className="legal__titulo">Menores de edad</h2>
          <p className="legal__parrafo">
            El sitio no está dirigido a menores de 18 años y no les pedimos datos a sabiendas.
          </p>

          <h2 className="legal__titulo">Cambios a esta política</h2>
          <p className="legal__parrafo">
            Si cambia lo que recogemos o para qué lo usamos, cambiamos esta página y movemos la fecha
            de arriba. No tiene letra chica ni versiones anteriores escondidas.
          </p>

          <p className="legal__cierre">
            ¿Dudas con algo de esto?{' '}
            <Link className="legal__enlace" href="/contacto">
              Escríbenos
            </Link>{' '}
            y lo conversamos.
          </p>
        </div>
      </section>
    </>
  );
}
