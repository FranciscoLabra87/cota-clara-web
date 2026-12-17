'use client';

import { useEffect } from 'react';
import { accionDeClic, type AccionClic } from '@/lib/clics-acciones';

// Avisa que alguien abrió la ficha. Va desde el navegador y no desde el
// servidor a propósito: Next precarga las fichas cuando sus enlaces aparecen
// en pantalla, y los buscadores sin JavaScript también las piden. Contar en
// el servidor sumaría todo eso como si fueran visitas.
//
// Una vez por ficha y por pestaña: recargar la página no suma de nuevo.
//
// Mientras la ficha está abierta, avisa también cuando se pulsa un botón de
// contacto: WhatsApp, llamar, solicitar la visita o compartir. Se escucha en
// todo el documento, así cuentan también el botón flotante de WhatsApp y los
// teléfonos de la cabecera y el pie, que no son de la ficha pero se pulsan
// desde ella. Una vez por acción, por ficha y por pestaña: lo que se mide es
// cuánta gente quiso contactar, no cuántas veces tocó el botón.

function avisar(cuerpo: { slug: string; accion?: AccionClic }) {
  fetch('/api/visitas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
    keepalive: true,
  }).catch(() => {});
}

/** Marca la clave en la pestaña. Devuelve si ya estaba. Sin sessionStorage (modo privado estricto) se cuenta igual. */
function yaContado(clave: string) {
  try {
    if (sessionStorage.getItem(clave)) return true;
    sessionStorage.setItem(clave, '1');
  } catch {
    // Se cuenta igual.
  }
  return false;
}

export function ContadorVisita({ slug }: { slug: string }) {
  useEffect(() => {
    if (!yaContado(`visita:${slug}`)) avisar({ slug });

    function alPulsar(evento: MouseEvent) {
      // Clic principal o con la rueda (abrir en otra pestaña); el derecho no.
      if (evento.button > 1 || !(evento.target instanceof Element)) return;
      const elemento = evento.target.closest('a[href], [data-clic]');
      if (!elemento) return;
      const accion = accionDeClic(elemento.getAttribute('href'), elemento.getAttribute('data-clic'), window.location.origin);
      if (accion && !yaContado(`clic:${slug}:${accion}`)) avisar({ slug, accion });
    }

    document.addEventListener('click', alPulsar, true);
    document.addEventListener('auxclick', alPulsar, true);
    return () => {
      document.removeEventListener('click', alPulsar, true);
      document.removeEventListener('auxclick', alPulsar, true);
    };
  }, [slug]);

  return null;
}
