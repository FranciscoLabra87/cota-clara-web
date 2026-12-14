'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { Lead } from '@/lib/agenda-leads';
import {
  CANALES_LEAD,
  ESTADOS_LEAD,
  leadAbierto,
  nombreCanalLead,
  nombreEstadoLead,
  numeroWhatsApp,
  type EstadoLead,
} from '@/lib/agenda-leads-estados';

export type LeadFila = Lead & { atrasado: boolean; paraHoy: boolean; proximoTexto: string | null };
type Opcion = { id: number; nombre: string };

type Props = {
  leads: LeadFila[];
  usuarios: Opcion[];
  propiedades: Opcion[];
  usuarioId: number;
};

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** Los campos de un lead, iguales al agregarlo y al editarlo. */
function CamposLead({ prefijo, lead, usuarios, propiedades, usuarioId }: { prefijo: string; lead?: LeadFila } & Omit<Props, 'leads'>) {
  return (
    <>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-nombre`}>
          Nombre
        </label>
        <input className="field__control" id={`${prefijo}-nombre`} name="nombre" defaultValue={lead?.nombre} required minLength={2} maxLength={120} />
      </div>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-telefono`}>
          Teléfono <span className="field__optional">(opcional)</span>
        </label>
        <input className="field__control" id={`${prefijo}-telefono`} name="telefono" type="tel" defaultValue={lead?.telefono} maxLength={40} />
      </div>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-email`}>
          Correo <span className="field__optional">(opcional)</span>
        </label>
        <input className="field__control" id={`${prefijo}-email`} name="email" type="email" defaultValue={lead?.email} maxLength={160} />
      </div>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-canal`}>
          Llegó por
        </label>
        <select className="field__control field__control--select" id={`${prefijo}-canal`} name="canal" defaultValue={lead?.canal ?? 'marketplace'}>
          {CANALES_LEAD.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-propiedad`}>
          Propiedad <span className="field__optional">(opcional)</span>
        </label>
        <select className="field__control field__control--select" id={`${prefijo}-propiedad`} name="propiedadId" defaultValue={lead?.propiedadId ?? ''}>
          <option value="">Ninguna</option>
          {propiedades.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-aviso`}>
          Aviso por el que escribió <span className="field__optional">(opcional)</span>
        </label>
        <input className="field__control" id={`${prefijo}-aviso`} name="aviso" defaultValue={lead?.aviso} maxLength={160} />
      </div>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-estado`}>
          Estado
        </label>
        <select className="field__control field__control--select" id={`${prefijo}-estado`} name="estado" defaultValue={lead?.estado ?? 'pendiente'}>
          {ESTADOS_LEAD.map((e) => (
            <option key={e.value} value={e.value}>
              {e.label}
            </option>
          ))}
        </select>
      </div>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-proximo`}>
          Próximo contacto <span className="field__optional">(opcional)</span>
        </label>
        <input className="field__control" id={`${prefijo}-proximo`} name="proximo" type="date" defaultValue={lead?.proximo ?? ''} />
      </div>
      <div className="field agenda__campo">
        <label className="field__label" htmlFor={`${prefijo}-responsable`}>
          Responsable
        </label>
        <select
          className="field__control field__control--select"
          id={`${prefijo}-responsable`}
          name="responsableId"
          defaultValue={lead ? (lead.responsableId ?? '') : usuarioId}
        >
          <option value="">Sin asignar</option>
          {usuarios.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nombre}
            </option>
          ))}
        </select>
      </div>
      <div className="field agenda__campo agenda__campo--ancho">
        <label className="field__label" htmlFor={`${prefijo}-nota`}>
          Qué hacer <span className="field__optional">(opcional)</span>
        </label>
        <textarea className="field__control" id={`${prefijo}-nota`} name="nota" rows={3} maxLength={2000} defaultValue={lead?.nota} />
      </div>
      <div className="field agenda__campo agenda__campo--ancho">
        <label className="field__label" htmlFor={`${prefijo}-respuestas`}>
          Lo que contestó <span className="field__optional">(opcional)</span>
        </label>
        <textarea className="field__control" id={`${prefijo}-respuestas`} name="respuestas" rows={6} maxLength={3000} defaultValue={lead?.respuestas} />
      </div>
    </>
  );
}

export function AgendaLeads({ leads, usuarios, propiedades, usuarioId }: Props) {
  const router = useRouter();
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [verTodos, setVerTodos] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [alerta, setAlerta] = useState<string | null>(null);
  // El diálogo sirve para agregar ('nuevo') y para editar (el id del lead).
  const [editando, setEditando] = useState<number | 'nuevo' | null>(null);
  const [confirmando, setConfirmando] = useState<number | null>(null);

  const visibles = verTodos ? leads : leads.filter((l) => l.estado !== 'descartado');
  const actual = typeof editando === 'number' ? (leads.find((l) => l.id === editando) ?? null) : null;
  const abierto = editando === 'nuevo' || actual !== null;
  const porContactar = leads.filter((l) => leadAbierto(l.estado)).length;
  const urgentes = leads.filter((l) => l.paraHoy || l.atrasado).length;

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  async function pedir(url: string, init: RequestInit) {
    setAlerta(null);
    setTrabajando(true);
    try {
      const res = await fetch(url, init);
      if (!res.ok) {
        const cuerpo = (await res.json().catch(() => ({}))) as { error?: string };
        setAlerta(cuerpo.error ?? 'No pudimos completar la acción.');
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setAlerta('No pudimos conectar. Intenta de nuevo.');
      return false;
    } finally {
      setTrabajando(false);
    }
  }

  async function guardar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
    const ok = actual
      ? await pedir(`/api/panel/leads/${actual.id}`, { method: 'PATCH', headers: JSON_HEADERS, body })
      : await pedir('/api/panel/leads', { method: 'POST', headers: JSON_HEADERS, body });
    if (ok) setEditando(null);
  }

  const cambiarEstado = (leadId: number, estado: EstadoLead) =>
    pedir(`/api/panel/leads/${leadId}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify({ estado }) });

  async function borrar(leadId: number) {
    const ok = await pedir(`/api/panel/leads/${leadId}`, { method: 'DELETE' });
    if (ok) setConfirmando(null);
  }

  return (
    <div className="agenda">
      <div className="panel__cabecera">
        <h1 className="panel__title">Agenda de leads</h1>
        <div className="agenda__barra">
          <div className="tareas__filtro" role="group" aria-label="Qué leads ver">
            <button type="button" className={`tareas__filtro-boton${verTodos ? '' : ' tareas__filtro-boton--activo'}`} aria-pressed={!verTodos} onClick={() => setVerTodos(false)}>
              Por seguir
            </button>
            <button type="button" className={`tareas__filtro-boton${verTodos ? ' tareas__filtro-boton--activo' : ''}`} aria-pressed={verTodos} onClick={() => setVerTodos(true)}>
              Todos
            </button>
          </div>
          <button type="button" className="button button--primary button--sm" onClick={() => { setAlerta(null); setEditando('nuevo'); }}>
            Agregar lead
          </button>
        </div>
      </div>

      <p className="panel__intro">
        Los interesados que llegan por fuera del sitio, como los chats del Marketplace: la propiedad por la que preguntaron, lo
        que contestaron, qué hacer y cuándo volver a contactarlos.
      </p>
      <p className="agenda__resumen">
        <strong>{porContactar}</strong> por contactar · <strong>{urgentes}</strong> para hoy o atrasados
      </p>

      {alerta && !abierto ? (
        <p className="acceso__alerta" role="alert">
          {alerta}
        </p>
      ) : null}

      {visibles.length ? (
        <ul className="agenda__lista">
          {visibles.map((l) => {
            const whatsapp = l.telefono ? numeroWhatsApp(l.telefono) : null;
            const clase = `agenda__lead${l.paraHoy || l.atrasado ? ' agenda__lead--urgente' : ''}${l.estado === 'descartado' ? ' agenda__lead--descartado' : ''}`;
            return (
              <li key={l.id} className={clase}>
                <div className="agenda__cabeza">
                  <h2 className="agenda__nombre">{l.nombre}</h2>
                  <span className={`agenda__estado agenda__estado--${l.estado}`}>{nombreEstadoLead(l.estado)}</span>
                </div>

                <p className="agenda__meta">
                  {nombreCanalLead(l.canal)}
                  {l.aviso ? ` · ${l.aviso}` : ''}
                </p>

                {l.propiedadId ? (
                  <p className="agenda__propiedad">
                    <Link href={`/panel/propiedades/${l.propiedadId}/seguimiento`}>{l.propiedadTitulo}</Link>
                    {l.propiedadSlug ? (
                      <>
                        {' · '}
                        <a href={`/propiedades/${l.propiedadSlug}`} target="_blank" rel="noopener noreferrer">
                          Ver ficha
                        </a>
                      </>
                    ) : null}
                  </p>
                ) : null}

                <p className="agenda__contacto">
                  {l.telefono ? (
                    <>
                      <a href={`tel:${l.telefono.replace(/[^\d+]/g, '')}`}>{l.telefono}</a>
                      {whatsapp ? (
                        <a className="agenda__whatsapp" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
                          WhatsApp
                        </a>
                      ) : null}
                    </>
                  ) : null}
                  {l.email ? <a href={`mailto:${l.email}`}>{l.email}</a> : null}
                  {!l.telefono && !l.email ? (
                    <span className="agenda__sin-contacto">Sin teléfono ni correo: solo por el chat de {nombreCanalLead(l.canal)}</span>
                  ) : null}
                </p>

                <p className="agenda__proximo">
                  {l.proximoTexto ? (
                    <span className={l.paraHoy || l.atrasado ? 'agenda__fecha agenda__fecha--urgente' : 'agenda__fecha'}>
                      {l.atrasado ? `Atrasado: era el ${l.proximoTexto}` : l.paraHoy ? `Hoy, ${l.proximoTexto}` : `Próximo contacto: ${l.proximoTexto}`}
                    </span>
                  ) : (
                    <span className="agenda__fecha">Sin fecha de contacto</span>
                  )}
                  <span>{l.responsableNombre ?? 'Sin responsable'}</span>
                </p>

                {l.nota ? (
                  <p className="agenda__nota">
                    <strong>Qué hacer: </strong>
                    {l.nota}
                  </p>
                ) : null}

                {l.respuestas ? (
                  <details className="agenda__respuestas">
                    <summary>Lo que contestó</summary>
                    <p className="agenda__respuestas-texto">{l.respuestas}</p>
                  </details>
                ) : null}

                <div className="agenda__acciones">
                  <label className="visually-hidden" htmlFor={`${id}-estado-${l.id}`}>
                    Estado de {l.nombre}
                  </label>
                  <select
                    className="field__control field__control--select agenda__select"
                    id={`${id}-estado-${l.id}`}
                    value={l.estado}
                    onChange={(e) => cambiarEstado(l.id, e.target.value as EstadoLead)}
                    disabled={trabajando}
                  >
                    {ESTADOS_LEAD.map((e) => (
                      <option key={e.value} value={e.value}>
                        {e.label}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="panel__accion" onClick={() => { setAlerta(null); setEditando(l.id); }}>
                    Editar
                  </button>
                  {confirmando === l.id ? (
                    <>
                      <button type="button" className="panel__accion panel__accion--peligro" onClick={() => borrar(l.id)} disabled={trabajando}>
                        Sí, borrar
                      </button>
                      <button type="button" className="panel__accion" onClick={() => setConfirmando(null)}>
                        No
                      </button>
                    </>
                  ) : (
                    <button type="button" className="panel__accion" onClick={() => setConfirmando(l.id)}>
                      Borrar
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="panel__intro">{leads.length ? 'No quedan leads por seguir.' : 'Todavía no hay leads en la agenda.'}</p>
      )}

      <dialog ref={dialogo} className="tareas__dialogo" onClose={() => setEditando(null)} aria-label={actual ? 'Editar lead' : 'Agregar lead'}>
        {abierto ? (
          <form className="tareas__nueva tareas__nueva--dialogo" onSubmit={guardar} key={actual?.id ?? 'nuevo'}>
            <h2 className="panel__subtitulo agenda__campo--ancho">{actual ? 'Editar lead' : 'Agregar lead'}</h2>
            {alerta ? (
              <p className="acceso__alerta agenda__campo--ancho" role="alert">
                {alerta}
              </p>
            ) : null}
            <CamposLead prefijo={`${id}-${actual?.id ?? 'n'}`} lead={actual ?? undefined} usuarios={usuarios} propiedades={propiedades} usuarioId={usuarioId} />
            <div className="tareas__botones agenda__campo--ancho">
              <button type="submit" className="button button--primary button--sm" disabled={trabajando}>
                Guardar
              </button>
              <button type="button" className="button button--outline button--sm" onClick={() => setEditando(null)}>
                Cancelar
              </button>
            </div>
          </form>
        ) : null}
      </dialog>
    </div>
  );
}
