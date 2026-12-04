'use client';

import { useId, useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { PanelDialogo, useAccionPanel } from '@/components/panel/PanelControles';
import type { EventoAgenda } from '../modelo';

const FECHA = new Intl.DateTimeFormat('es-CL', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const MES = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', month: 'short' });

function Eventos({ eventos, editar }: { eventos: EventoAgenda[]; editar: (evento: EventoAgenda) => void }) {
  return (
    <ol className="agenda__lista" role="list">
      {eventos.map((evento) => {
        const fecha = new Date(`${evento.fecha}T12:00:00Z`);
        return (
          <li className="agenda__evento" key={evento.id}>
            <div className="agenda__fecha" aria-hidden="true">
              <span className="agenda__dia">{fecha.getUTCDate()}</span>
              <span className="agenda__mes">{MES.format(fecha)}</span>
            </div>
            <div className="agenda__cuerpo">
              <time className="agenda__fecha-completa" dateTime={`${evento.fecha}T${evento.hora}`}>
                {FECHA.format(fecha)} · {evento.hora} h (Chile)
              </time>
              <h3 className="agenda__titulo-evento">{evento.titulo}</h3>
              {evento.lugar && <p className="agenda__lugar"><Icon name="pin" /> {evento.lugar}</p>}
              {evento.detalle && <p className="agenda__detalle">{evento.detalle}</p>}
            </div>
            <div className="agenda__acciones">
              <a
                className="button button--outline button--sm"
                href={`/api/panel/agenda/${evento.id}/calendario`}
                download
                aria-label={`Agregar al calendario: ${evento.titulo}`}
              >
                Agregar al calendario
              </a>
              <button
                className="panel__accion"
                type="button"
                aria-haspopup="dialog"
                aria-label={`Editar evento: ${evento.titulo}`}
                onClick={() => editar(evento)}
              >
                Editar
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function AgendaPanel({ eventos, hoy }: { eventos: EventoAgenda[]; hoy: string }) {
  const id = useId();
  const [editor, setEditor] = useState<EventoAgenda | 'nuevo' | null>(null);
  const [aviso, setAviso] = useState('');
  const { pedir, alerta, setAlerta, trabajando } = useAccionPanel();

  const proximos = eventos.filter((evento) => evento.fecha >= hoy);
  const pasados = eventos.filter((evento) => evento.fecha < hoy).reverse();
  const evento = editor === 'nuevo' ? null : editor;

  function abrir(seleccion: EventoAgenda | 'nuevo') {
    setAviso('');
    setAlerta(null);
    setEditor(seleccion);
  }

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = Object.fromEntries(new FormData(formulario));
    const url = evento ? `/api/panel/agenda/${evento.id}` : '/api/panel/agenda';
    if (await pedir(url, evento ? 'PATCH' : 'POST', datos)) {
      formulario.closest('dialog')?.close();
      setAviso('Evento guardado.');
    }
  }

  return (
    <div className="agenda">
      <header className="agenda__encabezado">
        <div>
          <h1 className="panel__title">Agenda</h1>
          <p className="panel__intro">Organiza los eventos del equipo. Los eventos que agregues a tu calendario incluyen un aviso 24 horas antes.</p>
        </div>
        <button className="button button--primary button--sm" type="button" aria-haspopup="dialog" onClick={() => abrir('nuevo')}>
          <Icon name="plus" /> Nuevo evento
        </button>
      </header>
      {aviso && <p className="agenda__aviso" role="status">{aviso}</p>}

      <section aria-labelledby={`${id}-proximos`}>
        <h2 className="agenda__subtitulo" id={`${id}-proximos`}>Próximos eventos</h2>
        {proximos.length > 0
          ? <Eventos eventos={proximos} editar={abrir} />
          : <p className="agenda__vacio">No hay eventos próximos.</p>}
      </section>

      {pasados.length > 0 && (
        <details className="agenda__pasados">
          <summary>Eventos pasados ({pasados.length})</summary>
          <Eventos eventos={pasados} editar={abrir} />
        </details>
      )}

      {editor && (
        <PanelDialogo titulo={evento ? 'Editar evento' : 'Nuevo evento'} onClose={() => setEditor(null)}>
          <form className="agenda__formulario" onSubmit={guardar}>
            <label className="field agenda__campo-completo">
              <span className="field__label">Título</span>
              <input className="field__control" required minLength={2} maxLength={160} name="titulo" defaultValue={evento?.titulo} />
            </label>
            <label className="field">
              <span className="field__label">Fecha</span>
              <input className="field__control" required type="date" name="fecha" defaultValue={evento?.fecha ?? hoy} />
            </label>
            <label className="field">
              <span className="field__label">Hora (Chile)</span>
              <input className="field__control" required type="time" name="hora" defaultValue={evento?.hora} />
            </label>
            <label className="field agenda__campo-completo">
              <span className="field__label">Lugar</span>
              <input className="field__control" maxLength={240} name="lugar" defaultValue={evento?.lugar} />
            </label>
            <label className="field agenda__campo-completo">
              <span className="field__label">Detalles</span>
              <textarea className="field__control field__control--textarea" maxLength={2000} name="detalle" defaultValue={evento?.detalle} />
            </label>
            {alerta && <p className="acceso__alerta agenda__campo-completo" role="alert">{alerta}</p>}
            <div className="agenda__campo-completo agenda__formulario-pie">
              <button className="button button--primary button--sm" type="submit" disabled={trabajando}>
                {trabajando ? 'Guardando…' : 'Guardar evento'}
              </button>
            </div>
          </form>
        </PanelDialogo>
      )}
    </div>
  );
}
