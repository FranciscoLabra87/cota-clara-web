'use client';

import { useState, type FormEvent } from 'react';
import { CrmCampos, datosFicha } from './CrmControles';
import { PanelDialogo, useAccionPanel } from '@/components/panel/PanelControles';
import { Icon } from '@/components/Icon';

export function CrmAlta({ propiedades = [], propiedadId }: {
  propiedades?: { id: number; titulo: string }[];
  propiedadId?: number;
}) {
  const [abierto, setAbierto] = useState(false);
  const [creado, setCreado] = useState(false);
  const { pedir, alerta, setAlerta, trabajando } = useAccionPanel();

  async function agregar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const campos = datosFicha(form);
    const ok = await pedir('/api/panel/crm/interesados', 'POST', { ...campos, propiedadId: propiedadId ?? Number(campos.propiedadId) });
    if (ok) {
      setCreado(true);
      form.closest('dialog')?.close();
    }
  }

  return (
    <div className="crm__alta">
      <button
        type="button"
        className="button button--primary button--sm"
        aria-haspopup="dialog"
        onClick={() => {
          setCreado(false);
          setAlerta(null);
          setAbierto(true);
        }}
        disabled={trabajando || (!propiedadId && propiedades.length === 0)}
      >
        <Icon name="plus" />
        Nuevo lead
      </button>
      {creado ? <span className="crm__confirmacion" role="status">Lead guardado.</span> : null}

      {abierto ? (
        <PanelDialogo titulo="Nuevo lead" onClose={() => setAbierto(false)}>
          <form className="crm__form" onSubmit={agregar}>
            <CrmCampos propiedades={propiedadId ? undefined : propiedades} disabled={trabajando} />
            {alerta ? <p className="acceso__alerta" role="alert">{alerta}</p> : null}
            <button type="submit" className="button button--primary button--sm" disabled={trabajando}>
              {trabajando ? 'Guardando…' : 'Guardar lead'}
            </button>
          </form>
        </PanelDialogo>
      ) : null}
    </div>
  );
}
