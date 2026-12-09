'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { condiciones, segmentos, tipos, tituloPropiedad } from '@/data/properties';
import { formatNumero, formatPrecio } from '@/lib/format';
import {
  comunasEnVista,
  contarLineas,
  contarTipos,
  contarVistas,
  filtrarInventario,
  filtrosInventarioAUrl,
  filtrosInventarioVacios,
  hayFiltrosInventario,
  minimosBanos,
  minimosDormitorios,
  ordenes,
  pendientesDe,
  textoPendiente,
  vistas,
  type FiltrosInventario,
} from '@/lib/inventario-panel';
import type { PropiedadAdmin } from '@/lib/propiedades';
import type { Visitas } from '@/lib/visitas';

/** La fecha de baja llega ya formateada en hora de Chile desde el servidor. */
export type FilaPropiedad = PropiedadAdmin & { bajaTexto: string | null };

type Props = {
  propiedades: FilaPropiedad[];
  /** Por id de propiedad. Las que nunca tuvieron una visita no vienen. */
  visitas: Record<number, Visitas>;
  /** Solo un administrador puede borrar una propiedad definitivamente. */
  admin: boolean;
  /** Los filtros con que se abrió la página, leídos de la URL. */
  inicial: FiltrosInventario;
};

type Mensaje = { tipo: 'ok' | 'error'; texto: string };
type Confirmacion = { id: number; accion: 'baja' | 'eliminar' };
type Resultado = { ok: true } | { ok: false; error: string };

const vacioPorVista: Record<FiltrosInventario['vista'], string> = {
  activas: 'Todas las propiedades están dadas de baja.',
  publicadas: 'No hay propiedades publicadas.',
  borradores: 'No hay borradores.',
  completar: 'Todas las propiedades activas tienen fotos y ubicación.',
  bajas: 'No hay propiedades dadas de baja.',
};

const JSON_POST = { method: 'POST', headers: { 'Content-Type': 'application/json' } } as const;

async function pedir(url: string, init: RequestInit): Promise<Resultado> {
  try {
    const res = await fetch(url, init);
    if (res.ok) return { ok: true };
    const cuerpo = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: false, error: cuerpo.error ?? 'No pudimos completar la acción.' };
  } catch {
    return { ok: false, error: 'No pudimos conectar. Intenta de nuevo.' };
  }
}

const publicar = (id: number) => pedir(`/api/panel/propiedades/${id}/estado`, { ...JSON_POST, body: JSON.stringify({ estado: 'PUBLICADA' }) });
const despublicar = (id: number) => pedir(`/api/panel/propiedades/${id}/estado`, { ...JSON_POST, body: JSON.stringify({ estado: 'BORRADOR' }) });
const marcarBaja = (id: number, baja: boolean) => pedir(`/api/panel/propiedades/${id}/baja`, { ...JSON_POST, body: JSON.stringify({ baja }) });
const destacar = (id: number, destacada: boolean) =>
  pedir(`/api/panel/propiedades/${id}/destacada`, { ...JSON_POST, body: JSON.stringify({ destacada }) });

/** Reactivar deja la propiedad en borrador; acá se publica en el mismo paso. */
async function reactivarYPublicar(id: number): Promise<Resultado> {
  const reactivada = await marcarBaja(id, false);
  if (!reactivada.ok) return reactivada;
  const publicada = await publicar(id);
  return publicada.ok ? publicada : { ok: false, error: `Quedó reactivada como borrador, pero no se publicó: ${publicada.error}` };
}

export function PropiedadesPanel({ propiedades, visitas, admin, inicial }: Props) {
  const router = useRouter();
  const [filtros, setFiltros] = useState<FiltrosInventario>(inicial);
  const [ocupadas, setOcupadas] = useState<Set<number>>(new Set());
  const [mensajes, setMensajes] = useState<Record<number, Mensaje>>({});
  const [confirmando, setConfirmando] = useState<Confirmacion | null>(null);
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  const [lote, setLote] = useState<{ trabajando: boolean; mensaje: Mensaje | null }>({ trabajando: false, mensaje: null });
  const [confirmandoBajaLote, setConfirmandoBajaLote] = useState(false);

  const cuentaVistas = useMemo(() => contarVistas(propiedades), [propiedades]);
  const cuentaLineas = useMemo(() => contarLineas(propiedades, filtros.vista), [propiedades, filtros.vista]);
  const cuentaTipos = useMemo(() => contarTipos(propiedades, filtros.vista), [propiedades, filtros.vista]);
  const comunas = useMemo(() => comunasEnVista(propiedades, filtros.vista), [propiedades, filtros.vista]);
  const visibles = useMemo(() => filtrarInventario(propiedades, filtros, visitas) as FilaPropiedad[], [propiedades, filtros, visitas]);
  const visitasSemana = useMemo(() => Object.values(visitas).reduce((suma, v) => suma + v.semana, 0), [visitas]);
  const hayFiltros = hayFiltrosInventario(filtros);
  // Una comuna que llegó por la URL y no está en la vista igual tiene que verse elegida en el selector.
  const opcionesComuna = filtros.comuna && !comunas.some((c) => c.comuna === filtros.comuna) ? [...comunas, { comuna: filtros.comuna, cuenta: 0 }] : comunas;

  // Los filtros viven en la URL, así volver desde «Editar» deja el tablero como estaba.
  useEffect(() => {
    const query = filtrosInventarioAUrl(filtros);
    const destino = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    if (destino !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, '', destino);
  }, [filtros]);

  function cambiarFiltros(cambio: Partial<FiltrosInventario>) {
    setFiltros((f) => ({ ...f, ...cambio }));
    setSeleccion(new Set());
    setConfirmandoBajaLote(false);
    setLote((l) => ({ ...l, mensaje: null }));
  }

  /** Limpia los filtros, pero se queda en la vista: la vista es la pestaña, no un filtro. */
  const limpiarFiltros = () => cambiarFiltros({ ...filtrosInventarioVacios, vista: filtros.vista });

  async function accion(id: number, hacer: () => Promise<Resultado>, exito: string) {
    setConfirmando(null);
    setOcupadas((s) => new Set(s).add(id));
    setMensajes(({ [id]: _, ...resto }) => resto);
    const r = await hacer();
    setMensajes((m) => ({ ...m, [id]: r.ok ? { tipo: 'ok', texto: exito } : { tipo: 'error', texto: r.error } }));
    setOcupadas((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
    if (r.ok) router.refresh();
  }

  function alternar(id: number) {
    setSeleccion((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  const todasMarcadas = visibles.length > 0 && visibles.every((p) => seleccion.has(p.id));
  const elegidas = visibles.filter((p) => seleccion.has(p.id));
  const porPublicar = elegidas.filter((p) => p.bajaEn || p.estado !== 'PUBLICADA');
  const porDespublicar = elegidas.filter((p) => !p.bajaEn && p.estado === 'PUBLICADA');
  const porDestacar = elegidas.filter((p) => !p.bajaEn && !p.destacada);
  const porQuitarDestacada = elegidas.filter((p) => !p.bajaEn && p.destacada);
  const porDarDeBaja = elegidas.filter((p) => !p.bajaEn);

  async function enLote(lista: FilaPropiedad[], hacer: (p: FilaPropiedad) => Promise<Resultado>, verbo: string) {
    setConfirmandoBajaLote(false);
    setLote({ trabajando: true, mensaje: null });
    const errores: string[] = [];
    // De a una: son pocas y así un error no deja a medias las que siguen.
    for (const p of lista) {
      const r = await hacer(p);
      if (!r.ok) errores.push(`${tituloPropiedad(p)} (#${p.id}): ${r.error}`);
    }
    const bien = lista.length - errores.length;
    setLote({
      trabajando: false,
      mensaje: errores.length
        ? { tipo: 'error', texto: `${bien} de ${lista.length} ${verbo}. No se pudo con: ${errores.join(' · ')}` }
        : { tipo: 'ok', texto: `${bien} ${bien === 1 ? 'propiedad' : 'propiedades'} ${verbo}.` },
    });
    setSeleccion(new Set());
    router.refresh();
  }

  function alternarSeleccion(n: Set<number>) {
    setSeleccion(n);
    if (n.size === 0) setConfirmandoBajaLote(false);
  }

  return (
    <div className="inventario">
      <div className="panel__cabecera">
        <h1 className="panel__title">Propiedades</h1>
        <Link className="button button--primary button--sm" href="/panel/propiedades/nueva">
          Nueva propiedad
        </Link>
      </div>
      <p className="inventario__resumen">
        {formatNumero(cuentaVistas.publicadas)} en el sitio · {formatNumero(visitasSemana)} visitas a las fichas en los últimos 7 días.
        Lo publicado se ve en el sitio en menos de un minuto.
      </p>

      <div className="inventario__cifras" role="group" aria-label="Ver por estado">
        {vistas.map((v) => (
          <button
            key={v.value}
            type="button"
            className={[
              'inventario__cifra',
              filtros.vista === v.value ? 'inventario__cifra--activa' : '',
              v.value === 'completar' && cuentaVistas.completar > 0 ? 'inventario__cifra--alerta' : '',
            ].join(' ')}
            aria-pressed={filtros.vista === v.value}
            onClick={() => cambiarFiltros({ vista: v.value })}
          >
            <span className="inventario__cifra-numero">{formatNumero(cuentaVistas[v.value])}</span>
            <span className="inventario__cifra-label">{v.label}</span>
          </button>
        ))}
      </div>

      <div className="inventario__barra">
        <div className="inventario__chips" role="group" aria-label="Línea de trabajo">
          <button
            type="button"
            className={`inventario__chip${filtros.linea === '' ? ' inventario__chip--activo' : ''}`}
            aria-pressed={filtros.linea === ''}
            onClick={() => cambiarFiltros({ linea: '' })}
          >
            Todas las líneas
          </button>
          {condiciones.map((c) => (
            <button
              key={c}
              type="button"
              className={`inventario__chip${filtros.linea === c ? ' inventario__chip--activo' : ''}`}
              aria-pressed={filtros.linea === c}
              onClick={() => cambiarFiltros({ linea: c })}
            >
              {segmentos[c].label} <span className="inventario__chip-cuenta">{cuentaLineas[c]}</span>
            </button>
          ))}
        </div>
        <label className="inventario__control inventario__control--buscar">
          <span className="visually-hidden">Buscar</span>
          <input
            className="field__control"
            type="search"
            placeholder="Buscar por título, comuna o #id"
            value={filtros.q}
            onChange={(e) => cambiarFiltros({ q: e.target.value })}
          />
        </label>
      </div>

      <div className="inventario__filtros" role="group" aria-label="Filtros">
        <div className="inventario__controles">
          <label className="inventario__control">
            <span className="inventario__control-label">Tipo</span>
            <select
              className="field__control"
              value={filtros.tipo}
              onChange={(e) => cambiarFiltros({ tipo: e.target.value as FiltrosInventario['tipo'] })}
            >
              <option value="">Todos</option>
              {tipos.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label} ({cuentaTipos[t.value]})
                </option>
              ))}
            </select>
          </label>
          <label className="inventario__control">
            <span className="inventario__control-label">Comuna</span>
            <select className="field__control" value={filtros.comuna} onChange={(e) => cambiarFiltros({ comuna: e.target.value })}>
              <option value="">Todas</option>
              {opcionesComuna.map((c) => (
                <option key={c.comuna} value={c.comuna}>
                  {c.comuna} ({c.cuenta})
                </option>
              ))}
            </select>
          </label>
          <label className="inventario__control">
            <span className="inventario__control-label">Dormitorios</span>
            <select className="field__control" value={filtros.dormitorios} onChange={(e) => cambiarFiltros({ dormitorios: e.target.value })}>
              <option value="">Indiferente</option>
              {minimosDormitorios.map((n) => (
                <option key={n} value={n}>
                  {n} o más
                </option>
              ))}
            </select>
          </label>
          <label className="inventario__control">
            <span className="inventario__control-label">Baños</span>
            <select className="field__control" value={filtros.banos} onChange={(e) => cambiarFiltros({ banos: e.target.value })}>
              <option value="">Indiferente</option>
              {minimosBanos.map((n) => (
                <option key={n} value={n}>
                  {n} o más
                </option>
              ))}
            </select>
          </label>
          <label className="inventario__control">
            <span className="inventario__control-label">Operación</span>
            <select
              className="field__control"
              value={filtros.operacion}
              onChange={(e) => cambiarFiltros({ operacion: e.target.value as FiltrosInventario['operacion'] })}
            >
              <option value="">Venta y arriendo</option>
              <option value="venta">Venta</option>
              <option value="arriendo">Arriendo</option>
            </select>
          </label>
          <label className="inventario__control">
            <span className="inventario__control-label">Ordenar</span>
            <select
              className="field__control"
              value={filtros.orden}
              onChange={(e) => cambiarFiltros({ orden: e.target.value as FiltrosInventario['orden'] })}
            >
              {ordenes.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={`inventario__chip inventario__chip--destacadas${filtros.destacadas ? ' inventario__chip--activo' : ''}`}
            aria-pressed={filtros.destacadas}
            onClick={() => cambiarFiltros({ destacadas: !filtros.destacadas })}
          >
            <span aria-hidden="true">{filtros.destacadas ? '★' : '☆'}</span> Solo destacadas
          </button>
        </div>
        <p className="inventario__conteo" role="status">
          {formatNumero(visibles.length)} {visibles.length === 1 ? 'propiedad' : 'propiedades'}
          {hayFiltros ? (
            <>
              {' '}
              de {formatNumero(cuentaVistas[filtros.vista])}
              <button type="button" className="panel__accion inventario__limpiar" onClick={limpiarFiltros}>
                Limpiar filtros
              </button>
            </>
          ) : null}
        </p>
      </div>

      {lote.mensaje ? (
        <p className={`inventario__mensaje inventario__mensaje--${lote.mensaje.tipo}`} role={lote.mensaje.tipo === 'error' ? 'alert' : 'status'}>
          {lote.mensaje.texto}
        </p>
      ) : null}

      {visibles.length === 0 ? (
        <div className="inventario__vacio">
          <p>
            {propiedades.length === 0
              ? 'Todavía no hay propiedades cargadas.'
              : hayFiltros
                ? 'Ninguna propiedad calza con estos filtros.'
                : vacioPorVista[filtros.vista]}
          </p>
          <div className="inventario__vacio-acciones">
            {hayFiltros ? (
              <button type="button" className="button button--outline button--sm" onClick={limpiarFiltros}>
                Limpiar filtros
              </button>
            ) : null}
            {hayFiltros || filtros.vista !== 'activas' ? (
              <button type="button" className="panel__accion" onClick={() => cambiarFiltros(filtrosInventarioVacios)}>
                Ver todas las activas
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <>
          {/* Seleccionar y actuar en lote van en la misma franja, de alto fijo: marcar una fila no mueve la lista. */}
          <div className={`inventario__seleccion${seleccion.size > 0 ? ' inventario__seleccion--activa' : ''}`}>
            <label className="inventario__marcar-todas">
              <input
                type="checkbox"
                checked={todasMarcadas}
                onChange={() => alternarSeleccion(todasMarcadas ? new Set() : new Set(visibles.map((p) => p.id)))}
              />
              {seleccion.size > 0
                ? `${seleccion.size} ${seleccion.size === 1 ? 'seleccionada' : 'seleccionadas'}`
                : `Seleccionar las ${visibles.length} que se ven`}
            </label>
            {seleccion.size > 0 && confirmandoBajaLote ? (
              <Confirmar
                texto={`¿Dar de baja ${porDarDeBaja.length}? Salen del sitio; se guardan con sus fotos.`}
                boton="Dar de baja"
                ocupada={lote.trabajando}
                onSi={() => enLote(porDarDeBaja, (p) => marcarBaja(p.id, true), 'dadas de baja')}
                onNo={() => setConfirmandoBajaLote(false)}
              />
            ) : seleccion.size > 0 ? (
              <>
                <button
                  type="button"
                  className="button button--primary button--sm"
                  disabled={lote.trabajando || porPublicar.length === 0}
                  onClick={() => enLote(porPublicar, (p) => (p.bajaEn ? reactivarYPublicar(p.id) : publicar(p.id)), 'publicadas')}
                >
                  Publicar{porPublicar.length ? ` ${porPublicar.length}` : ''}
                </button>
                <button
                  type="button"
                  className="button button--outline button--sm"
                  disabled={lote.trabajando || porDespublicar.length === 0}
                  onClick={() => enLote(porDespublicar, (p) => despublicar(p.id), 'pasadas a borrador')}
                >
                  Pasar a borrador{porDespublicar.length ? ` ${porDespublicar.length}` : ''}
                </button>
                <button
                  type="button"
                  className="button button--outline button--sm"
                  disabled={lote.trabajando || porDestacar.length === 0}
                  onClick={() => enLote(porDestacar, (p) => destacar(p.id, true), 'destacadas')}
                >
                  Destacar{porDestacar.length ? ` ${porDestacar.length}` : ''}
                </button>
                <button
                  type="button"
                  className="button button--outline button--sm"
                  disabled={lote.trabajando || porQuitarDestacada.length === 0}
                  onClick={() => enLote(porQuitarDestacada, (p) => destacar(p.id, false), 'sin destacar')}
                >
                  Quitar destacada{porQuitarDestacada.length ? ` ${porQuitarDestacada.length}` : ''}
                </button>
                <button
                  type="button"
                  className="panel__accion inventario__accion-peligro"
                  disabled={lote.trabajando || porDarDeBaja.length === 0}
                  onClick={() => setConfirmandoBajaLote(true)}
                >
                  Dar de baja{porDarDeBaja.length ? ` ${porDarDeBaja.length}` : ''}
                </button>
                <button type="button" className="panel__accion" disabled={lote.trabajando} onClick={() => alternarSeleccion(new Set())}>
                  Quitar la selección
                </button>
              </>
            ) : null}
            {lote.trabajando ? <span className="inventario__lote-estado">Trabajando…</span> : null}
          </div>
          <ul className="inventario__lista">
            {visibles.map((p) => (
              <Fila
                key={p.id}
                p={p}
                visitas={visitas[p.id]}
                admin={admin}
                ocupada={ocupadas.has(p.id) || lote.trabajando}
                elegida={seleccion.has(p.id)}
                mensaje={mensajes[p.id]}
                confirmando={confirmando?.id === p.id ? confirmando.accion : null}
                onElegir={() => alternar(p.id)}
                onConfirmar={(a) => {
                  setMensajes(({ [p.id]: _, ...resto }) => resto);
                  setConfirmando(a ? { id: p.id, accion: a } : null);
                }}
                onPublicar={() => accion(p.id, () => publicar(p.id), 'Publicada. Se ve en el sitio en menos de un minuto.')}
                onDespublicar={() => accion(p.id, () => despublicar(p.id), 'Pasó a borrador: ya no se ve en el sitio.')}
                onReactivarYPublicar={() => accion(p.id, () => reactivarYPublicar(p.id), 'Reactivada y publicada.')}
                onReactivar={() => accion(p.id, () => marcarBaja(p.id, false), 'Reactivada como borrador.')}
                onDestacar={() =>
                  accion(
                    p.id,
                    () => destacar(p.id, !p.destacada),
                    p.destacada ? 'Ya no está destacada.' : 'Destacada: va primero en la portada y en el listado.',
                  )
                }
                onBaja={() => accion(p.id, () => marcarBaja(p.id, true), 'Dada de baja. Sigue guardada con sus fotos.')}
                onEliminar={() =>
                  accion(p.id, () => pedir(`/api/panel/propiedades/${p.id}?definitivo=1`, { method: 'DELETE' }), 'Eliminada definitivamente.')
                }
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

type FilaProps = {
  p: FilaPropiedad;
  visitas: Visitas | undefined;
  admin: boolean;
  ocupada: boolean;
  elegida: boolean;
  mensaje: Mensaje | undefined;
  confirmando: Confirmacion['accion'] | null;
  onElegir: () => void;
  onConfirmar: (accion: Confirmacion['accion'] | null) => void;
  onPublicar: () => void;
  onDespublicar: () => void;
  onReactivarYPublicar: () => void;
  onReactivar: () => void;
  onDestacar: () => void;
  onBaja: () => void;
  onEliminar: () => void;
};

function Fila({ p, visitas, admin, ocupada, elegida, mensaje, confirmando, ...on }: FilaProps) {
  const titulo = tituloPropiedad(p);
  const portada = p.imagenes?.[0];
  const pendientes = pendientesDe(p);
  const publicada = !p.bajaEn && p.estado === 'PUBLICADA';
  const editar = `/panel/propiedades/${p.id}`;
  const estado = p.bajaEn ? 'baja' : publicada ? 'publicada' : 'borrador';

  return (
    <li className={`inventario__fila${publicada ? '' : ' inventario__fila--inactiva'}${elegida ? ' inventario__fila--elegida' : ''}`}>
      <input className="inventario__check" type="checkbox" checked={elegida} onChange={on.onElegir} aria-label={`Seleccionar ${titulo}`} />

      <Link className="inventario__foto" href={editar} tabIndex={-1} aria-hidden="true">
        {portada ? (
          // Miniatura reducida desde /fotos: 160 px cubre el hueco en pantallas densas.
          // eslint-disable-next-line @next/next/no-img-element
          <img className="inventario__foto-img" src={`${portada}?w=160`} alt="" loading="lazy" />
        ) : (
          <span className="inventario__foto-vacia">Sin fotos</span>
        )}
      </Link>

      <div className="inventario__info">
        <p className="inventario__titulo">
          {p.bajaEn ? null : (
            <button
              type="button"
              className={`inventario__estrella${p.destacada ? ' inventario__estrella--activa' : ''}`}
              aria-pressed={p.destacada}
              aria-label={p.destacada ? `Quitar de destacadas: ${titulo}` : `Destacar: ${titulo}`}
              title={p.destacada ? 'Destacada. Clic para quitarla.' : 'Destacar en la portada y el listado'}
              disabled={ocupada}
              onClick={on.onDestacar}
            >
              {p.destacada ? '★' : '☆'}
            </button>
          )}
          <Link href={editar}>{titulo}</Link>
        </p>
        <p className="inventario__meta">
          #{p.id} · {p.operacion === 'venta' ? 'Venta' : 'Arriendo'} · {segmentos[p.condicion].label} · {p.comuna}
        </p>
        {pendientes.length > 0 && !p.bajaEn ? (
          <ul className="inventario__pendientes">
            {pendientes.map((falta) => (
              <li key={falta}>
                <Link className="inventario__pendiente" href={editar}>
                  {textoPendiente[falta]}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {mensaje ? (
          <p className={`inventario__mensaje inventario__mensaje--${mensaje.tipo}`} role={mensaje.tipo === 'error' ? 'alert' : 'status'}>
            {mensaje.texto}
          </p>
        ) : null}
      </div>

      <div className="inventario__numeros">
        <span className="inventario__precio">{formatPrecio(p.precio)}</span>
        <span className="inventario__dato">
          {p.fotosTotal} {p.fotosTotal === 1 ? 'foto' : 'fotos'} · {formatNumero(visitas?.total ?? 0)} visitas
        </span>
        <span className="inventario__dato">{formatNumero(visitas?.semana ?? 0)} en 7 días</span>
      </div>

      <div className="inventario__estado">
        <span className={`inventario__pill inventario__pill--${estado}`}>
          {estado === 'baja' ? 'De baja' : estado === 'publicada' ? 'Publicada' : 'Borrador'}
        </span>
        {p.bajaTexto ? <span className="inventario__dato">desde {p.bajaTexto}</span> : null}
      </div>

      <div className="inventario__acciones">
        {confirmando === 'baja' ? (
          <Confirmar texto="¿Dar de baja? Sale del sitio; se guarda con sus fotos." boton="Dar de baja" ocupada={ocupada} onSi={on.onBaja} onNo={() => on.onConfirmar(null)} />
        ) : confirmando === 'eliminar' ? (
          <Confirmar texto="Se borra con sus fotos, sin vuelta." boton="Eliminar" ocupada={ocupada} onSi={on.onEliminar} onNo={() => on.onConfirmar(null)} />
        ) : (
          <>
            {p.bajaEn ? (
              <button type="button" className="button button--primary button--sm" disabled={ocupada} onClick={on.onReactivarYPublicar}>
                Reactivar y publicar
              </button>
            ) : publicada ? (
              <button type="button" className="button button--outline button--sm" disabled={ocupada} onClick={on.onDespublicar}>
                Despublicar
              </button>
            ) : (
              <button type="button" className="button button--primary button--sm" disabled={ocupada} onClick={on.onPublicar}>
                Publicar
              </button>
            )}
            <Link className="inventario__boton" href={editar}>
              Editar
            </Link>
            {publicada ? (
              <Link className="inventario__boton" href={`/propiedades/${p.slug}`} target="_blank" rel="noopener noreferrer">
                Ver<span className="visually-hidden"> en el sitio (se abre en otra pestaña)</span>
              </Link>
            ) : null}
            <MenuMas>
              {p.bajaEn ? null : (
                <Link className="inventario__menu-item" href={`${editar}/seguimiento`}>
                  Seguimiento
                </Link>
              )}
              {!p.bajaEn && p.condicion === 'nuevo' && p.operacion === 'venta' ? (
                <Link className="inventario__menu-item" href={`${editar}/unidades`}>
                  Unidades
                </Link>
              ) : null}
              {p.bajaEn ? null : (
                <>
                  <Link className="inventario__menu-item" href={`${editar}/ficha`}>
                    Ficha técnico-legal
                  </Link>
                  <Link className="inventario__menu-item" href={`${editar}/ficha/comercial`}>
                    Ficha comercial
                  </Link>
                  <button type="button" className="inventario__menu-item" disabled={ocupada} onClick={on.onDestacar}>
                    {p.destacada ? 'Quitar de destacadas' : 'Destacar'}
                  </button>
                </>
              )}
              {p.bajaEn ? (
                <>
                  <button type="button" className="inventario__menu-item" disabled={ocupada} onClick={on.onReactivar}>
                    Reactivar como borrador
                  </button>
                  {admin ? (
                    <button type="button" className="inventario__menu-item inventario__menu-item--peligro" disabled={ocupada} onClick={() => on.onConfirmar('eliminar')}>
                      Eliminar definitivamente
                    </button>
                  ) : null}
                </>
              ) : (
                <button type="button" className="inventario__menu-item inventario__menu-item--peligro" disabled={ocupada} onClick={() => on.onConfirmar('baja')}>
                  Dar de baja
                </button>
              )}
            </MenuMas>
          </>
        )}
      </div>
    </li>
  );
}

function Confirmar({ texto, boton, ocupada, onSi, onNo }: { texto: string; boton: string; ocupada: boolean; onSi: () => void; onNo: () => void }) {
  return (
    <span className="inventario__confirmar" role="group" aria-label={texto}>
      <span className="inventario__confirmar-texto">{texto}</span>
      <button type="button" className="button button--primary button--sm" disabled={ocupada} onClick={onSi}>
        {boton}
      </button>
      <button type="button" className="panel__accion" onClick={onNo}>
        Cancelar
      </button>
    </span>
  );
}

/** El resto de las acciones de una fila, en un menú que se cierra al elegir, al hacer clic fuera o con Escape. */
function MenuMas({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [abierto, setAbierto] = useState(false);

  // Escucha el documento solo mientras el menú está abierto: hay uno por fila.
  useEffect(() => {
    const menu = ref.current;
    if (!abierto || !menu) return;
    const cerrarFuera = (e: MouseEvent) => {
      if (!menu.contains(e.target as Node)) menu.open = false;
    };
    const cerrarEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      menu.open = false;
      menu.querySelector('summary')?.focus();
    };
    document.addEventListener('click', cerrarFuera);
    document.addEventListener('keydown', cerrarEscape);
    return () => {
      document.removeEventListener('click', cerrarFuera);
      document.removeEventListener('keydown', cerrarEscape);
    };
  }, [abierto]);

  return (
    <details className="inventario__mas" ref={ref} onToggle={(e) => setAbierto(e.currentTarget.open)}>
      <summary className="inventario__mas-boton">
        Más<span className="visually-hidden"> acciones</span>
      </summary>
      <div
        className="inventario__menu"
        onClick={(e) => {
          if (ref.current && (e.target as HTMLElement).closest('.inventario__menu-item')) ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
