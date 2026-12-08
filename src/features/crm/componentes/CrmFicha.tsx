'use client';

import Link from 'next/link';
import { useId, useState, type FormEvent } from 'react';
import { PanelDialogo, useAccionPanel } from '@/components/panel/PanelControles';
import type { HistorialFicha, InteresadoFila } from '../filas';
import { ETAPAS, nombreActividad, nombreCanal, nombreEtapa, nombrePlazo, nombreRenta, TIPOS_ACTIVIDAD, VALORACIONES } from '../modelo';
import { contactoCrm, CrmCampos, CrmSemaforo, datosFicha } from './CrmControles';

type Props = HistorialFicha & {
  interesado: InteresadoFila | null;
  usuarioId: number;
  esAdmin: boolean;
  onClose: () => void;
  propiedadTitulo?: string;
  cargandoHistorial?: boolean;
  errorHistorial?: string | null;
  onCambio?: () => void;
};

export function CrmFicha(props: Props) {
  if (!props.interesado) return null;
  return <CrmDetalle key={props.interesado.id} {...props} interesado={props.interesado} />;
}

function CrmDetalle({
  interesado, actividades, tareas, usuarioId, esAdmin, onClose, propiedadTitulo, cargandoHistorial, errorHistorial, onCambio,
}: Omit<Props, 'interesado'> & { interesado: InteresadoFila }) {
  const id = useId();
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [confirmacion, setConfirmacion] = useState<string | null>(null);
  const { pedir, alerta, setAlerta, trabajando } = useAccionPanel();
  const endpoint = `/api/panel/crm/interesados/${interesado.id}`;
  const historial = actividades.filter((a) => a.interesadoId === interesado.id);
  const tareasAbiertas = tareas.filter((t) => t.interesadoId === interesado.id);
  const puedeBorrar = esAdmin || interesado.creadoPor === usuarioId;
  const enlaces = contactoCrm(interesado.telefono);
  const valoracion = VALORACIONES.find((v) => v.value === interesado.valoracion);

  async function guardar(url: string, method: string, datos: Record<string, unknown>, mensaje: string) {
    setConfirmacion(null);
    if (!(await pedir(url, method, datos))) return false;
    setConfirmacion(mensaje);
    onCambio?.();
    return true;
  }

  async function guardarDatos(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (await guardar(endpoint, 'PATCH', datosFicha(e.currentTarget), 'Datos guardados.')) setEditando(false);
  }

  async function registrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = Object.fromEntries(new FormData(form));
    if (await guardar(`${endpoint}/actividades`, 'POST', datos, 'Actividad registrada.')) form.reset();
  }

  async function crearTarea(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = Object.fromEntries(new FormData(form));
    if (await guardar('/api/panel/tareas', 'POST', { ...datos, interesadoId: interesado.id, responsableId: usuarioId }, 'Tarea creada.')) form.reset();
  }

  async function borrar() {
    setConfirmacion(null);
    if (await pedir(endpoint, 'DELETE')) onClose();
  }

  return (
    <PanelDialogo titulo={interesado.nombre} onClose={onClose}>
      {propiedadTitulo ? <p className="crm__propiedad">{propiedadTitulo}</p> : null}
      {alerta ? <p className="acceso__alerta" role="alert">{alerta}</p> : null}
      {confirmacion ? <p className="crm__confirmacion" role="status">{confirmacion}</p> : null}

      {editando ? (
        <form className="crm__form" onSubmit={guardarDatos}>
          <CrmCampos interesado={interesado} disabled={trabajando} />
          <div className="crm__botones">
            <button type="submit" className="button button--primary button--sm" disabled={trabajando}>Guardar datos</button>
            <button type="button" className="button button--outline button--sm" onClick={() => setEditando(false)} disabled={trabajando}>Cancelar</button>
          </div>
        </form>
      ) : (
        <div className="crm__contacto">
          <dl className="crm__perfil">
            <div>
              <dt>Teléfono</dt>
              <dd>{enlaces.llamada ? <a href={enlaces.llamada}>{interesado.telefono}</a> : interesado.telefono || 'Sin teléfono'}</dd>
            </div>
            <div>
              <dt>Correo</dt>
              <dd>{interesado.email ? <a href={`mailto:${interesado.email}`}>{interesado.email}</a> : 'Sin correo'}</dd>
            </div>
            <div>
              <dt>Canal de origen</dt>
              <dd>{nombreCanal(interesado.canal)}</dd>
            </div>
            <div>
              <dt>Campañas por correo</dt>
              <dd>{interesado.aceptaMarketing ? 'Autorizadas' : 'Sin autorización'}</dd>
            </div>
            <div>
              <dt>Perfil profesional</dt>
              <dd>{interesado.perfilProfesional || 'Sin registrar'}</dd>
            </div>
            <div>
              <dt>Sector que busca</dt>
              <dd>{interesado.sector || 'Sin registrar'}</dd>
            </div>
            <div>
              <dt>Cumplimiento de renta</dt>
              <dd>{nombreRenta(interesado.renta)}</dd>
            </div>
            <div>
              <dt>Plazo de búsqueda</dt>
              <dd>{nombrePlazo(interesado.plazo)}</dd>
            </div>
            <div>
              <dt>Conversación</dt>
              <dd>{valoracion?.emoji ? <span aria-hidden="true">{valoracion.emoji} </span> : null}{valoracion?.label}</dd>
            </div>
            <div>
              <dt>Semáforo de colaboración</dt>
              <dd><CrmSemaforo valor={interesado.semaforo} /></dd>
            </div>
            <div className="crm__campo--ancho">
              <dt>Problema o freno</dt>
              <dd className="crm__diagnostico">{interesado.problema || 'Sin registrar'}</dd>
            </div>
            <div className="crm__campo--ancho">
              <dt>Diagnóstico de búsqueda</dt>
              <dd className="crm__diagnostico">{interesado.diagnostico || 'Sin registrar'}</dd>
            </div>
          </dl>
          <div className="field crm__etapa">
            <label className="field__label" htmlFor={`${id}-etapa`}>Etapa</label>
            <select
              className="field__control field__control--select"
              id={`${id}-etapa`}
              value={interesado.etapa}
              onChange={(e) => guardar(endpoint, 'PATCH', { etapa: e.target.value }, 'Etapa actualizada.')}
              disabled={trabajando}
            >
              {ETAPAS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
            </select>
          </div>
          <div className="crm__botones">
            {enlaces.whatsapp ? (
              <a href={enlaces.whatsapp} className="button button--outline button--sm" target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>
            ) : null}
            <button
              type="button"
              className="panel__accion"
              onClick={() => {
                setAlerta(null);
                setConfirmacion(null);
                setConfirmando(false);
                setEditando(true);
              }}
              disabled={trabajando}
            >
              Editar datos
            </button>
            {puedeBorrar ? (
              confirmando ? (
                <>
                  <button type="button" className="panel__accion panel__accion--peligro" onClick={borrar} disabled={trabajando}>Borrar con su historial</button>
                  <button type="button" className="panel__accion" onClick={() => setConfirmando(false)} disabled={trabajando}>Cancelar</button>
                </>
              ) : (
                <button type="button" className="panel__accion" onClick={() => setConfirmando(true)} disabled={trabajando}>Borrar</button>
              )
            ) : null}
          </div>
        </div>
      )}

      <form className="crm__form" onSubmit={registrar}>
        <h3 className="crm__form-titulo">Registrar contacto o nota</h3>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-tipo`}>Qué pasó</label>
          <select className="field__control field__control--select" id={`${id}-tipo`} name="tipo" defaultValue="llamada" disabled={trabajando}>
            {TIPOS_ACTIVIDAD.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-detalle`}>Observaciones</label>
          <textarea className="field__control" id={`${id}-detalle`} name="detalle" rows={3} maxLength={2000} disabled={trabajando} />
        </div>
        <button type="submit" className="button button--primary button--sm" disabled={trabajando}>Registrar</button>
      </form>

      <form className="crm__form" onSubmit={crearTarea}>
        <h3 className="crm__form-titulo">Tareas de seguimiento</h3>
        {tareasAbiertas.length ? (
          <ul className="crm__tareas">
            {tareasAbiertas.map((t) => (
              <li key={t.id}>
                {t.titulo}
                <span className="crm__tareas-meta">
                  {' · '}{t.responsableNombre ?? 'Sin asignar'}{t.venceTexto ? ` · vence el ${t.venceTexto}` : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="field">
          <label className="field__label" htmlFor={`${id}-tarea`}>Qué hay que hacer</label>
          <input className="field__control" id={`${id}-tarea`} name="titulo" disabled={trabajando} required minLength={2} maxLength={160} placeholder="Llamar el jueves para confirmar" />
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-tarea-vence`}>Fecha límite <span className="field__optional">(opcional)</span></label>
          <input className="field__control" id={`${id}-tarea-vence`} name="venceEn" type="date" disabled={trabajando} />
        </div>
        <div className="crm__botones">
          <button type="submit" className="button button--outline button--sm" disabled={trabajando}>Crear tarea</button>
          <Link className="panel__accion" href="/panel/tareas">Ver todas las tareas</Link>
        </div>
      </form>

      <h3 className="crm__form-titulo">Historial</h3>
      {cargandoHistorial ? <p className="panel__intro" role="status">Cargando historial…</p> : null}
      {errorHistorial ? <p className="acceso__alerta" role="alert">{errorHistorial}</p> : null}
      {historial.length ? (
        <ol className="crm__historial">
          {historial.map((a) => (
            <li key={a.id} className={`crm__evento${a.tipo === 'etapa' ? ' crm__evento--sistema' : ''}`}>
              <p className="crm__evento-cabecera">
                <strong>{nombreActividad(a.tipo)}</strong> · {a.usuarioNombre ?? 'Sitio web'} · {a.cuando}
              </p>
              <p className="crm__evento-detalle">
                {a.tipo === 'etapa' ? `Pasó a «${nombreEtapa(a.detalle)}»` : a.detalle || nombreActividad(a.tipo)}
              </p>
            </li>
          ))}
        </ol>
      ) : !cargandoHistorial && !errorHistorial ? <p className="panel__intro">Todavía no hay actividades registradas.</p> : null}
    </PanelDialogo>
  );
}
