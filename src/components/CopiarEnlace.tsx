'use client';

import { useState } from 'react';

/** Botón que copia un enlace al portapapeles y lo dice por 2,5 segundos. */
export function CopiarEnlace({
  enlace,
  etiqueta = 'Copiar enlace',
  clase = 'button button--outline button--sm',
}: {
  enlace: string;
  etiqueta?: string;
  clase?: string;
}) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin permiso de portapapeles el enlace igual se ve y se puede copiar a mano.
      setCopiado(false);
    }
  }

  return (
    <button type="button" className={clase} onClick={copiar}>
      {copiado ? 'Copiado' : etiqueta}
    </button>
  );
}
