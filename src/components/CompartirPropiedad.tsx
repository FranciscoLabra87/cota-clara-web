'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';

/**
 * Compartir una ficha: WhatsApp directo, y el menú del teléfono para todo lo
 * demás (Messenger, Instagram, correo). En un computador sin ese menú, el
 * segundo botón copia el enlace.
 *
 * Los dos botones llevan `data-clic="compartir"`: el contador de la ficha
 * los cuenta como compartir, no como un WhatsApp al equipo.
 *
 * El menú del sistema se detecta al montarse: en el servidor no existe, así
 * que el botón parte diciendo «Copiar enlace» y cambia si el navegador lo trae.
 */
export function CompartirPropiedad({ url, titulo }: { url: string; titulo: string }) {
  const [nativo, setNativo] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    setNativo(typeof navigator.share === 'function');
  }, []);

  const texto = `${titulo} · Cota Clara`;

  async function compartir() {
    if (nativo) {
      try {
        await navigator.share({ title: texto, text: texto, url });
      } catch {
        // La persona cerró el menú: no hay nada que avisar.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="compartir">
      <span className="compartir__etiqueta">Compartir</span>
      <a
        className="button button--outline button--sm compartir__boton"
        href={`https://wa.me/?text=${encodeURIComponent(`${texto}\n${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        data-clic="compartir"
      >
        <Icon name="whatsapp" className="icon compartir__icono" />
        WhatsApp
      </a>
      <button type="button" className="button button--outline button--sm compartir__boton" onClick={compartir} data-clic="compartir">
        {nativo ? 'Otras apps' : copiado ? 'Enlace copiado' : 'Copiar enlace'}
      </button>
    </div>
  );
}
