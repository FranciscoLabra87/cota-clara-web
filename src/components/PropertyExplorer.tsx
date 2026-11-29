'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useId, useMemo } from 'react';
import { PropertyCard } from './PropertyCard';
import { comunasDisponibles, tipos, type Operacion, type PropiedadResumen } from '@/data/properties';
import { catalogosPorOperacion } from '@/data/site';
import { etiquetaPrecioFiltro, filtrarPropiedades, filtrosVacios, opcionesPrecioDisponibles, type Filtros } from '@/lib/filters';

function leerFiltros(params: Pick<URLSearchParams, 'get'>, operacionFija?: Operacion): Filtros {
  const operacion = params.get('operacion');
  return {
    operacion: operacionFija ?? (operacion === 'venta' || operacion === 'arriendo' ? operacion : ''),
    tipo: params.get('tipo') ?? '',
    comuna: params.get('comuna') ?? '',
    dormitorios: params.get('dormitorios') ?? '',
    precio: params.get('precio') ?? '',
    orden: params.get('orden') || filtrosVacios.orden,
  };
}

export function PropertyExplorer({ propiedades, operacionFija }: { propiedades: PropiedadResumen[]; operacionFija?: Operacion }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();

  // Al volver de una ficha, el navegador restaura la URL con los filtros.
  const filtros = useMemo(() => leerFiltros(params, operacionFija), [params, operacionFija]);
  const resultados = useMemo(() => filtrarPropiedades(propiedades, filtros), [propiedades, filtros]);
  const comunas = useMemo(() => comunasDisponibles(propiedades), [propiedades]);
  const monedasMixtas = new Set(resultados.map((p) => p.precio.moneda)).size > 1;
  const activos = Object.entries(filtros).some(([clave, valor]) =>
    valor && valor !== filtrosVacios[clave as keyof Filtros] && !(clave === 'operacion' && operacionFija),
  );

  function aplicar(next: Filtros) {
    const catalogo = next.operacion === 'arriendo' || next.operacion === 'venta' ? catalogosPorOperacion[next.operacion] : null;
    const destino = pathname === '/propiedades' && catalogo ? catalogo : pathname;
    const consulta = new URLSearchParams();

    for (const clave of Object.keys(filtrosVacios) as (keyof Filtros)[]) {
      if (clave === 'operacion' && (operacionFija || destino !== pathname)) continue;
      if (next[clave] && next[clave] !== filtrosVacios[clave]) consulta.set(clave, next[clave]);
    }

    const href = consulta.size ? `${destino}?${consulta}` : destino;
    if (destino !== pathname) {
      router.push(href, { scroll: false });
    } else {
      window.history.replaceState(null, '', href);
    }
  }

  const set = (key: keyof Filtros) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    const actuales = leerFiltros(new URLSearchParams(window.location.search), operacionFija);
    const next = { ...actuales, [key]: e.target.value };
    if (key === 'operacion') next.precio = '';
    aplicar(next);
  };

  const opcionesPrecio = filtros.operacion === 'venta' || filtros.operacion === 'arriendo'
    ? opcionesPrecioDisponibles(propiedades, filtros.operacion)
    : [];
  const opcionPrecio = opcionesPrecio.find((r) => r.value === filtros.precio);
  const etiquetaPrecio = opcionPrecio?.label ?? etiquetaPrecioFiltro(filtros.precio, filtros.operacion);
  const filtrosContacto = new URLSearchParams({ motivo: 'busqueda' });
  for (const clave of ['operacion', 'comuna', 'tipo'] as const) {
    if (filtros[clave]) filtrosContacto.set(clave, filtros[clave]);
  }
  if (etiquetaPrecio) filtrosContacto.set('precio', etiquetaPrecio);

  return (
    <div className="explorer">
      <form id={`${id}-filtros`} action={pathname} method="get" className="filters" aria-label="Filtrar propiedades" onSubmit={(e) => e.preventDefault()}>
        {operacionFija ? null : (
          <div className="field filters__field">
            <label className="field__label" htmlFor={`${id}-op`}>
              Operación
            </label>
            <select className="field__control field__control--select" id={`${id}-op`} name="operacion" value={filtros.operacion} onChange={set('operacion')}>
              <option value="">Venta y arriendo</option>
              <option value="venta">Venta</option>
              <option value="arriendo">Arriendo</option>
            </select>
          </div>
        )}
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-comuna`}>
            Comuna
          </label>
          <select className="field__control field__control--select" id={`${id}-comuna`} name="comuna" value={filtros.comuna} onChange={set('comuna')}>
            <option value="">Todas</option>
            {filtros.comuna && !comunas.includes(filtros.comuna) ? (
              <option value={filtros.comuna}>{filtros.comuna}</option>
            ) : null}
            {comunas.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-tipo`}>
            Tipo de propiedad
          </label>
          <select className="field__control field__control--select" id={`${id}-tipo`} name="tipo" value={filtros.tipo} onChange={set('tipo')}>
            <option value="">Todos</option>
            {tipos.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-precio`}>
            Precio
          </label>
          <select
            className="field__control field__control--select"
            id={`${id}-precio`}
            name="precio"
            value={filtros.precio}
            onChange={set('precio')}
            disabled={!filtros.operacion}
          >
            <option value="">{filtros.operacion ? 'Sin límite' : 'Elige operación'}</option>
            {etiquetaPrecio && !opcionPrecio ? (
              <option value={filtros.precio}>{etiquetaPrecio}</option>
            ) : null}
            {opcionesPrecio.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field filters__field">
          <label className="field__label" htmlFor={`${id}-dorm`}>
            Dormitorios
          </label>
          <select className="field__control field__control--select" id={`${id}-dorm`} name="dormitorios" value={filtros.dormitorios} onChange={set('dormitorios')}>
            <option value="">Indiferente</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} o más
              </option>
            ))}
          </select>
        </div>
        <noscript className="filters__fallback"><button type="submit" className="button button--outline">Aplicar filtros</button></noscript>
      </form>

      <div className="explorer__bar">
        <div className="explorer__status">
          <p className="explorer__count" role="status">
            {resultados.length === 1 ? '1 propiedad' : `${resultados.length} propiedades`}
          </p>
          {activos ? (
            <Link href={pathname} className="explorer__reset" onNavigate={(e) => {
              e.preventDefault();
              aplicar(filtrosVacios);
            }}>
              Limpiar filtros
            </Link>
          ) : null}
        </div>
        <div className="field explorer__sort">
          <label className="field__label" htmlFor={`${id}-orden`}>Ordenar por</label>
          <select
            className="field__control field__control--select"
            form={`${id}-filtros`}
            id={`${id}-orden`}
            name="orden"
            value={filtros.orden}
            onChange={set('orden')}
          >
            <option value="recientes">Más recientes</option>
            <option value="precio-asc">{monedasMixtas ? 'UF primero · menor precio' : 'Menor precio'}</option>
            <option value="precio-desc">{monedasMixtas ? 'UF primero · mayor precio' : 'Mayor precio'}</option>
            <option value="superficie">Mayor superficie</option>
          </select>
        </div>
      </div>

      {resultados.length > 0 ? (
        <ul className="properties">
          {resultados.map((p) => (
            <li key={p.slug} className="properties__item">
              <PropertyCard propiedad={p} headingLevel={2} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="explorer__empty">
          <p className="explorer__empty-title">{activos ? 'No hay propiedades con esos filtros.' : 'No hay propiedades disponibles en este catálogo.'}</p>
          <p className="explorer__empty-text">Cuéntanos qué buscas y nuestro equipo te ayudará a encontrar alternativas.</p>
          <Link href={`/contacto?${filtrosContacto}`} className="button button--primary">
            Contar qué estoy buscando
          </Link>
        </div>
      )}
    </div>
  );
}
