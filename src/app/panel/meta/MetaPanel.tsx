'use client';

import { useRef, useState, type FormEvent } from 'react';
import {
  esFormatoMeta, esPlataformaMeta, formatosMeta, instantesMeta, mostrarFechaMeta,
  nombresEstadosMeta, nombresFormatosMeta, nombresMeta, plataformasMeta,
  type BorradorMeta, type ContenidoMeta, type EstadoMeta, type PlataformaMeta, type PropiedadMeta,
} from '@/lib/gestion/meta-modelo';
import { MetaCalendario } from './MetaCalendario';
import { MetaEditor, MetaVistaPrevia } from './MetaEditor';
import estilos from './meta.module.css';

const RUTA = '/api/panel/meta';
type Accion = { accion: 'programar' | 'cancelar' | 'ensayar'; plataformas: PlataformaMeta[]; horaLocal?: string; ocurrencia?: number };
type Aviso = { tipo: 'error' | 'estado'; texto: string };

async function pedirMeta<T>(ruta: string, body?: object, method = 'POST'): Promise<T> {
  const response = await fetch(`${RUTA}${ruta}`, body ? { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  if (!response.ok) {
    const fallo = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(fallo?.error ?? 'No se pudo completar la solicitud.');
  }
  return response.json() as Promise<T>;
}

function Destinos({ post, ejecutar, ocupado }: { post: ContenidoMeta; ejecutar: (accion: Accion) => void; ocupado: boolean }) {
  const elegibles = post.destinos.filter((destino) => destino.estado === 'BORRADOR' || destino.estado === 'CANCELADA');
  const [plataformas, setPlataformas] = useState(() => elegibles.map((destino) => destino.plataforma));
  const [horaLocal, setHora] = useState('');
  const [ocurrencia, setOcurrencia] = useState<number>();
  const opciones = horaLocal ? instantesMeta(horaLocal) : [];
  const hayRepeticion = opciones.length === 2;

  function programar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    ejecutar({ accion: 'programar', plataformas, horaLocal, ocurrencia });
  }

  return (
    <>
      <ul className={estilos.destinos} aria-label="Estado por destino">
        {post.destinos.map((destino) => <li key={destino.plataforma}>
          <strong>{nombresMeta[destino.plataforma]}</strong>
          <span className="panel__badge">{nombresEstadosMeta[destino.estado]}</span>
          {(destino.ensayadaEn || destino.programadaUtc) && <time dateTime={(destino.ensayadaEn ?? destino.programadaUtc)!}>
            {mostrarFechaMeta((destino.ensayadaEn ?? destino.programadaUtc)!)}
          </time>}
          {destino.motivoRevision && <p className="field__error">{destino.motivoRevision}</p>}
          {(destino.estado === 'PROGRAMADA' || destino.estado === 'REQUIERE_REVISION') && <button type="button" className="panel__accion"
            disabled={ocupado} onClick={() => ejecutar({ accion: 'cancelar', plataformas: [destino.plataforma] })}>
            Cancelar ensayo en {nombresMeta[destino.plataforma]}
          </button>}
        </li>)}
      </ul>
      {elegibles.length > 0 && <form onSubmit={programar} className="panel__form panel__form--ancho">
        <fieldset className="panel__fieldset">
          <legend className="panel__legend">Destinos del ensayo</legend>
          <div className={estilos.acciones}>{elegibles.map(({ plataforma }) => <label className="field__check" key={plataforma}>
            <input type="checkbox" checked={plataformas.includes(plataforma)} onChange={(e) => setPlataformas((actual) => e.target.checked
              ? [...actual, plataforma] : actual.filter((p) => p !== plataforma))} />{nombresMeta[plataforma]}
          </label>)}</div>
        </fieldset>
        <div className="field">
          <label className="field__label" htmlFor="meta-horario">Fecha y hora en Chile continental</label>
          <input id="meta-horario" type="datetime-local" className="field__control" required value={horaLocal}
            onChange={(e) => { setHora(e.target.value); setOcurrencia(undefined); }} />
          {horaLocal && opciones.length === 0 && <p className="field__error" role="alert">Esa hora local no existe. Elige otra hora.</p>}
        </div>
        {hayRepeticion && <div className="field">
          <label className="field__label" htmlFor="meta-ocurrencia">El cambio de horario repite esta hora</label>
          <select id="meta-ocurrencia" required className="field__control field__control--select" value={ocurrencia ?? ''}
            onChange={(e) => setOcurrencia(Number(e.target.value) || undefined)}>
            <option value="">Elige cuál usar</option><option value="1">Primera vez</option><option value="2">Segunda vez</option>
          </select>
        </div>}
        <div className={estilos.acciones}>
          <button type="submit" className="button button--primary button--sm" disabled={ocupado || !plataformas.length}>Programar ensayo</button>
          <button type="button" className="button button--outline button--sm" disabled={ocupado || !plataformas.length}
            onClick={() => ejecutar({ accion: 'ensayar', plataformas })}>Ensayar ahora</button>
        </div>
      </form>}
    </>
  );
}

export function MetaPanel({ contenidos, propiedades, propiedadInicial, hoy, listaParcial }: {
  contenidos: ContenidoMeta[]; propiedades: PropiedadMeta[]; propiedadInicial: number | null; hoy: string; listaParcial: boolean;
}) {
  const [posts, setPosts] = useState(contenidos);
  const [vista, setVista] = useState<'publicaciones' | 'calendario'>('publicaciones');
  const [propiedad, setPropiedad] = useState<number | null>(propiedadInicial);
  const [plataforma, setPlataforma] = useState<PlataformaMeta | ''>('');
  const [formato, setFormato] = useState<ContenidoMeta['formato'] | ''>('');
  const [autor, setAutor] = useState(0);
  const [estado, setEstado] = useState<EstadoMeta | ''>('');
  const [detalleId, setDetalle] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<{ post: ContenidoMeta | null; clave: string } | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const duplicaciones = useRef(new Map<string, string>());

  const filtrarPorDestino = (destino: ContenidoMeta['destinos'][number]) =>
    (!plataforma || destino.plataforma === plataforma) && (!estado || destino.estado === estado);
  const visibles = posts.filter((post) => (!propiedad || post.propiedadId === propiedad) && (!formato || post.formato === formato)
    && (!autor || post.autorId === autor) && post.destinos.some(filtrarPorDestino));
  const autores = new Map(posts.flatMap(({ autorId, autor }) => autorId && autor ? [[autorId, autor] as const] : []));
  const detalle = posts.find((post) => post.id === detalleId);

  function enfocar(id: string) {
    window.requestAnimationFrame(() => document.getElementById(id)?.focus());
  }

  function abrir(post: ContenidoMeta) {
    setDetalle(post.id);
    setEdicion(null);
    setAviso(null);
    enfocar('meta-detalle-titulo');
  }

  function abrirEditor(post: ContenidoMeta | null) {
    setEdicion({ post, clave: post?.id ?? crypto.randomUUID() });
    setDetalle(null);
    setAviso(null);
    enfocar('meta-editor-titulo');
  }

  async function operacion(trabajo: () => Promise<string>) {
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    setAviso(null);
    try {
      setAviso({ tipo: 'estado', texto: await trabajo() });
    } catch (error) {
      setAviso({ tipo: 'error', texto: error instanceof Error ? error.message : 'No se pudo completar la solicitud.' });
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }

  function actualizarPost(post: ContenidoMeta) {
    setPosts((actuales) => [post, ...actuales.filter((otro) => otro.id !== post.id)]);
    setEdicion(null);
    setDetalle(post.id);
  }

  function guardar(datos: BorradorMeta) {
    if (!edicion) return;
    const { post, clave } = edicion;
    void operacion(async () => {
      const resultado = post
        ? await pedirMeta<{ contenido: ContenidoMeta }>(`/posts/${post.id}`, { ...datos, revision: post.revision }, 'PATCH')
        : await pedirMeta<{ contenido: ContenidoMeta }>('/posts', { ...datos, id: clave });
      actualizarPost(resultado.contenido);
      enfocar('meta-detalle-titulo');
      return 'Borrador guardado.';
    });
  }

  function duplicar(post: ContenidoMeta) {
    void operacion(async () => {
      const id = duplicaciones.current.get(post.id) ?? crypto.randomUUID();
      duplicaciones.current.set(post.id, id);
      const { contenido } = await pedirMeta<{ contenido: ContenidoMeta }>('/posts', { id, duplicarId: post.id });
      duplicaciones.current.delete(post.id);
      actualizarPost(contenido);
      enfocar('meta-detalle-titulo');
      return 'Borrador duplicado.';
    });
  }

  function ejecutar(post: ContenidoMeta, accion: Accion) {
    void operacion(async () => {
      const { contenido } = await pedirMeta<{ contenido: ContenidoMeta }>(`/posts/${post.id}`, { ...accion, revision: post.revision });
      actualizarPost(contenido);
      return { programar: 'Ensayo programado en la agenda local.', cancelar: 'Ensayo cancelado.', ensayar: 'Ensayo local realizado.' }[accion.accion];
    });
  }

  async function cargarLista() {
    const [base, filtrados] = await Promise.all([
      pedirMeta<{ contenidos: ContenidoMeta[] }>('/posts'),
      propiedad ? pedirMeta<{ contenidos: ContenidoMeta[] }>(`/posts?propiedad=${propiedad}`) : null,
    ]);
    setPosts([...new Map([...base.contenidos, ...(filtrados?.contenidos ?? [])].map((post) => [post.id, post])).values()]);
  }

  function procesarAgenda() {
    void operacion(async () => {
      const { procesados, loteCompleto } = await pedirMeta<{ procesados: number; loteCompleto: boolean }>('/agenda', {});
      await cargarLista();
      if (procesados === 0) return 'No había ensayos pendientes de procesar.';
      const resultado = procesados === 1 ? 'Se procesó 1 destino local.' : `Se procesaron ${procesados} destinos locales.`;
      return loteCompleto ? `${resultado} Puedes ejecutar otro lote para revisar los pendientes.` : resultado;
    });
  }

  return (
    <div className={estilos.panel} aria-busy={ocupado}>
      <div className="panel__cabecera">
        <h1 className="panel__title">Meta Manager</h1>
        <button type="button" className="button button--primary button--sm" disabled={ocupado} onClick={() => abrirEditor(null)}>Nuevo borrador</button>
      </div>
      <p className="panel__intro">Prepara contenido para Facebook e Instagram y organiza su calendario editorial.</p>
      <div className="panel__aviso">
        <strong>Modo de ensayo local.</strong> Facebook e Instagram están sin conectar. La agenda registra ensayos internos. Métricas de ambas redes N/D.
        {' '}<a href="https://business.facebook.com/" target="_blank" rel="noreferrer">Abrir Meta Business Suite</a>
      </div>
      <div className={estilos.barra}>
        <div className={estilos.acciones} role="group" aria-label="Secciones de Meta Manager">
          <button type="button" className={`button button--sm ${vista === 'publicaciones' ? 'button--dark' : 'button--outline'}`}
            aria-pressed={vista === 'publicaciones'} onClick={() => setVista('publicaciones')}>Publicaciones</button>
          <button type="button" className={`button button--sm ${vista === 'calendario' ? 'button--dark' : 'button--outline'}`}
            aria-pressed={vista === 'calendario'} onClick={() => setVista('calendario')}>Calendario</button>
        </div>
        <div className={estilos.acciones}>
          <button type="button" className="panel__accion" disabled={ocupado} onClick={() => void operacion(async () => {
            await cargarLista(); return 'Lista actualizada.';
          })}>Actualizar</button>
          <button type="button" className="panel__accion" disabled={ocupado} onClick={procesarAgenda}>Procesar ensayos vencidos</button>
        </div>
      </div>
      <div aria-live="polite">{aviso && <p className={aviso.tipo === 'error' ? 'field__error' : 'panel__aviso'} role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.texto}</p>}</div>

      {edicion && <MetaEditor key={edicion.clave} post={edicion.post} propiedadInicial={propiedad} propiedades={propiedades}
        guardando={ocupado} guardar={guardar} cerrar={() => setEdicion(null)} />}
      {detalle && <section className={estilos.editor} aria-labelledby="meta-detalle-titulo">
        <div className={estilos.barra}>
          <h2 id="meta-detalle-titulo" className={estilos.subtitulo} tabIndex={-1}>{detalle.titulo}</h2>
          <button type="button" className="panel__accion" onClick={() => setDetalle(null)}>Cerrar detalle</button>
        </div>
        <div className={estilos.editorColumnas}>
          <div>
            <p className={estilos.resumen}>{nombresFormatosMeta[detalle.formato]}{detalle.propiedadTitulo ? ` · ${detalle.propiedadTitulo}` : ''}</p>
            <p className={estilos.resumen}>{detalle.autor ? `Creado por ${detalle.autor}` : 'Autor sin cuenta activa'} · Actualizado {mostrarFechaMeta(detalle.actualizadoEn)}</p>
            <div className={estilos.acciones}>
              {detalle.destinos.every((d) => d.estado === 'BORRADOR' || d.estado === 'CANCELADA') && <button type="button" className="button button--outline button--sm"
                disabled={ocupado} onClick={() => abrirEditor(detalle)}>Editar borrador</button>}
              <button type="button" className="button button--outline button--sm" disabled={ocupado} onClick={() => duplicar(detalle)}>Duplicar</button>
            </div>
            <Destinos key={`${detalle.id}-${detalle.revision}`} post={detalle} ejecutar={(accion) => ejecutar(detalle, accion)} ocupado={ocupado} />
          </div>
          <MetaVistaPrevia formato={detalle.formato} texto={detalle.texto} enlace={detalle.enlace} fotos={detalle.fotos}
            plataformas={detalle.destinos.map((d) => d.plataforma)} />
        </div>
      </section>}

      <div className={`panel__rejilla ${estilos.filtros}`} aria-label="Filtros de contenido" role="group">
        <div className="field"><label className="field__label" htmlFor="meta-filtro-propiedad">Propiedad</label>
          <select id="meta-filtro-propiedad" className="field__control field__control--select" value={propiedad ?? ''} onChange={(e) => setPropiedad(Number(e.target.value) || null)}>
            <option value="">Todas</option>{propiedades.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
          </select>
        </div>
        <div className="field"><label className="field__label" htmlFor="meta-filtro-plataforma">Plataforma</label>
          <select id="meta-filtro-plataforma" className="field__control field__control--select" value={plataforma}
            onChange={(e) => setPlataforma(esPlataformaMeta(e.target.value) ? e.target.value : '')}>
            <option value="">Todas</option>{plataformasMeta.map((p) => <option key={p} value={p}>{nombresMeta[p]}</option>)}
          </select>
        </div>
        <div className="field"><label className="field__label" htmlFor="meta-filtro-formato">Formato</label>
          <select id="meta-filtro-formato" className="field__control field__control--select" value={formato}
            onChange={(e) => setFormato(esFormatoMeta(e.target.value) ? e.target.value : '')}>
            <option value="">Todos</option>{formatosMeta.map((f) => <option key={f} value={f}>{nombresFormatosMeta[f]}</option>)}
          </select>
        </div>
        <div className="field"><label className="field__label" htmlFor="meta-filtro-autor">Autor</label>
          <select id="meta-filtro-autor" className="field__control field__control--select" value={autor || ''} onChange={(e) => setAutor(Number(e.target.value))}>
            <option value="">Todos</option>{[...autores].map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
          </select>
        </div>
        <div className="field"><label className="field__label" htmlFor="meta-filtro-estado">Estado</label>
          <select id="meta-filtro-estado" className="field__control field__control--select" value={estado}
            onChange={(e) => setEstado(e.target.value as EstadoMeta | '')}>
            <option value="">Todos</option>{Object.entries(nombresEstadosMeta).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
          </select>
        </div>
      </div>
      {listaParcial && <p className="field__hint">La lista muestra hasta 150 contenidos y da prioridad a los ensayos programados. Puedes elegir una propiedad y pulsar Actualizar para acotar la consulta.</p>}
      {vista === 'calendario'
        ? <MetaCalendario contenidos={visibles.map((post) => ({ ...post, destinos: post.destinos.filter(filtrarPorDestino) }))} hoy={hoy} abrir={abrir} />
        : <section aria-labelledby="meta-publicaciones-titulo">
          <h2 id="meta-publicaciones-titulo" className={estilos.subtitulo}>Publicaciones</h2>
          {visibles.length === 0 ? <p className="panel__aviso">No hay contenidos para los filtros seleccionados.</p> : <ul className={estilos.lista}>
            {visibles.map((post) => <li key={post.id} className="panel__card">
              <h3 className="panel__card-title">{post.titulo}</h3>
              <p className="panel__card-text">{nombresFormatosMeta[post.formato]}{post.propiedadTitulo ? ` · ${post.propiedadTitulo}` : ''}</p>
              <div className={estilos.acciones}>{post.destinos.filter(filtrarPorDestino).map((d) => <span className="panel__badge" key={d.plataforma}>
                {nombresMeta[d.plataforma]} · {nombresEstadosMeta[d.estado]}
              </span>)}</div>
              <button type="button" className="panel__accion" aria-label={`Abrir ${post.titulo}`} onClick={() => abrir(post)}>Abrir</button>
            </li>)}
          </ul>}
        </section>}
    </div>
  );
}
