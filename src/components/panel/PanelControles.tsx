'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
export function useAccionPanel() {
  const router = useRouter();
  const enCurso = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [actualizando, iniciarActualizacion] = useTransition();
  const [alerta, setAlerta] = useState<string | null>(null);

  async function pedir(url: string, method: string, datos?: Record<string, unknown>) {
    if (enCurso.current) return false;
    enCurso.current = true;
    setAlerta(null);
    setEnviando(true);
    try {
      const res = await fetch(url, {
        method,
        ...(datos && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) }),
      });
      if (!res.ok) {
        const cuerpo = (await res.json().catch(() => ({}))) as { error?: string };
        setAlerta(cuerpo.error ?? 'No pudimos completar la acción.');
        return false;
      }
      iniciarActualizacion(() => router.refresh());
      return true;
    } catch {
      setAlerta('No pudimos conectar. Intenta de nuevo.');
      return false;
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  return { pedir, alerta, setAlerta, trabajando: enviando || actualizando };
}

export function PanelDialogo({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const elemento = dialogo.current;
    if (elemento && !elemento.open) elemento.showModal();
  }, []);

  return (
    <dialog ref={dialogo} className="panel-dialogo" onClose={onClose} aria-labelledby={`${id}-titulo`}>
      <div className="panel-dialogo__cuerpo">
        <div className="panel-dialogo__cabecera">
          <h2 className="panel__subtitulo" id={`${id}-titulo`}>{titulo}</h2>
          <button type="button" className="panel__accion panel-dialogo__cerrar" onClick={() => dialogo.current?.close()}>
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
