'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { nombreTipo, segmentos } from '@/data/properties';
import { formatNumero, formatPrecio } from '@/lib/format';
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
};

type Confirmacion = { id: number; accion: 'baja' | 'eliminar' };

export function PropiedadesPanel({ propiedades, visitas, admin }: Props) {
  const router = useRouter();
  const [trabajando, setTrabajando] = useState(false);
  const [alerta, setAlerta] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<Confirmacion | null>(null);
  const [verBajas, setVerBajas] = useState(false);

  const bajas = propiedades.filter((p) => p.bajaEn).length;
  const visibles = verBajas ? propiedades : propiedades.filter((p) => !p.bajaEn);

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

  const cambiarEstado = (p: FilaPropiedad) =>
    pedir(`/api/panel/propiedades/${p.id}/estado`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: p.estado === 'PUBLICADA' ? 'BORRADOR' : 'PUBLICADA' }),
    });

  const cambiarBaja = (p: FilaPropiedad, baja: boolean) =>
    pedir(`/api/panel/propiedades/${p.id}/baja`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baja }),
    });

  async function confirmar(p: FilaPropiedad, accion: 'baja' | 'eliminar') {
    const ok =
      accion === 'baja'
        ? await cambiarBaja(p, true)
        : await pedir(`/api/panel/propiedades/${p.id}?definitivo=1`, { method: 'DELETE' });
    if (ok) setConfirmando(null);
  }

  return (
    <>
      <div className="panel__cabecera">
        <h1 className="panel__title">Propiedades</h1>
        <Link className="button button--primary button--sm" href="/panel/propiedades/nueva">
          Nueva propiedad
        </Link>
      </div>
      <p className="panel__intro">
        Las publicadas aparecen en el sitio al tiro. Las que están en borrador solo se ven desde acá. Dar de baja saca la propiedad del
        sitio y de esta lista, pero no borra nada: queda guardada con sus fotos y su seguimiento, lista para reactivarla.
      </p>

      {bajas > 0 ? (
        <p className="panel__intro">
          <label>
            <input type="checkbox" checked={verBajas} onChange={(e) => setVerBajas(e.target.checked)} /> Mostrar las dadas de baja ({bajas})
          </label>
        </p>
      ) : null}

      {alerta ? (
        <p className="acceso__alerta" role="alert">
          {alerta}
        </p>
      ) : null}

      {visibles.length === 0 ? (
        <p className="panel__intro">
          {propiedades.length === 0 ? 'Todavía no hay propiedades cargadas.' : 'Todas las propiedades están dadas de baja.'}
        </p>
      ) : (
        <div className="panel__tabla-envoltorio">
          <table className="panel__tabla">
            <thead>
              <tr>
                <th scope="col">Propiedad</th>
                <th scope="col">Operación</th>
                <th scope="col">Segmento</th>
                <th scope="col">Precio</th>
                <th scope="col">Fotos</th>
                <th scope="col">Visitas</th>
                <th scope="col">Estado</th>
                <th scope="col">
                  <span className="visually-hidden">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((p) => (
                <tr key={p.id} className={p.estado === 'PUBLICADA' && !p.bajaEn ? undefined : 'panel__fila--inactiva'}>
                  <td>
                    {nombreTipo(p.tipo)} · {p.comuna}
                    {p.destacada ? <span className="panel__etiqueta">destacada</span> : null}
                  </td>
                  <td>{p.operacion === 'venta' ? 'Venta' : 'Arriendo'}</td>
                  <td>{segmentos[p.condicion].label}</td>
                  <td>{formatPrecio(p.precio)}</td>
                  <td>{p.imagenes?.length ?? 0}</td>
                  <td>
                    {formatNumero(visitas[p.id]?.total ?? 0)}
                    <span className="panel__dato panel__dato--suave">{formatNumero(visitas[p.id]?.semana ?? 0)} en 7 días</span>
                  </td>
                  <td>
                    {p.bajaEn ? (
                      <>
                        De baja
                        <span className="panel__dato panel__dato--suave">{p.bajaTexto}</span>
                      </>
                    ) : p.estado === 'PUBLICADA' ? (
                      'Publicada'
                    ) : (
                      'Borrador'
                    )}
                  </td>
                  <td className="panel__acciones">
                    <Link className="panel__accion" href={`/panel/propiedades/${p.id}`}>
                      Editar
                    </Link>

                    {p.bajaEn ? (
                      <>
                        <button type="button" className="panel__accion" onClick={() => cambiarBaja(p, false)} disabled={trabajando}>
                          Reactivar
                        </button>
                        {admin && confirmando?.id === p.id && confirmando.accion === 'eliminar' ? (
                          <>
                            <button
                              type="button"
                              className="panel__accion panel__accion--peligro"
                              onClick={() => confirmar(p, 'eliminar')}
                              disabled={trabajando}
                            >
                              Confirmar: se borra sin vuelta
                            </button>
                            <button type="button" className="panel__accion" onClick={() => setConfirmando(null)}>
                              Cancelar
                            </button>
                          </>
                        ) : null}
                        {admin && confirmando?.id !== p.id ? (
                          <button
                            type="button"
                            className="panel__accion"
                            onClick={() => setConfirmando({ id: p.id, accion: 'eliminar' })}
                            disabled={trabajando}
                          >
                            Eliminar definitivamente
                          </button>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <Link className="panel__accion" href={`/panel/propiedades/${p.id}/seguimiento`}>
                          Seguimiento
                        </Link>
                        {p.condicion === 'nuevo' && p.operacion === 'venta' ? (
                          <Link className="panel__accion" href={`/panel/propiedades/${p.id}/unidades`}>
                            Unidades
                          </Link>
                        ) : null}
                        <Link className="panel__accion" href={`/panel/propiedades/${p.id}/ficha`}>
                          Ficha técnico-legal
                        </Link>
                        <Link className="panel__accion" href={`/panel/propiedades/${p.id}/ficha/comercial`}>
                          Ficha comercial
                        </Link>
                        <button type="button" className="panel__accion" onClick={() => cambiarEstado(p)} disabled={trabajando}>
                          {p.estado === 'PUBLICADA' ? 'Despublicar' : 'Publicar'}
                        </button>
                        {p.estado === 'PUBLICADA' ? (
                          <Link className="panel__accion" href={`/propiedades/${p.slug}`} target="_blank" rel="noopener noreferrer">
                            Ver
                          </Link>
                        ) : null}
                        {confirmando?.id === p.id && confirmando.accion === 'baja' ? (
                          <>
                            <button
                              type="button"
                              className="panel__accion panel__accion--peligro"
                              onClick={() => confirmar(p, 'baja')}
                              disabled={trabajando}
                            >
                              Confirmar baja
                            </button>
                            <button type="button" className="panel__accion" onClick={() => setConfirmando(null)}>
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="panel__accion"
                            onClick={() => setConfirmando({ id: p.id, accion: 'baja' })}
                            disabled={trabajando}
                          >
                            Dar de baja
                          </button>
                        )}
                      </>
                    )}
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
