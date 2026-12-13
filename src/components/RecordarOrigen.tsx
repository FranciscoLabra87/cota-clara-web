'use client';

import { useEffect } from 'react';
import { armarOrigen } from '@/lib/origen';

// Anota de dónde llegó la persona la primera vez que abre el sitio en esta
// pestaña: los utm_* del anuncio y el sitio que la mandó. Va en el layout
// porque se puede entrar por la portada y escribir recién en una ficha; si lo
// leyera el formulario al montarse, la página de entrada ya no estaría en la
// barra. LeadForm lo manda con la solicitud.
const LLAVE_ORIGEN = 'cota_origen';

export function origenRecordado(): string {
  try {
    return sessionStorage.getItem(LLAVE_ORIGEN) ?? '';
  } catch {
    return '';
  }
}

export function RecordarOrigen() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem(LLAVE_ORIGEN) !== null) return;
      sessionStorage.setItem(LLAVE_ORIGEN, armarOrigen(window.location.href, document.referrer));
    } catch {
      // Sin sessionStorage (modo privado estricto) la solicitud entra sin origen.
    }
  }, []);
  return null;
}
