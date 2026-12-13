'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

// Los dos controles del tablero de marketing. El resto de la página es del
// servidor: estos solo llaman a la API y refrescan.

async function errorDe(res: Response): Promise<string> {
  try {
    const datos = (await res.json()) as { error?: string };
    return datos.error ?? `Error ${res.status}`;
  } catch {
    return `Error ${res.status}`;
  }
}

/** «Sincronizar ahora»: trae de Meta lo mismo que el cron de cada cuarto de hora. */
export function SincronizarMarketing({ disponible }: { disponible: boolean }) {
  const router = useRouter();
  const [estado, setEstado] = useState<'inicial' | 'trabajando'>('inicial');
  const [mensaje, setMensaje] = useState('');

  async function sincronizar() {
    setEstado('trabajando');
    setMensaje('');
    try {
      const res = await fetch('/api/panel/marketing/sincronizar', { method: 'POST' });
      if (!res.ok) {
        setMensaje(await errorDe(res));
        return;
      }
      const datos = (await res.json()) as { contactosNuevos?: number; alCrm?: number };
      setMensaje(`Listo: ${datos.contactosNuevos ?? 0} contactos nuevos, ${datos.alCrm ?? 0} pasados al CRM.`);
      router.refresh();
    } catch {
      setMensaje('No se pudo conectar. Inténtalo de nuevo.');
    } finally {
      setEstado('inicial');
    }
  }

  return (
    <div className="marketing__sincronizar">
      <button type="button" className="button button--primary" onClick={sincronizar} disabled={!disponible || estado === 'trabajando'}>
        {estado === 'trabajando' ? 'Sincronizando…' : 'Sincronizar ahora'}
      </button>
      <p className="marketing__mensaje" role="status">
        {mensaje}
      </p>
    </div>
  );
}

/** La ficha a cuyo CRM entran los contactos de un formulario de Meta. */
export function AsignarFormulario({
  formularioId,
  propiedadId,
  opciones,
}: {
  formularioId: string;
  propiedadId: number | null;
  opciones: { id: number; titulo: string }[];
}) {
  const router = useRouter();
  const [valor, setValor] = useState(propiedadId ? String(propiedadId) : '');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');

  async function guardar(nuevo: string) {
    const anterior = valor;
    setValor(nuevo);
    setGuardando(true);
    setMensaje('');
    try {
      const res = await fetch(`/api/panel/marketing/formularios/${formularioId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propiedadId: nuevo ? Number(nuevo) : null }),
      });
      if (!res.ok) {
        setValor(anterior);
        setMensaje(await errorDe(res));
        return;
      }
      const datos = (await res.json()) as { alCrm?: number };
      if (datos.alCrm) setMensaje(`${datos.alCrm} contactos pasados al CRM.`);
      router.refresh();
    } catch {
      setValor(anterior);
      setMensaje('No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="marketing__asignar">
      <label className="visually-hidden" htmlFor={`ficha-${formularioId}`}>
        Ficha del CRM para este formulario
      </label>
      <select
        id={`ficha-${formularioId}`}
        className="field__control marketing__select"
        value={valor}
        disabled={guardando}
        onChange={(e) => guardar(e.target.value)}
      >
        <option value="">Sin ficha: no entra al CRM</option>
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.titulo}
          </option>
        ))}
      </select>
      {mensaje ? (
        <span className="panel__dato panel__dato--suave" role="status">
          {mensaje}
        </span>
      ) : null}
    </div>
  );
}
