'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import type { ActividadFila, HistorialFicha, InteresadoFila } from '../filas';
import { ETAPAS, nombreActividad, nombreCanal, nombrePlazo, type TipoActividad } from '../modelo';
import { formatNumero } from '@/lib/format';
import { CrmAlta } from './CrmAlta';
import { CrmSemaforo } from './CrmControles';
import { useAccionPanel } from '@/components/panel/PanelControles';
import { CrmFicha } from './CrmFicha';

type Props = HistorialFicha & {
  propiedad: { id: number; titulo: string; segmento: string; publicada: boolean; slug: string };
  numeros: {
    visitasWeb: number;
    visitasSemana: number;
    interesados: number;
    activos: number;
    llamadas: number;
    visitasFisicas: number;
  };
  ultimo: { tipo: TipoActividad; usuarioNombre: string | null; interesadoNombre: string; cuando: string } | null;
  interesados: InteresadoFila[];
  usuarioId: number;
  esAdmin: boolean;
};

export function CrmTablero({ propiedad, numeros, ultimo, interesados, actividades, tareas, usuarioId, esAdmin }: Props) {
  const id = useId();
  const { pedir, alerta, trabajando } = useAccionPanel();
  const [abierto, setAbierto] = useState<number | null>(null);
  const actual = interesados.find((i) => i.id === abierto) ?? null;
  const ultimas = new Map<number, ActividadFila>();
  for (const actividad of actividades) {
    if (!ultimas.has(actividad.interesadoId)) ultimas.set(actividad.interesadoId, actividad);
  }

  return (
    <div className="crm">
      <div className="panel__cabecera">
        <div>
          <p className="panel__eyebrow">Seguimiento · {propiedad.segmento}</p>
          <h1 className="panel__title">{propiedad.titulo}</h1>
        </div>
        {propiedad.publicada ? (
          <Link className="button button--outline button--sm" href={`/propiedades/${propiedad.slug}`} target="_blank" rel="noopener noreferrer">
            Ver en el sitio
          </Link>
        ) : null}
      </div>

      <dl className="crm__numeros">
        <div className="crm__numero">
          <dt className="crm__numero-nombre">Visitas en la web</dt>
          <dd className="crm__numero-valor">{formatNumero(numeros.visitasWeb)}</dd>
          <dd className="crm__numero-nota">{formatNumero(numeros.visitasSemana)} en 7 días</dd>
        </div>
        <div className="crm__numero">
          <dt className="crm__numero-nombre">Interesados activos</dt>
          <dd className="crm__numero-valor">{formatNumero(numeros.activos)}</dd>
          <dd className="crm__numero-nota">de {formatNumero(numeros.interesados)} en total</dd>
        </div>
        <div className="crm__numero">
          <dt className="crm__numero-nombre">Llamadas</dt>
          <dd className="crm__numero-valor">{formatNumero(numeros.llamadas)}</dd>
        </div>
        <div className="crm__numero">
          <dt className="crm__numero-nombre">Visitas físicas</dt>
          <dd className="crm__numero-valor">{formatNumero(numeros.visitasFisicas)}</dd>
        </div>
        <div className="crm__numero crm__numero--ancho">
          <dt className="crm__numero-nombre">Último contacto</dt>
          {ultimo ? (
            <>
              <dd className="crm__numero-texto">
                {nombreActividad(ultimo.tipo)} de {ultimo.usuarioNombre ?? 'Sitio web'} con {ultimo.interesadoNombre}
              </dd>
              <dd className="crm__numero-nota">{ultimo.cuando}</dd>
            </>
          ) : (
            <dd className="crm__numero-texto">Todavía no hay contactos registrados</dd>
          )}
        </div>
      </dl>

      {alerta ? <p className="acceso__alerta" role="alert">{alerta}</p> : null}
      <div className="crm__tablero-alta">
        <CrmAlta propiedadId={propiedad.id} />
      </div>

      <div className="crm__tablero">
        {ETAPAS.map((etapa, n) => {
          const tarjetas = interesados.filter((i) => i.etapa === etapa.value);
          const anterior = ETAPAS[n - 1];
          const siguiente = ETAPAS[n + 1];
          return (
            <section key={etapa.value} className="crm__columna" aria-labelledby={`${id}-col-${etapa.value}`}>
              <h2 className="crm__columna-titulo" id={`${id}-col-${etapa.value}`}>
                {etapa.label} <span className="crm__columna-cuenta">{tarjetas.length}</span>
              </h2>
              <ul className="crm__tarjetas">
                {tarjetas.map((i) => {
                  const ultima = ultimas.get(i.id);
                  return (
                    <li key={i.id} className="crm__tarjeta">
                      <button type="button" className="crm__tarjeta-abrir" onClick={() => setAbierto(i.id)} aria-haspopup="dialog">
                        <span className="crm__tarjeta-nombre">{i.nombre}</span>
                        <CrmSemaforo valor={i.semaforo} />
                        {i.telefono ? <span className="crm__tarjeta-dato">{i.telefono}</span> : null}
                        {i.plazo !== 'sin_definir' ? <span className="crm__tarjeta-dato">{nombrePlazo(i.plazo)}</span> : null}
                        <span className="crm__tarjeta-dato crm__tarjeta-dato--suave">
                          {ultima ? `${nombreActividad(ultima.tipo)} · ${ultima.cuando}` : `Agregado ${i.llego}`}
                        </span>
                        {i.canal !== 'manual' ? <span className="panel__etiqueta">{nombreCanal(i.canal)}</span> : null}
                      </button>
                      <div className="crm__tarjeta-mover">
                        <button
                          type="button"
                          className="panel__accion panel__accion--orden"
                          onClick={() => pedir(`/api/panel/crm/interesados/${i.id}`, 'PATCH', { etapa: anterior.value })}
                          disabled={trabajando || !anterior}
                          aria-label={anterior ? `Mover a ${anterior.label}` : 'Mover a la izquierda'}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          className="panel__accion panel__accion--orden"
                          onClick={() => pedir(`/api/panel/crm/interesados/${i.id}`, 'PATCH', { etapa: siguiente.value })}
                          disabled={trabajando || !siguiente}
                          aria-label={siguiente ? `Mover a ${siguiente.label}` : 'Mover a la derecha'}
                        >
                          →
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <CrmFicha
        interesado={actual}
        actividades={actividades}
        tareas={tareas}
        usuarioId={usuarioId}
        esAdmin={esAdmin}
        propiedadTitulo={propiedad.titulo}
        onClose={() => setAbierto(null)}
      />
    </div>
  );
}
