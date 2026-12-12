'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from './Icon';
import { PropertyCard } from './PropertyCard';
import { comunasDisponibles, tipos, type Operacion, type Propiedad } from '@/data/properties';
import { filtrarPropiedades, filtrosVacios, opcionesPrecioDisponibles, ORDEN_POR_DEFECTO, type Filtros } from '@/lib/filters';

/** Cuántas tarjetas se pintan de una vez, y cuántas suma cada «Ver más». */
const POR_TANDA = 24;

const suscribirHidratacion = () => () => undefined;
const enNavegador = () => true;
const enServidor = () => false;

export function PropertyExplorer({ propiedades, soloOficinas = false }: { propiedades: Propiedad[]; soloOficinas?: boolean }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const id = useId();
  const hidratado = useSyncExternalStore(suscribirHidratacion, enNavegador, enServidor);

  // El documento compartido se hidrata con los filtros base. El navegador
  // aplica después los parámetros del enlace, sin pedir otro render al Worker.
  const filtros = useMemo<Filtros>(() => hidratado ? ({
    operacion: params.get('operacion') ?? '',
    tipo: soloOficinas ? '' : (params.get('tipo') ?? ''),
    comuna: params.get('comuna') ?? '',
    dormitorios: soloOficinas ? '' : (params.get('dormitorios') ?? ''),
    banos: params.get('banos') ?? '',
    precio: params.get('precio') ?? '',
    orden: params.get('orden') ?? ORDEN_POR_DEFECTO,
  }) : filtrosVacios, [hidratado, params, soloOficinas]);

  // El listado no pagina en el servidor: filtra en el navegador sobre la lista
  // completa. Lo que se corta es cuántas tarjetas se pintan, que con 59
  // propiedades eran 59 imágenes y 59 nodos en la primera pintada.
  const [visibles, setVisibles] = useState(POR_TANDA);

  const resultados = useMemo(() => filtrarPropiedades([...propiedades], filtros), [propiedades, filtros]);
  const comunas = useMemo(() => comunasDisponibles(propiedades), [propiedades]);
  const monedasMixtas = new Set(resultados.map((p) => p.precio.moneda)).size > 1;
  const activos = Object.entries(filtros).some(([k, v]) => v && !(k === 'orden' && v === ORDEN_POR_DEFECTO));
  const [singular, plural] = soloOficinas ? ['oficina', 'oficinas'] : ['propiedad', 'propiedades'];
  const cuantosActivos = Object.entries(filtros).filter(([k, v]) => v && k !== 'orden').length;

  // En el teléfono los seis selects se comían la pantalla entera antes de la
  // primera propiedad. Ahí el mismo formulario vive dentro de este diálogo y
  // se abre desde un botón; en el computador sigue tal cual estaba arriba del
  // listado (el diálogo queda en display:contents, ver explorer.css).
  const panel = useRef<HTMLDialogElement>(null);

  function aplicar(next: Filtros) {
    setVisibles(POR_TANDA);
    const qs = new URLSearchParams(
      Object.entries(next).filter(([k, v]) => v && !(k === 'orden' && v === ORDEN_POR_DEFECTO)) as [string, string][],
    ).toString();
    window.history.replaceState(null, '', qs ? `${pathname}?${qs}` : pathname);
  }

  const set = (key: keyof Filtros) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = { ...filtros, [key]: e.target.value };
    if (key === 'operacion') next.precio = '';
    aplicar(next);
  };

  // Sin operación elegida el select no se deshabilita: muestra topes de las
  // dos monedas, cada uno diciendo cuál es.
  const operacionElegida =
    filtros.operacion === 'venta' || filtros.operacion === 'arriendo' ? (filtros.operacion as Operacion) : null;
  const opcionesPrecio = useMemo(
    () => opcionesPrecioDisponibles(propiedades, operacionElegida),
    [propiedades, operacionElegida],
  );

  return (
    <div className="explorer">
      <button type="button" className="filters-trigger" onClick={() => panel.current?.showModal()}>
        <Icon name="filter" className="filters-trigger__icon" />
        Filtrar{cuantosActivos ? ` (${cuantosActivos})` : ''}
      </button>

      <dialog
        ref={panel}
        className="filters-dialog"
        aria-label="Filtrar propiedades"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="filters-dialog__head">
          <p className="filters-dialog__title">Filtrar</p>
          <button type="button" className="filters-dialog__close" onClick={() => panel.current?.close()} aria-label="Cerrar">
            <Icon name="close" />
          </button>
        </div>

        <form className={soloOficinas ? 'filters filters--oficinas' : 'filters'} aria-label="Filtrar propiedades" onSubmit={(e) => e.preventDefault()}>
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-op`}>
            Operación
          </label>
          <select className="field__control field__control--select" id={`${id}-op`} value={filtros.operacion} onChange={set('operacion')}>
            <option value="">Venta y arriendo</option>
            <option value="venta">Venta</option>
            <option value="arriendo">Arriendo</option>
          </select>
        </div>
        {!soloOficinas ? (
          <div className="field filters__field">
            <label className="field__label" htmlFor={`${id}-tipo`}>
              Tipo
            </label>
            <select className="field__control field__control--select" id={`${id}-tipo`} value={filtros.tipo} onChange={set('tipo')}>
              <option value="">Todos</option>
              {tipos.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-comuna`}>
            Comuna
          </label>
          <select className="field__control field__control--select" id={`${id}-comuna`} value={filtros.comuna} onChange={set('comuna')}>
            <option value="">Todas</option>
            {comunas.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        {!soloOficinas ? (
          <div className="field filters__field">
            <label className="field__label" htmlFor={`${id}-dorm`}>
              Dormitorios
            </label>
            <select className="field__control field__control--select" id={`${id}-dorm`} value={filtros.dormitorios} onChange={set('dormitorios')}>
              <option value="">Indiferente</option>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} o más
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-banos`}>
            Baños
          </label>
          <select className="field__control field__control--select" id={`${id}-banos`} value={filtros.banos} onChange={set('banos')}>
            <option value="">Indiferente</option>
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n} o más
              </option>
            ))}
          </select>
        </div>
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-precio`}>
            Precio
          </label>
          <select className="field__control field__control--select" id={`${id}-precio`} value={filtros.precio} onChange={set('precio')}>
            <option value="">Sin límite</option>
            {opcionesPrecio.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-orden`}>
            Ordenar
          </label>
          <select className="field__control field__control--select" id={`${id}-orden`} value={filtros.orden} onChange={set('orden')}>
            <option value="sugerido">Sugeridas</option>
            <option value="recientes">Más recientes</option>
            <option value="precio-asc">{monedasMixtas ? 'UF primero · menor precio' : 'Menor precio'}</option>
            <option value="precio-desc">{monedasMixtas ? 'UF primero · mayor precio' : 'Mayor precio'}</option>
            <option value="superficie">Mayor superficie</option>
          </select>
        </div>
        </form>

        <div className="filters-dialog__foot">
          {activos ? (
            <button type="button" className="button button--outline" onClick={() => aplicar(filtrosVacios)}>
              Limpiar
            </button>
          ) : null}
          <button type="button" className="button button--primary filters-dialog__ver" onClick={() => panel.current?.close()}>
            Ver {resultados.length} {resultados.length === 1 ? singular : plural}
          </button>
        </div>
      </dialog>

      <div className="explorer__bar">
        <p className="explorer__count" aria-live="polite">
          {resultados.length} {resultados.length === 1 ? singular : plural}
        </p>
        {activos ? (
          <button type="button" className="explorer__reset" onClick={() => aplicar(filtrosVacios)}>
            Limpiar filtros
          </button>
        ) : null}
      </div>

      {resultados.length > 0 ? (
        <>
          <ul className="properties">
            {resultados.slice(0, visibles).map((p) => (
              <li key={p.slug} className="properties__item">
                <PropertyCard propiedad={p} headingLevel={2} mostrarResumen={soloOficinas} />
              </li>
            ))}
          </ul>
          {resultados.length > visibles ? (
            <div className="explorer__mas">
              <button type="button" className="button button--outline" onClick={() => setVisibles((n) => n + POR_TANDA)}>
                Ver más {plural}
              </button>
              <p className="explorer__mas-texto">
                {visibles} de {resultados.length}
              </p>
            </div>
          ) : null}
        </>
      ) : (
        <div className="explorer__empty">
          <p className="explorer__empty-title">
            {soloOficinas && !activos ? 'Por ahora no hay oficinas disponibles.' : `No hay ${plural} con esos filtros.`}
          </p>
          {!soloOficinas || activos ? (
            <>
              <p className="explorer__empty-text">Prueba con otra comuna o déjanos tu búsqueda y te avisamos cuando aparezca una.</p>
              <button type="button" className="button button--outline" onClick={() => aplicar(filtrosVacios)}>
                Ver todas las {plural}
              </button>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
