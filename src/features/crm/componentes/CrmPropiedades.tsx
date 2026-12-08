'use client';

import Link from 'next/link';
import { useId, useMemo, useRef, useState } from 'react';
import { segmentos, type Condicion } from '@/data/properties';
import { formatNumero } from '@/lib/format';
import { normalizarBusqueda } from '@/lib/texto';

export type FilaPropiedadCrm = {
  id: number;
  titulo: string;
  referencia: string;
  ubicacion: string;
  segmento: Condicion;
  publicada: boolean;
  activos: number;
  interesados: number;
  llamadas: number;
  visitas: number;
  visitasWeb: number;
  visitasSemana: number;
  ultimo: { tipo: string; equipo: string; interesado: string; cuando: string } | null;
};

const FILTROS_INICIALES = { busqueda: '', segmento: '', publicacion: '', interesados: '' };

export function CrmPropiedades({ propiedades }: { propiedades: FilaPropiedadCrm[] }) {
  const id = useId();
  const campoBusqueda = useRef<HTMLInputElement>(null);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const fichas = useMemo(() => propiedades.map((p) => ({
    p,
    indice: normalizarBusqueda(`${p.titulo} ${p.ubicacion} ${p.referencia} #${p.id}`),
  })), [propiedades]);
  const palabras = normalizarBusqueda(filtros.busqueda).trim().split(/\s+/).filter(Boolean);
  const filtrando = Boolean(palabras.length || filtros.segmento || filtros.publicacion || filtros.interesados);
  const resultados = fichas.filter(({ p, indice }) => {
    if (filtros.segmento && p.segmento !== filtros.segmento) return false;
    if (filtros.publicacion && p.publicada !== (filtros.publicacion === 'publicada')) return false;
    if (filtros.interesados && (p.activos > 0) !== (filtros.interesados === 'activos')) return false;
    return palabras.every((palabra) => indice.includes(palabra));
  });

  function cambiarFiltro(campo: keyof typeof FILTROS_INICIALES, valor: string) {
    setFiltros((actuales) => ({ ...actuales, [campo]: valor }));
  }

  function limpiarFiltros() {
    setFiltros(FILTROS_INICIALES);
    campoBusqueda.current?.focus();
  }

  if (propiedades.length === 0) return <p className="crm-propiedades__vacio">Todavía no hay propiedades cargadas.</p>;

  return (
    <>
      <section className="crm-propiedades__filtros" aria-label="Filtros de propiedades">
        <div className="field">
          <label className="field__label" htmlFor={`${id}-busqueda`}>Buscar propiedad</label>
          <input
            className="field__control"
            id={`${id}-busqueda`}
            ref={campoBusqueda}
            type="search"
            placeholder="Título, comuna o referencia"
            value={filtros.busqueda}
            onChange={(e) => cambiarFiltro('busqueda', e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-segmento`}>Segmento</label>
          <select
            className="field__control field__control--select"
            id={`${id}-segmento`}
            value={filtros.segmento}
            onChange={(e) => cambiarFiltro('segmento', e.target.value)}
          >
            <option value="">Todos los segmentos</option>
            {Object.entries(segmentos).map(([valor, { label }]) => <option key={valor} value={valor}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-publicacion`}>Publicación</label>
          <select
            className="field__control field__control--select"
            id={`${id}-publicacion`}
            value={filtros.publicacion}
            onChange={(e) => cambiarFiltro('publicacion', e.target.value)}
          >
            <option value="">Todos los estados</option>
            <option value="publicada">Publicadas</option>
            <option value="borrador">Borradores</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor={`${id}-interesados`}>Interesados</label>
          <select
            className="field__control field__control--select"
            id={`${id}-interesados`}
            value={filtros.interesados}
            onChange={(e) => cambiarFiltro('interesados', e.target.value)}
          >
            <option value="">Todas las propiedades</option>
            <option value="activos">Con interesados activos</option>
            <option value="sin_activos">Sin interesados activos</option>
          </select>
        </div>
      </section>

      <div className="crm-propiedades__resultados">
        <p role="status">
          <strong>{formatNumero(resultados.length)} de {formatNumero(propiedades.length)}</strong>
          {propiedades.length === 1 ? ' propiedad' : ' propiedades'}
        </p>
        {filtrando ? (
          <button className="button button--outline button--sm" type="button" onClick={limpiarFiltros}>
            Limpiar filtros
          </button>
        ) : null}
      </div>

      {resultados.length === 0 ? (
        <p className="crm-propiedades__vacio">Ninguna propiedad coincide con estos filtros.</p>
      ) : (
        <ul className="crm-propiedades__lista" role="list">
          {resultados.map(({ p }) => (
            <li className="crm-propiedades__tarjeta" key={p.id}>
              <div className="crm-propiedades__cabecera">
                <div>
                  <p className="crm-propiedades__etiqueta">{segmentos[p.segmento].label}</p>
                  <h2>{p.titulo}</h2>
                  {p.ubicacion && p.titulo !== p.ubicacion ? <p className="crm-propiedades__ubicacion">{p.ubicacion}</p> : null}
                </div>
                <span className="crm-propiedades__estado" data-publicada={p.publicada}>
                  {p.publicada ? 'Publicada' : 'Borrador'}
                </span>
              </div>

              <dl className="crm-propiedades__metricas">
                <div>
                  <dt>Interesados activos</dt>
                  <dd>{formatNumero(p.activos)} <span>de {formatNumero(p.interesados)}</span></dd>
                </div>
                <div>
                  <dt>Visitas web</dt>
                  <dd>{formatNumero(p.visitasWeb)} <span>· {formatNumero(p.visitasSemana)} en 7 días</span></dd>
                </div>
                <div>
                  <dt>Llamadas</dt>
                  <dd>{formatNumero(p.llamadas)}</dd>
                </div>
                <div>
                  <dt>Visitas físicas</dt>
                  <dd>{formatNumero(p.visitas)}</dd>
                </div>
              </dl>

              <div className="crm-propiedades__pie">
                <div className="crm-propiedades__contacto">
                  <p className="crm-propiedades__etiqueta">Último contacto</p>
                  {p.ultimo ? (
                    <>
                      <p>{p.ultimo.tipo} · {p.ultimo.equipo} con {p.ultimo.interesado}</p>
                      <p className="crm-propiedades__ubicacion">{p.ultimo.cuando}</p>
                    </>
                  ) : <p className="crm-propiedades__ubicacion">Sin contactos registrados</p>}
                </div>
                <Link
                  className="button button--outline button--sm"
                  href={`/panel/propiedades/${p.id}/seguimiento`}
                  aria-label={`Ver seguimiento de ${p.titulo}`}
                  prefetch={false}
                >
                  Ver seguimiento
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
