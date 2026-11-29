'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  enlaceMeta, esFormatoMeta, formatosMeta, MAX_FOTOS_META, MAX_TEXTO_META, nombresFormatosMeta, nombresMeta, plataformasMeta, validarEnsayoMeta,
  type BorradorMeta, type ContenidoMeta, type FotoMeta, type PlataformaMeta, type PropiedadMeta,
} from '@/lib/gestion/meta-modelo';
import estilos from './meta.module.css';

type Biblioteca = { propiedadId: number; fotos: FotoMeta[]; error?: string };

function borradorDe(post: ContenidoMeta | null, propiedadId: number | null): BorradorMeta {
  if (!post) return { titulo: '', texto: '', formato: 'foto', propiedadId, enlace: null, fotoIds: [], plataformas: ['facebook', 'instagram'] };
  const { titulo, texto, formato, enlace } = post;
  return { titulo, texto, formato, enlace, propiedadId: post.propiedadId,
    fotoIds: post.fotos.flatMap((foto) => foto ? [foto.id] : []), plataformas: post.destinos.map((destino) => destino.plataforma) };
}

export function MetaEditor({ post, propiedadInicial, propiedades, guardando, guardar, cerrar }: {
  post: ContenidoMeta | null; propiedadInicial: number | null; propiedades: PropiedadMeta[]; guardando: boolean;
  guardar: (datos: BorradorMeta) => void; cerrar: () => void;
}) {
  const [datos, setDatos] = useState(() => borradorDe(post, propiedadInicial));
  const [biblioteca, setBiblioteca] = useState<Biblioteca | null>(null);
  const formatoConFotos = datos.formato === 'foto' || datos.formato === 'carrusel';
  const idPropiedad = datos.propiedadId;

  useEffect(() => {
    if (!idPropiedad || !formatoConFotos) return;
    const controlador = new AbortController();
    async function cargar(propiedadId: number) {
      try {
        const response = await fetch(`/api/panel/meta/biblioteca?propiedad=${propiedadId}`, { signal: controlador.signal });
        if (!response.ok) throw new Error('No pudimos cargar las fotos.');
        const body = await response.json() as { fotos: FotoMeta[] };
        setBiblioteca({ propiedadId, fotos: body.fotos });
      } catch {
        if (!controlador.signal.aborted) setBiblioteca({ propiedadId, fotos: [], error: 'No pudimos cargar las fotos del inventario.' });
      }
    }
    void cargar(idPropiedad);
    return () => controlador.abort();
  }, [idPropiedad, formatoConFotos]);

  const propiedad = propiedades.find((p) => p.id === idPropiedad);
  const resultado = biblioteca?.propiedadId === idPropiedad ? biblioteca : null;
  const fotos = resultado?.fotos ?? (post?.propiedadId === idPropiedad ? post.fotos.filter((foto): foto is FotoMeta => foto !== null) : []);
  const seleccionadas = datos.fotoIds.flatMap((id) => fotos.filter((foto) => foto.id === id));
  const limiteFotos = datos.formato === 'foto' ? 1 : MAX_FOTOS_META;

  function alternarPlataforma(plataforma: PlataformaMeta) {
    setDatos((actual) => ({ ...actual, plataformas: actual.plataformas.includes(plataforma)
      ? actual.plataformas.filter((p) => p !== plataforma) : [...actual.plataformas, plataforma] }));
  }

  function alternarFoto(id: number) {
    setDatos((actual) => ({ ...actual, fotoIds: actual.fotoIds.includes(id)
      ? actual.fotoIds.filter((otra) => otra !== id) : [...actual.fotoIds, id].slice(0, limiteFotos) }));
  }

  function moverFoto(id: number, espacio: -1 | 1) {
    const fotoIds = [...datos.fotoIds];
    const indice = fotoIds.indexOf(id);
    const nuevoIndice = indice + espacio;
    if (indice < 0 || nuevoIndice < 0 || nuevoIndice >= fotoIds.length) return;
    [fotoIds[indice], fotoIds[nuevoIndice]] = [fotoIds[nuevoIndice], fotoIds[indice]];
    setDatos({ ...datos, fotoIds });
  }

  function usarDatosPropiedad() {
    if (!propiedad) return;
    setDatos({ ...datos, titulo: datos.titulo || propiedad.titulo.slice(0, 120),
      texto: datos.texto || [propiedad.titulo, propiedad.resumen].filter(Boolean).join('\n\n').slice(0, MAX_TEXTO_META),
      enlace: datos.enlace || (datos.formato === 'enlace' ? propiedad.enlace : null) });
  }

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    guardar(datos);
  }

  return (
    <section aria-labelledby="meta-editor-titulo" className={estilos.editor}>
      <div className={estilos.barra}>
        <h2 id="meta-editor-titulo" className={estilos.subtitulo} tabIndex={-1}>{post ? 'Editar borrador' : 'Nuevo borrador'}</h2>
        <button className="panel__accion" type="button" onClick={cerrar}>Cerrar editor</button>
      </div>
      <div className={estilos.editorColumnas}>
        <form className="panel__form panel__form--ancho" onSubmit={enviar}>
          <div className="field">
            <label className="field__label" htmlFor="meta-propiedad">Propiedad de origen</label>
            <select id="meta-propiedad" className="field__control field__control--select" value={idPropiedad ?? ''}
              onChange={(e) => setDatos({ ...datos, propiedadId: Number(e.target.value) || null, fotoIds: [] })}>
              <option value="">Sin propiedad</option>
              {propiedades.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
            </select>
            {propiedad && <button className="panel__accion" type="button" onClick={usarDatosPropiedad}>Completar con datos de la ficha</button>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="meta-titulo">Título interno</label>
            <input id="meta-titulo" className="field__control" value={datos.titulo} maxLength={120} required
              onChange={(e) => setDatos({ ...datos, titulo: e.target.value })} />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="meta-formato">Formato</label>
            <select id="meta-formato" className="field__control field__control--select" value={datos.formato} onChange={(e) => {
              const formato = e.target.value;
              if (esFormatoMeta(formato)) setDatos({ ...datos, formato, fotoIds: formato === 'carrusel' ? datos.fotoIds : datos.fotoIds.slice(0, formato === 'foto' ? 1 : 0), enlace: formato === 'enlace' ? datos.enlace : null });
            }}>
              {formatosMeta.map((formato) => <option value={formato} key={formato}>{nombresFormatosMeta[formato]}</option>)}
            </select>
          </div>
          <fieldset className="panel__fieldset">
            <legend className="panel__legend">Destinos</legend>
            <div className={estilos.acciones}>{plataformasMeta.map((p) => <label className="field__check" key={p}>
              <input type="checkbox" checked={datos.plataformas.includes(p)} onChange={() => alternarPlataforma(p)} />{nombresMeta[p]}
            </label>)}</div>
          </fieldset>
          <div className="field">
            <label className="field__label" htmlFor="meta-texto">Texto de la publicación</label>
            <textarea id="meta-texto" className="field__control field__control--textarea" value={datos.texto} maxLength={MAX_TEXTO_META} rows={5}
              onChange={(e) => setDatos({ ...datos, texto: e.target.value })} />
          </div>
          {datos.formato === 'enlace' && <div className="field">
            <label className="field__label" htmlFor="meta-url">URL del enlace</label>
            <input id="meta-url" type="url" className="field__control" value={datos.enlace ?? ''} maxLength={2048} placeholder="https://"
              onChange={(e) => setDatos({ ...datos, enlace: e.target.value })} />
          </div>}
          {formatoConFotos && <fieldset className="panel__fieldset">
            <legend className="panel__legend">Fotos del inventario</legend>
            {!idPropiedad && <p className="field__hint">Selecciona una propiedad para elegir sus fotos.</p>}
            {idPropiedad && !resultado && <p className="field__hint" role="status">Cargando fotos…</p>}
            {resultado?.error && <p className="field__error" role="alert">{resultado.error}</p>}
            {resultado && !resultado.error && fotos.length === 0 && <p className="field__hint">La propiedad aún no tiene fotos cargadas.</p>}
            {post?.fotos.some((foto) => foto === null) && <p className="field__hint">Una foto del borrador se retiró del inventario. Elige un reemplazo si el formato lo requiere.</p>}
            {fotos.length > 0 && idPropiedad && <div className={estilos.biblioteca}>
              {fotos.map((foto, index) => {
                const posicion = datos.fotoIds.indexOf(foto.id);
                return <label className={estilos.selectorFoto} key={foto.id}>
                  <img src={foto.url} alt="" width="112" height="80" loading="lazy" />
                  <span><input type="checkbox" checked={posicion !== -1} disabled={posicion === -1 && datos.fotoIds.length >= limiteFotos}
                    onChange={() => alternarFoto(foto.id)} /> {foto.alt || `Foto ${index + 1}`}</span>
                </label>;
              })}
            </div>}
            {datos.formato === 'carrusel' && seleccionadas.length > 1 && <ol className={estilos.ordenFotos} aria-label="Orden del carrusel">
              {seleccionadas.map((foto, indice) => <li key={foto.id}>
                <span>{foto.alt || `Foto ${fotos.findIndex((f) => f.id === foto.id) + 1}`}</span>
                <button type="button" className="panel__accion" disabled={indice === 0} onClick={() => moverFoto(foto.id, -1)} aria-label={`Adelantar foto ${indice + 1}`}>Adelantar</button>
                <button type="button" className="panel__accion" disabled={indice === seleccionadas.length - 1} onClick={() => moverFoto(foto.id, 1)} aria-label={`Atrasar foto ${indice + 1}`}>Atrasar</button>
              </li>)}
            </ol>}
          </fieldset>}
          <button type="submit" className="button button--primary button--sm" disabled={guardando || !datos.plataformas.length}>Guardar borrador</button>
        </form>
        <MetaVistaPrevia formato={datos.formato} texto={datos.texto} enlace={datos.enlace && enlaceMeta(datos.enlace)} fotos={seleccionadas} plataformas={datos.plataformas} />
      </div>
    </section>
  );
}

export function MetaVistaPrevia({ formato, texto, enlace, fotos, plataformas }:
  Pick<ContenidoMeta, 'formato' | 'texto' | 'enlace' | 'fotos'> & { plataformas: PlataformaMeta[] }) {
  return <aside className={estilos.previsualizacion} aria-label="Vistas previas editoriales">
    {plataformas.map((plataforma) => {
      const problema = validarEnsayoMeta({ formato, texto, enlace, fotos }, plataforma);
      const cuerpo = texto && <p className={estilos.textoPrevia}>{texto}</p>;
      return <article className={estilos.previa} key={plataforma} data-plataforma={plataforma}>
        <h3>{nombresMeta[plataforma]} <span>Vista previa editorial</span></h3>
        {plataforma === 'facebook' && cuerpo}
        {fotos.length > 0 && <div className={estilos.fotosPrevia}>{fotos.flatMap((foto) => foto ? [
          <img key={foto.id} src={foto.url} alt={foto.alt} width="320" height="240" loading="lazy" />,
        ] : [])}</div>}
        {plataforma === 'instagram' && cuerpo}
        {enlace && plataforma === 'facebook' && <p className={estilos.enlacePrevia}>{enlace}</p>}
        {problema && <p className="field__hint">{problema}</p>}
      </article>;
    })}
  </aside>;
}
