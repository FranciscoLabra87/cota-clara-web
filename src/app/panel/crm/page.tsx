import Form from 'next/form';
import Link from 'next/link';
import { segmentos, tituloPropiedad } from '@/data/properties';
import { nombreActividad, resumenes } from '@/lib/crm';
import { segmentarCrm, type ParametrosCrm } from '@/lib/crm-segmentacion';
import { horaDeChile } from '@/lib/fecha';
import { formatNumero } from '@/lib/format';
import { exigirSesion } from '@/lib/guardias';
import { propiedadesDelPanel } from '@/lib/propiedades';
import { visitasPorPropiedad } from '@/lib/visitas';

export const dynamic = 'force-dynamic';

export default async function CrmPage({ searchParams }: { searchParams: Promise<ParametrosCrm> }) {
  await exigirSesion();

  const [propiedades, numeros, visitas, parametros] = await Promise.all([
    propiedadesDelPanel(), resumenes(), visitasPorPropiedad(), searchParams,
  ]);
  const segmento = segmentarCrm(propiedades, parametros);
  const filtrado = Boolean(segmento.operacion || segmento.sector);

  // Arriba las que tuvieron movimiento más reciente; después las que tienen
  // interesados sin contacto registrado, y al final las que no tienen nada.
  const filas = segmento.propiedades
    .map((p) => ({ p, r: numeros.get(p.id), v: visitas.get(p.id) }))
    .sort((a, b) => {
      const fa = a.r?.ultimo?.fecha ?? '';
      const fb = b.r?.ultimo?.fecha ?? '';
      if (fa !== fb) return fb.localeCompare(fa);
      return (b.r?.activos ?? 0) - (a.r?.activos ?? 0);
    });

  return (
    <>
      <h1 className="panel__title">CRM</h1>
      <p className="panel__intro">
        Revisa interesados, visitas y contactos por propiedad. Abre su seguimiento para registrar lo que dijo cada cliente.
      </p>

      {propiedades.length > 0 && (
        <Form key={JSON.stringify([segmento.operacion, segmento.sector])} className="crm__filtros" action="/panel/crm" aria-label="Filtros del CRM">
          <div className="field crm__filtro">
            <label className="field__label" htmlFor="crm-operacion">Operación</label>
            <select id="crm-operacion" className="field__control field__control--select" name="operacion" defaultValue={segmento.operacion}>
              <option value="">Todas las operaciones</option>
              <option value="venta">Venta</option>
              <option value="arriendo">Arriendo</option>
            </select>
          </div>
          <div className="field crm__filtro">
            <label className="field__label" htmlFor="crm-sector">Sector</label>
            <select id="crm-sector" className="field__control field__control--select" name="sector" defaultValue={segmento.sector}>
              <option value="">Todos los sectores</option>
              {segmento.sectores.map(({ valor, etiqueta }) => <option key={valor} value={valor}>{etiqueta}</option>)}
            </select>
          </div>
          <div className="crm__filtros-acciones">
            <button className="button button--primary button--sm" type="submit">Aplicar filtros</button>
            {filtrado && <Link className="button button--outline button--sm" href="/panel/crm">Limpiar filtros</Link>}
          </div>
        </Form>
      )}
      {filtrado && filas.length > 0 && (
        <p className="crm__resultado" role="status">
          {formatNumero(filas.length)} de {formatNumero(propiedades.length)} propiedades
        </p>
      )}
      {filas.length === 0 ? (
        <p className="panel__intro" role="status">
          {propiedades.length === 0 ? 'Todavía no hay propiedades cargadas.' : 'No hay propiedades para los filtros seleccionados.'}
        </p>
      ) : (
        <div className="panel__tabla-envoltorio">
          <table className="panel__tabla">
            <thead>
              <tr>
                <th scope="col">Propiedad</th>
                <th scope="col">Visitas web</th>
                <th scope="col">Interesados</th>
                <th scope="col">Llamadas</th>
                <th scope="col">Visitas físicas</th>
                <th scope="col">Último contacto</th>
                <th scope="col" aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {filas.map(({ p, r, v }) => (
                <tr key={p.id} className={p.estado === 'PUBLICADA' ? undefined : 'panel__fila--inactiva'}>
                  <td>
                    {tituloPropiedad(p)}
                    <span className="panel__dato panel__dato--suave">
                      {p.operacion === 'venta' ? 'Venta' : 'Arriendo'} · {p.sector.trim() || 'Sin sector'}
                    </span>
                    <span className="panel__dato panel__dato--suave">
                      {segmentos[p.condicion].label} · {p.estado === 'PUBLICADA' ? 'Publicada' : 'Borrador'}
                    </span>
                  </td>
                  <td>
                    {formatNumero(v?.total ?? 0)}
                    <span className="panel__dato panel__dato--suave">{formatNumero(v?.semana ?? 0)} en 7 días</span>
                  </td>
                  <td>
                    {formatNumero(r?.activos ?? 0)}
                    <span className="panel__dato panel__dato--suave">de {formatNumero(r?.interesados ?? 0)}</span>
                  </td>
                  <td>{formatNumero(r?.llamadas ?? 0)}</td>
                  <td>{formatNumero(r?.visitas ?? 0)}</td>
                  <td>
                    {r?.ultimo ? (
                      <>
                        {nombreActividad(r.ultimo.tipo)} · {r.ultimo.usuarioNombre ?? 'Sitio web'} con {r.ultimo.interesadoNombre}
                        <span className="panel__dato panel__dato--suave">{horaDeChile(r.ultimo.fecha)}</span>
                      </>
                    ) : (
                      <span className="panel__dato--suave">Sin contactos</span>
                    )}
                  </td>
                  <td className="panel__acciones">
                    <Link className="panel__accion" href={`/panel/propiedades/${p.id}/seguimiento`}>
                      Seguimiento
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
