'use client';

import { useId, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { PanelDialogo, useAccionPanel } from '@/components/panel/PanelControles';
import { nombreEstadoVisita, type EventoAgenda } from '../modelo';

// La agenda del equipo como calendario del mes más la lista del día elegido.
// Lleva las dos clases de fila de agenda_eventos: los eventos que el equipo
// escribe y las visitas que la gente reserva desde la ficha, que son las que
// traen visitante y estado.

const FECHA = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const MES_LARGO = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', month: 'long', year: 'numeric' });

const DIAS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];

const comoFecha = (fecha: string) => new Date(`${fecha}T12:00:00Z`);
const mesDe = (fecha: string) => fecha.slice(0, 7);
const dosDigitos = (n: number) => String(n).padStart(2, '0');

/** Mueve un mes 'YYYY-MM' hacia adelante o atrás, sin husos. */
function moverMes(mes: string, pasos: number) {
  const [anio, numero] = mes.split('-').map(Number);
  const total = anio * 12 + (numero - 1) + pasos;
  return `${Math.floor(total / 12)}-${dosDigitos((total % 12) + 1)}`;
}

/** Las celdas del mes, con los huecos del principio para que caiga en su día. */
function celdasDelMes(mes: string): (string | null)[] {
  const [anio, numero] = mes.split('-').map(Number);
  const primero = new Date(Date.UTC(anio, numero - 1, 1));
  // La semana empieza el lunes, no el domingo.
  const hueco = (primero.getUTCDay() + 6) % 7;
  const cuantos = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
  const celdas: (string | null)[] = Array.from({ length: hueco }, () => null);
  for (let d = 1; d <= cuantos; d += 1) celdas.push(`${mes}-${dosDigitos(d)}`);
  return celdas;
}

const esVisitaViva = (e: EventoAgenda) => e.tipo === 'visita' && e.estado !== 'cancelada';

function Visita({ evento, accion, trabajando }: { evento: EventoAgenda; accion: (url: string, datos: Record<string, unknown>) => void; trabajando: boolean }) {
  const url = `/api/panel/agenda/${evento.id}/visita`;
  return (
    <div className="agenda__visitante">
      <p className="agenda__visitante-datos">
        <strong>{evento.visitante}</strong>
        {evento.rut ? ` · ${evento.rut}` : ''}
      </p>
      <p className="agenda__visitante-contacto">
        {evento.telefono ? <a href={`tel:${evento.telefono.replace(/[^+\d]/g, '')}`}>{evento.telefono}</a> : null}
        {evento.telefono && evento.email ? ' · ' : ''}
        {evento.email ? <a href={`mailto:${evento.email}`}>{evento.email}</a> : null}
      </p>
      <div className="agenda__acciones">
        {evento.estado === 'pendiente' ? (
          <button className="button button--primary button--sm" type="button" disabled={trabajando} onClick={() => accion(url, { estado: 'confirmada' })}>
            Confirmar
          </button>
        ) : null}
        {evento.estado === 'confirmada' ? (
          <button className="button button--outline button--sm" type="button" disabled={trabajando} onClick={() => accion(url, { estado: 'realizada' })}>
            Marcar realizada
          </button>
        ) : null}
        {evento.estado !== 'cancelada' && evento.estado !== 'realizada' ? (
          <button className="panel__accion" type="button" disabled={trabajando} onClick={() => accion(url, { estado: 'cancelada' })}>
            Cancelar
          </button>
        ) : null}
        {evento.propiedadId ? (
          <Link className="panel__accion" href={`/panel/propiedades/${evento.propiedadId}/seguimiento`}>
            Seguimiento
          </Link>
        ) : null}
      </div>
      {evento.estado !== 'cancelada' && evento.estado !== 'realizada' ? (
        <details className="agenda__reagendar">
          <summary>Cambiar el día o la hora</summary>
          <form
            className="agenda__reagendar-form"
            onSubmit={(e) => {
              e.preventDefault();
              const datos = Object.fromEntries(new FormData(e.currentTarget));
              accion(url, { fecha: String(datos.fecha), hora: String(datos.hora) });
            }}
          >
            <label className="field">
              <span className="field__label">Fecha</span>
              <input className="field__control" required type="date" name="fecha" defaultValue={evento.fecha} />
            </label>
            <label className="field">
              <span className="field__label">Hora (Chile)</span>
              <input className="field__control" required type="time" name="hora" defaultValue={evento.hora} />
            </label>
            <button className="button button--outline button--sm" type="submit" disabled={trabajando}>
              Reagendar
            </button>
          </form>
        </details>
      ) : null}
    </div>
  );
}

function Eventos({
  eventos,
  editar,
  accion,
  trabajando,
}: {
  eventos: EventoAgenda[];
  editar: (evento: EventoAgenda) => void;
  accion: (url: string, datos: Record<string, unknown>) => void;
  trabajando: boolean;
}) {
  if (!eventos.length) return <p className="agenda__vacio">No hay nada agendado ese día.</p>;
  return (
    <ol className="agenda__lista" role="list">
      {eventos.map((evento) => (
        <li className={`agenda__evento${evento.tipo === 'visita' ? ' agenda__evento--visita' : ''}`} key={evento.id}>
          <div className="agenda__hora" aria-hidden="true">
            {evento.hora}
          </div>
          <div className="agenda__cuerpo">
            <h3 className="agenda__titulo-evento">
              {evento.titulo}
              {evento.tipo === 'visita' ? (
                <span className={`agenda__estado agenda__estado--${evento.estado}`}>{nombreEstadoVisita(evento.estado)}</span>
              ) : null}
            </h3>
            <time className="agenda__fecha-completa" dateTime={`${evento.fecha}T${evento.hora}`}>
              {evento.hora} h · {evento.duracion} min (hora de Chile)
            </time>
            {evento.lugar ? (
              <p className="agenda__lugar">
                <Icon name="pin" /> {evento.lugar}
              </p>
            ) : null}
            {evento.tipo === 'visita' ? (
              <Visita evento={evento} accion={accion} trabajando={trabajando} />
            ) : (
              <>
                {evento.detalle ? <p className="agenda__detalle">{evento.detalle}</p> : null}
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
              </>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function AgendaPanel({ eventos, hoy }: { eventos: EventoAgenda[]; hoy: string }) {
  const id = useId();
  const [editor, setEditor] = useState<EventoAgenda | 'nuevo' | null>(null);
  const [aviso, setAviso] = useState('');
  const [mes, setMes] = useState(mesDe(hoy));
  const [dia, setDia] = useState(hoy);
  const { pedir, alerta, setAlerta, trabajando } = useAccionPanel();

  const porDia = useMemo(() => {
    const mapa: Record<string, EventoAgenda[]> = {};
    for (const evento of eventos) (mapa[evento.fecha] ??= []).push(evento);
    return mapa;
  }, [eventos]);

  const celdas = useMemo(() => celdasDelMes(mes), [mes]);
  const evento = editor === 'nuevo' ? null : editor;
  const porConfirmar = eventos.filter((e) => e.tipo === 'visita' && e.estado === 'pendiente' && e.fecha >= hoy);

  function abrir(seleccion: EventoAgenda | 'nuevo') {
    setAviso('');
    setAlerta(null);
    setEditor(seleccion);
  }

  async function accion(url: string, datos: Record<string, unknown>) {
    setAviso('');
    if (await pedir(url, 'POST', datos)) setAviso('Visita actualizada.');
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
          <p className="panel__intro">
            Los eventos del equipo y las visitas que reservan desde el sitio. Una visita reservada queda pendiente hasta que alguien la
            confirme.
          </p>
        </div>
        <button className="button button--primary button--sm" type="button" aria-haspopup="dialog" onClick={() => abrir('nuevo')}>
          <Icon name="plus" /> Nuevo evento
        </button>
      </header>

      {porConfirmar.length > 0 && (
        <p className="agenda__pendientes" role="status">
          {porConfirmar.length === 1 ? 'Hay 1 visita por confirmar' : `Hay ${porConfirmar.length} visitas por confirmar`}:{' '}
          {porConfirmar.slice(0, 3).map((v, i) => (
            <button className="agenda__salto" type="button" key={v.id} onClick={() => { setMes(mesDe(v.fecha)); setDia(v.fecha); }}>
              {i > 0 ? ', ' : ''}
              {v.fecha} {v.hora}
            </button>
          ))}
        </p>
      )}

      {aviso && <p className="agenda__aviso" role="status">{aviso}</p>}
      {alerta && <p className="acceso__alerta" role="alert">{alerta}</p>}

      <section className="agenda__calendario" aria-labelledby={`${id}-mes`}>
        <div className="agenda__barra">
          <button className="panel__accion" type="button" onClick={() => setMes(moverMes(mes, -1))} aria-label="Mes anterior">
            ←
          </button>
          <h2 className="agenda__subtitulo" id={`${id}-mes`}>
            {MES_LARGO.format(comoFecha(`${mes}-01`))}
          </h2>
          <button className="panel__accion" type="button" onClick={() => setMes(moverMes(mes, 1))} aria-label="Mes siguiente">
            →
          </button>
          <button className="panel__accion" type="button" onClick={() => { setMes(mesDe(hoy)); setDia(hoy); }}>
            Hoy
          </button>
        </div>

        <div className="agenda__semana" aria-hidden="true">
          {DIAS.map((d) => (
            <span className="agenda__semana-dia" key={d}>
              {d}
            </span>
          ))}
        </div>

        <div className="agenda__cuadricula" role="list">
          {celdas.map((fecha, i) =>
            fecha === null ? (
              <span className="agenda__celda agenda__celda--vacia" key={`hueco-${i}`} aria-hidden="true" />
            ) : (
              <button
                className={`agenda__celda${fecha === dia ? ' agenda__celda--activa' : ''}${fecha === hoy ? ' agenda__celda--hoy' : ''}`}
                key={fecha}
                type="button"
                role="listitem"
                aria-pressed={fecha === dia}
                onClick={() => setDia(fecha)}
              >
                <span className="agenda__celda-numero">{Number(fecha.slice(-2))}</span>
                <span className="agenda__marcas">
                  {(porDia[fecha] ?? []).slice(0, 4).map((e) => (
                    <span
                      className={`agenda__marca${esVisitaViva(e) ? ' agenda__marca--visita' : ''}${e.estado === 'cancelada' ? ' agenda__marca--cancelada' : ''}`}
                      key={e.id}
                      aria-hidden="true"
                    />
                  ))}
                </span>
              </button>
            ),
          )}
        </div>
      </section>

      <section aria-labelledby={`${id}-dia`}>
        <h2 className="agenda__subtitulo" id={`${id}-dia`}>
          {FECHA.format(comoFecha(dia))}
        </h2>
        <Eventos eventos={porDia[dia] ?? []} editar={abrir} accion={accion} trabajando={trabajando} />
      </section>

      {editor && (
        <PanelDialogo titulo={evento ? 'Editar evento' : 'Nuevo evento'} onClose={() => setEditor(null)}>
          <form className="agenda__formulario" onSubmit={guardar}>
            <label className="field agenda__campo-completo">
              <span className="field__label">Título</span>
              <input className="field__control" required minLength={2} maxLength={160} name="titulo" defaultValue={evento?.titulo} />
            </label>
            <label className="field">
              <span className="field__label">Fecha</span>
              <input className="field__control" required type="date" name="fecha" defaultValue={evento?.fecha ?? dia} />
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
