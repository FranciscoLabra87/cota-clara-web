'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useMemo, useState } from 'react';
import { tituloPropiedad, type Propiedad } from '@/data/properties';
import {
  captionPropiedad, fotosParaRed, nombreRed, redes, tonos,
  type OpcionesCaption, type Red, type Tono,
} from '@/lib/redes-caption';
import { csvDeCartera, nombreArchivo, resumenExportacion } from '@/lib/redes-exportar';
import { CANALES, enlaceParaCanal, llevaRequisitos, type Canal } from '@/lib/requisitos';
import { CopiarEnlace } from './CopiarEnlace';

// fotosTotal y no imagenes.length: el listado del panel trae solo la portada,
// así que el arreglo tiene a lo más un elemento.
export type PropiedadRedes = Propiedad & { id: number; fotosTotal: number };

type Vista = 'una' | 'todas';

type Props = {
  propiedades: PropiedadRedes[];
  /** Si hay secretos de Meta cargados. Sin ellos el botón de publicar no existe. */
  metaListo: boolean;
  /** Clave `propiedadId:red` con la fecha en que salió. */
  publicadas: Record<string, string>;
};

/** Publicar no se deshace, así que el botón pide confirmación antes de salir. */
type Envio = { estado: 'listo' } | { estado: 'confirmando' } | { estado: 'enviando' } | { estado: 'hecho'; postId: string } | { estado: 'error'; mensaje: string };

/**
 * La vista previa de lo que se publicaría en redes. Llama al mismo
 * `captionPropiedad` que usará el servidor al publicar: el texto que se revisa
 * acá es, carácter por carácter, el que sale.
 */
export function RedesPanel({ propiedades, metaListo, publicadas }: Props) {
  const idBase = useId();
  const router = useRouter();
  const [vista, setVista] = useState<Vista>('una');
  const [envio, setEnvio] = useState<Envio>({ estado: 'listo' });
  const [seleccionada, setSeleccionada] = useState(propiedades[0]?.id ?? 0);
  const [opciones, setOpciones] = useState<OpcionesCaption>({
    red: 'instagram', tono: 'tecnico', precio: true, hashtags: true,
  });
  const [copiado, setCopiado] = useState(false);
  const [canal, setCanal] = useState<Canal>('marketplace');
  const [campana, setCampana] = useState('');

  const propiedad = propiedades.find((p) => p.id === seleccionada) ?? propiedades[0];
  const caption = useMemo(() => (propiedad ? captionPropiedad(propiedad, opciones) : null), [propiedad, opciones]);
  const fotos = propiedad ? fotosParaRed(propiedad, opciones.red) : [];
  const yaSalio = propiedad ? publicadas[`${propiedad.id}:${opciones.red}`] : undefined;

  // La cartera entera se recalcula sola al cambiar red o tono: el generador es
  // puro y 59 propiedades se arman en un parpadeo.
  const resumen = useMemo(() => resumenExportacion(propiedades, opciones), [propiedades, opciones]);
  const filas = useMemo(
    () => propiedades.map((p) => {
      const c = captionPropiedad(p, opciones);
      return {
        p,
        largo: c.largo,
        excede: c.excede,
        fotos: fotosParaRed(p, opciones.red).length,
        alertas: c.avisos.filter((a) => a.nivel === 'alerta').map((a) => a.texto),
      };
    }),
    [propiedades, opciones],
  );

  const cambiar = (cambio: Partial<OpcionesCaption>) => {
    setOpciones((previas) => ({ ...previas, ...cambio }));
    setCopiado(false);
    setEnvio({ estado: 'listo' });
  };

  const elegir = (id: number) => {
    setSeleccionada(id);
    setCopiado(false);
    setEnvio({ estado: 'listo' });
  };

  async function publicarAhora() {
    if (!propiedad || !caption) return;
    setEnvio({ estado: 'enviando' });
    try {
      const res = await fetch('/api/panel/redes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propiedadId: propiedad.id, ...opciones }),
      });
      const datos = (await res.json().catch(() => ({}))) as { postId?: string; error?: string };
      if (!res.ok) {
        setEnvio({ estado: 'error', mensaje: datos.error ?? `No se pudo publicar (${res.status}).` });
        return;
      }
      setEnvio({ estado: 'hecho', postId: datos.postId ?? '' });
      router.refresh();
    } catch {
      setEnvio({ estado: 'error', mensaje: 'No se pudo contactar al servidor.' });
    }
  }

  async function copiar() {
    if (!caption) return;
    try {
      await navigator.clipboard.writeText(caption.texto);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  function descargar() {
    const csv = csvDeCartera(propiedades, opciones);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombreArchivo(opciones);
    enlace.click();
    URL.revokeObjectURL(url);
  }

  if (!propiedad || !caption) {
    return <p className="panel__intro">Todavía no hay propiedades publicadas. <Link href="/panel/propiedades">Ir a propiedades</Link>.</p>;
  }

  const controles = (
    <div className="redes__controles">
      <div className="field redes__campo">
        <label className="field__label" htmlFor={`${idBase}-red`}>Red</label>
        <select
          className="field__control field__control--select"
          id={`${idBase}-red`}
          value={opciones.red}
          onChange={(e) => cambiar({ red: e.target.value as Red })}
        >
          {redes.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>

      <div className="field redes__campo">
        <label className="field__label" htmlFor={`${idBase}-tono`}>Tono</label>
        <select
          className="field__control field__control--select"
          id={`${idBase}-tono`}
          value={opciones.tono}
          onChange={(e) => cambiar({ tono: e.target.value as Tono })}
        >
          {tonos.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <p className="field__hint">{tonos.find((t) => t.value === opciones.tono)?.ayuda}</p>
      </div>

      <div className="field field--check redes__campo">
        <label className="field__check">
          <input type="checkbox" checked={opciones.precio} onChange={(e) => cambiar({ precio: e.target.checked })} />
          Mostrar el precio
        </label>
        <label className="field__check">
          <input type="checkbox" checked={opciones.hashtags} onChange={(e) => cambiar({ hashtags: e.target.checked })} />
          Agregar hashtags
        </label>
      </div>
    </div>
  );

  return (
    <>
      <div className="redes__vistas" role="tablist" aria-label="Cómo revisar">
        <button
          type="button" role="tab" aria-selected={vista === 'una'}
          className={`redes__vista${vista === 'una' ? ' redes__vista--activa' : ''}`}
          onClick={() => setVista('una')}
        >
          Una propiedad
        </button>
        <button
          type="button" role="tab" aria-selected={vista === 'todas'}
          className={`redes__vista${vista === 'todas' ? ' redes__vista--activa' : ''}`}
          onClick={() => setVista('todas')}
        >
          Las {propiedades.length} de una vez
        </button>
      </div>

      {controles}

      {vista === 'todas' ? (
        <>
          <div className="redes__resumen">
            <p className="redes__cifra"><strong>{resumen.total}</strong> propiedades</p>
            <p className={`redes__cifra${resumen.excedenTope ? ' redes__cifra--alerta' : ''}`}>
              <strong>{resumen.excedenTope}</strong> se pasan del tope de {nombreRed(opciones.red)}
            </p>
            <p className={`redes__cifra${resumen.sinFotosSuficientes ? ' redes__cifra--alerta' : ''}`}>
              <strong>{resumen.sinFotosSuficientes}</strong> sin fotos suficientes
            </p>
            <p className={`redes__cifra${resumen.conAlertas ? ' redes__cifra--alerta' : ''}`}>
              <strong>{resumen.conAlertas}</strong> con algo que revisar
            </p>
          </div>

          <div className="redes__acciones">
            <button type="button" className="button button--primary button--sm" onClick={descargar}>
              Descargar la planilla
            </button>
          </div>

          <div className="panel__tabla-envoltorio">
            <table className="panel__tabla">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Propiedad</th>
                  <th scope="col">Caracteres</th>
                  <th scope="col">Fotos</th>
                  <th scope="col">Qué revisar</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((fila) => (
                  <tr key={fila.p.id}>
                    <td>CC-{fila.p.id}</td>
                    <td>
                      <button
                        type="button"
                        className="redes__enlace"
                        onClick={() => { elegir(fila.p.id); setVista('una'); }}
                      >
                        {tituloPropiedad(fila.p)}
                      </button>
                    </td>
                    <td className={fila.excede ? 'redes__celda--alerta' : undefined}>{fila.largo}</td>
                    <td className={fila.fotos < 2 ? 'redes__celda--alerta' : undefined}>{fila.fotos}</td>
                    <td>{fila.alertas.length ? fila.alertas.join(' · ') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="redes">
          <aside className="redes__lista" aria-label="Propiedades">
            {propiedades.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`redes__item${p.id === propiedad.id ? ' redes__item--activa' : ''}`}
                onClick={() => elegir(p.id)}
                aria-current={p.id === propiedad.id}
              >
                <span className="redes__item-titulo">{tituloPropiedad(p)}</span>
                <span className="redes__item-dato">
                  CC-{p.id} · {p.comuna} · {p.fotosTotal} fotos
                  {publicadas[`${p.id}:${opciones.red}`] ? ' · ya publicada' : ''}
                </span>
              </button>
            ))}
          </aside>

          <div className="redes__taller">
            <div className="redes__previa">
              <div className="redes__previa-cabecera">
                <h2 className="redes__previa-titulo">{nombreRed(opciones.red)}</h2>
                <span className={`redes__contador${caption.excede ? ' redes__contador--excede' : ''}`}>
                  {caption.largo} / {caption.limite}
                </span>
              </div>
              <p className="redes__texto">{caption.texto}</p>
              <div className="redes__acciones">
                <button type="button" className="button button--primary button--sm" onClick={copiar}>
                  {copiado ? 'Copiado' : 'Copiar el texto'}
                </button>
                <Link className="button button--outline button--sm" href={`/panel/propiedades/${propiedad.id}`}>
                  Editar la propiedad
                </Link>
              </div>

              {llevaRequisitos(propiedad) && (
                <div className="redes__enlace">
                  <h3 className="redes__subtitulo">Enlace al formulario de requisitos</h3>
                  <p className="redes__enlace-ayuda">
                    Va al final de toda publicación de este arriendo. El formulario llega mostrando la propiedad y anota de dónde vino.
                  </p>
                  <div className="redes__enlace-campos">
                    <div className="field redes__campo">
                      <label className="field__label" htmlFor={`${idBase}-canal`}>Dónde lo publicas</label>
                      <select
                        className="field__control field__control--select"
                        id={`${idBase}-canal`}
                        value={canal}
                        onChange={(e) => setCanal(e.target.value as Canal)}
                      >
                        {CANALES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </select>
                    </div>
                    <div className="field redes__campo">
                      <label className="field__label" htmlFor={`${idBase}-campana`}>Campaña o quién publica</label>
                      <input
                        className="field__control"
                        id={`${idBase}-campana`}
                        value={campana}
                        maxLength={40}
                        placeholder="francisco"
                        onChange={(e) => setCampana(e.target.value)}
                      />
                    </div>
                  </div>
                  <p className="redes__enlace-url">{enlaceParaCanal(propiedad.slug, canal, campana)}</p>
                  <CopiarEnlace enlace={enlaceParaCanal(propiedad.slug, canal, campana)} etiqueta="Copiar el enlace" />
                </div>
              )}

              {yaSalio ? (
                <p className="redes__aviso redes__aviso--dato">
                  Ya se publicó en {nombreRed(opciones.red)} el {yaSalio}. No se vuelve a publicar.
                </p>
              ) : metaListo ? (
                <div className="redes__publicar">
                  {envio.estado === 'confirmando' ? (
                    <>
                      <p className="redes__confirmar">
                        Esto publica ahora en {nombreRed(opciones.red)} y no se puede deshacer.
                      </p>
                      <div className="redes__acciones">
                        <button type="button" className="button button--primary button--sm" onClick={publicarAhora}>
                          Sí, publicar
                        </button>
                        <button type="button" className="button button--outline button--sm" onClick={() => setEnvio({ estado: 'listo' })}>
                          Cancelar
                        </button>
                      </div>
                    </>
                  ) : envio.estado === 'enviando' ? (
                    <p className="redes__confirmar">Publicando…</p>
                  ) : envio.estado === 'hecho' ? (
                    <p className="redes__ok">Publicada. Post {envio.postId}.</p>
                  ) : (
                    <>
                      {envio.estado === 'error' ? <p className="redes__aviso redes__aviso--alerta">{envio.mensaje}</p> : null}
                      <button
                        type="button"
                        className="button button--primary button--sm"
                        disabled={caption.excede || !fotos.length}
                        onClick={() => setEnvio({ estado: 'confirmando' })}
                      >
                        Publicar en {nombreRed(opciones.red)}
                      </button>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            {fotos.length ? (
              <div className="redes__fotos">
                <h3 className="redes__subtitulo">Las {fotos.length} fotos que irían, en este orden</h3>
                <ul className="redes__tira">
                  {fotos.map((foto, i) => (
                    <li key={foto} className="redes__foto">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={foto} alt={`Foto ${i + 1} de ${tituloPropiedad(propiedad)}`} loading="lazy" />
                      <span className="redes__foto-orden">{i + 1}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {caption.avisos.length ? (
              <ul className="redes__avisos">
                {caption.avisos.map((aviso) => (
                  <li key={aviso.texto} className={`redes__aviso redes__aviso--${aviso.nivel}`}>{aviso.texto}</li>
                ))}
              </ul>
            ) : (
              <p className="redes__ok">Sin advertencias: este texto se puede publicar tal cual.</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
