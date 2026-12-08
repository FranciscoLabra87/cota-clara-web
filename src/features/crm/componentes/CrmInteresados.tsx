'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { Icon } from '@/components/Icon';
import { formatNumero } from '@/lib/format';
import { normalizarBusqueda } from '@/lib/texto';
import type { HistorialFicha, InteresadoFila } from '../filas';
import { filtrarInteresados, opcionesDeFiltros, type ClaveFiltro, type PropiedadCrm } from '../filtros';
import { nombreCanal, nombreEtapa, nombrePlazo, nombreRenta, VALORACIONES } from '../modelo';
import { CrmSemaforo } from './CrmControles';
import { CrmFicha } from './CrmFicha';

type Props = {
  interesados: InteresadoFila[];
  propiedades: PropiedadCrm[];
  parametrosIniciales: Record<string, string | string[] | undefined>;
  usuarioId: number;
  esAdmin: boolean;
};

type Carga = { id: number; revision: number; historial?: HistorialFicha; error?: string };

const POR_TANDA = 12;
function cambiarParametros(cambios: Partial<Record<ClaveFiltro | 'orden', string>>) {
  const url = new URL(window.location.href);
  for (const [clave, valor] of Object.entries(cambios)) {
    if (valor) url.searchParams.set(clave, valor);
    else url.searchParams.delete(clave);
  }
  if (url.href !== window.location.href) window.history.pushState(null, '', url);
}

export function CrmInteresados({ interesados, propiedades, parametrosIniciales, usuarioId, esAdmin }: Props) {
  const parametrosActuales = useSearchParams();
  const id = useId();
  const [hidratado, setHidratado] = useState(false);
  const [texto, setTexto] = useState('');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [abierto, setAbierto] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [carga, setCarga] = useState<Carga | null>(null);

  const propiedadesPorId = new Map(propiedades.map((p) => [p.id, p]));
  const actual = interesados.find((i) => i.id === abierto) ?? null;
  const actualId = actual?.id;
  const ficha = carga?.id === actualId && carga?.revision === revision ? carga : null;

  // Al volver de una navegación, la URL puede cambiar antes de terminar de hidratar la página.
  useEffect(() => setHidratado(true), []);

  useEffect(() => {
    if (actualId === undefined) return;
    const controller = new AbortController();

    async function cargar(id: number) {
      try {
        const respuesta = await fetch(`/api/panel/crm/interesados/${id}/ficha`, { signal: controller.signal });
        const datos = await respuesta.json() as HistorialFicha & { error?: string };
        if (controller.signal.aborted) return;
        if (!respuesta.ok) {
          setCarga({ id, revision, error: datos.error ?? 'No pudimos cargar el seguimiento.' });
          return;
        }
        setCarga({ id, revision, historial: datos });
      } catch {
        if (!controller.signal.aborted) setCarga({ id, revision, error: 'No pudimos cargar el seguimiento.' });
      }
    }

    void cargar(actualId);
    return () => controller.abort();
  }, [actualId, revision]);

  const parametro = (clave: ClaveFiltro | 'orden') => {
    if (hidratado) return parametrosActuales.get(clave);
    const valor = parametrosIniciales[clave];
    return Array.isArray(valor) ? valor[0] : valor;
  };
  const filtros = opcionesDeFiltros(interesados, propiedades, parametro);
  const activos = filtros.flatMap(({ clave, etiqueta, seleccion }) => seleccion ? [{ clave, etiqueta, ...seleccion }] : []);
  const busqueda = normalizarBusqueda(texto.trim());
  const orden = parametro('orden') === 'nombre' ? 'nombre' : '';
  const filtrados = filtrarInteresados(interesados, propiedadesPorId, { activos, busqueda, orden });

  const hayFiltros = activos.length > 0 || Boolean(texto);
  const claveResultados = JSON.stringify([busqueda, orden, activos.map(({ clave, value }) => [clave, value])]);

  function limpiar() {
    setTexto('');
    cambiarParametros(Object.fromEntries(filtros.map(({ clave }) => [clave, ''])));
  }

  return (
    <div className="crm-interesados">
      <div className="crm-interesados__barra">
        <label className="crm-interesados__buscar">
          <span className="visually-hidden">Buscar interesados</span>
          <Icon name="search" />
          <input
            className="field__control"
            type="search"
            placeholder="Buscar por nombre, teléfono, correo o sector"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
        </label>
        <button
          className="button button--outline button--sm crm-interesados__alternar-filtros"
          type="button"
          aria-expanded={mostrarFiltros}
          aria-controls={`${id}-filtros`}
          onClick={() => setMostrarFiltros((mostrar) => !mostrar)}
        >
          <Icon name="filter" />
          Filtros{activos.length > 0 ? ` (${activos.length})` : ''}
        </button>
      </div>

      <aside
        className="crm-interesados__filtros"
        id={`${id}-filtros`}
        aria-labelledby={`${id}-titulo-filtros`}
        data-expandido={mostrarFiltros}
      >
        <h2 className="crm-interesados__titulo-filtros" id={`${id}-titulo-filtros`}>Filtros</h2>
        {filtros.map(({ clave, etiqueta, todos, opciones, seleccion }) => (
          <div className="field" key={clave}>
            <label className="field__label" htmlFor={`${id}-${clave}`}>{etiqueta}</label>
            <select
              className="field__control field__control--select"
              id={`${id}-${clave}`}
              value={seleccion?.value ?? ''}
              onChange={(e) => cambiarParametros({ [clave]: e.target.value })}
            >
              <option value="">{todos}</option>
              {opciones.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
            </select>
          </div>
        ))}
      </aside>

      <section className="crm-interesados__resultados" aria-label="Resultados de interesados">
        <div className="crm-interesados__resultados-cabecera">
          <div className="crm-interesados__resultados-resumen">
            <p className="crm-interesados__resultado" role="status">
              {filtrados.length === 1 ? '1 interesado' : `${formatNumero(filtrados.length)} interesados`}
              {filtrados.length !== interesados.length ? ` de ${formatNumero(interesados.length)}` : ''}
            </p>
            {hayFiltros && <button type="button" className="panel__accion" onClick={limpiar}>Limpiar filtros</button>}
          </div>
          <div className="crm-interesados__orden">
            <label className="visually-hidden" htmlFor={`${id}-orden`}>Ordenar interesados</label>
            <select className="field__control field__control--select" id={`${id}-orden`} value={orden} onChange={(e) => cambiarParametros({ orden: e.target.value })}>
              <option value="">Actividad reciente</option>
              <option value="nombre">Nombre A–Z</option>
            </select>
          </div>
        </div>
        {activos.length > 0 && (
          <ul className="crm-interesados__seleccion" aria-label="Filtros aplicados">
            {activos.map(({ clave, etiqueta, label }) => (
              <li key={clave}>
                <button
                  type="button"
                  className="crm-interesados__filtro-activo"
                  aria-label={`Quitar filtro ${etiqueta} · ${label}`}
                  onClick={() => cambiarParametros({ [clave]: '' })}
                >
                  {label}<Icon name="close" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {filtrados.length === 0 ? (
          <div className="crm-interesados__vacio">
            <Icon name="search" />
            <p>{interesados.length ? 'No hay interesados con estos filtros.' : 'Todavía no hay interesados registrados.'}</p>
          </div>
        ) : (
          <CrmResultados
            key={claveResultados}
            interesados={filtrados}
            propiedades={propiedadesPorId}
            abrir={(interesadoId) => {
              setAbierto(interesadoId);
              setRevision((n) => n + 1);
            }}
          />
        )}
      </section>
      <CrmFicha
        interesado={actual}
        propiedadTitulo={actual ? propiedadesPorId.get(actual.propiedadId)?.titulo : undefined}
        actividades={ficha?.historial?.actividades ?? []}
        tareas={ficha?.historial?.tareas ?? []}
        cargandoHistorial={Boolean(actual && !ficha)}
        errorHistorial={ficha?.error}
        usuarioId={usuarioId}
        esAdmin={esAdmin}
        onClose={() => setAbierto(null)}
        onCambio={() => setRevision((n) => n + 1)}
      />
    </div>
  );
}

function CrmResultados({ interesados, propiedades, abrir }: {
  interesados: InteresadoFila[];
  propiedades: Map<number, PropiedadCrm>;
  abrir: (id: number) => void;
}) {
  const [visibles, setVisibles] = useState(POR_TANDA);

  return (
    <>
      <ul className="crm-interesados__lista">
        {interesados.slice(0, visibles).map((i) => {
          const valoracion = VALORACIONES.find((v) => v.value === i.valoracion && v.value !== 'sin_valorar');
          const propiedad = propiedades.get(i.propiedadId);

          return (
            <li className="crm-interesados__tarjeta" key={i.id}>
              <div className="crm-interesados__tarjeta-cabecera">
                <h2 className="crm-interesados__nombre">{i.nombre}</h2>
                {valoracion && <span className="crm-interesados__carita" role="img" aria-label={valoracion.label} title={valoracion.label}>{valoracion.emoji}</span>}
              </div>
              <div className="crm-interesados__interes">
                <span className="crm-interesados__estado" data-etapa={i.etapa}>{nombreEtapa(i.etapa)}</span>
                <CrmSemaforo valor={i.semaforo} />
              </div>
              <p className="crm-interesados__contacto">
                {i.telefono || 'Sin teléfono'}
                {i.email ? <span>{i.email}</span> : null}
              </p>
              <dl className="crm-interesados__datos">
                <div className="crm-interesados__propiedad">
                  <dt>Propiedad de origen</dt>
                  <dd>{propiedad?.titulo ?? 'Propiedad sin título'}{propiedad?.baja ? ' · Dada de baja' : ''}</dd>
                </div>
                <div><dt>Canal</dt><dd>{nombreCanal(i.canal)}</dd></div>
                <div><dt>Sector buscado</dt><dd>{i.sector || 'Sin definir'}</dd></div>
                <div><dt>Plazo</dt><dd>{nombrePlazo(i.plazo)}</dd></div>
                <div><dt>Perfil profesional</dt><dd>{i.perfilProfesional || 'Sin registrar'}</dd></div>
                <div><dt>Renta</dt><dd>{nombreRenta(i.renta)}</dd></div>
              </dl>
              {i.diagnostico ? <p className="crm-interesados__diagnostico">{i.diagnostico}</p> : null}
              <div className="crm-interesados__tarjeta-pie">
                <button
                  className="button button--outline button--sm"
                  type="button"
                  aria-label={`Ver ficha de ${i.nombre}`}
                  onClick={() => abrir(i.id)}
                >
                  Ver ficha <Icon name="arrow" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {interesados.length > visibles && (
        <button className="button button--outline button--sm crm-interesados__ver-mas" type="button" onClick={() => setVisibles((n) => n + POR_TANDA)}>
          Ver más interesados
        </button>
      )}
    </>
  );
}
