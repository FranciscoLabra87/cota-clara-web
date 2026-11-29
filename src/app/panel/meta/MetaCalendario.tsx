'use client';

import { useState } from 'react';
import {
  diaEditorialMeta, lunesEditorial, mostrarFechaMeta, moverDiaEditorial, mueveMesEditorial,
  nombresEstadosMeta, nombresMeta, type ContenidoMeta, type DestinoMeta,
} from '@/lib/gestion/meta-modelo';
import estilos from './meta.module.css';

const FORMATO_MES = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const FORMATO_DIA = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', weekday: 'short', day: 'numeric' });

type Evento = { contenido: ContenidoMeta; destino: DestinoMeta; instante: string };

export function MetaCalendario({ contenidos, hoy, abrir }: {
  contenidos: ContenidoMeta[]; hoy: string; abrir: (post: ContenidoMeta) => void;
}) {
  const [fecha, setFecha] = useState(hoy);
  const [vista, setVista] = useState<'mes' | 'semana'>('mes');
  const primerDia = vista === 'mes' ? mueveMesEditorial(fecha, 0) : lunesEditorial(fecha);
  const ultimoDia = vista === 'mes' ? moverDiaEditorial(mueveMesEditorial(fecha, 1), -1) : moverDiaEditorial(primerDia, 6);
  const cursor = vista === 'mes' ? lunesEditorial(primerDia) : primerDia;
  const ultimoEnRejilla = moverDiaEditorial(lunesEditorial(ultimoDia), 6);
  const dias: string[] = [];
  for (let dia = cursor; dia <= ultimoEnRejilla; dia = moverDiaEditorial(dia, 1)) dias.push(dia);

  const eventos = new Map<string, Evento[]>();
  for (const contenido of contenidos) {
    for (const destino of contenido.destinos) {
      const instante = destino.programadaUtc ?? destino.ensayadaEn;
      if (!instante) continue;
      const dia = diaEditorialMeta(instante);
      if (dia < primerDia || dia > ultimoDia) continue;
      const lista = eventos.get(dia) ?? [];
      lista.push({ contenido, destino, instante });
      eventos.set(dia, lista);
    }
  }
  const dato = (dia: string) => FORMATO_DIA.format(new Date(`${dia}T12:00:00Z`));
  const avanzar = (paso: number) => setFecha(vista === 'mes' ? mueveMesEditorial(fecha, paso) : moverDiaEditorial(fecha, paso * 7));

  return (
    <section aria-labelledby="meta-calendario-titulo">
      <div className={estilos.barra}>
        <h2 id="meta-calendario-titulo" className={estilos.subtitulo}>Calendario editorial</h2>
        <div className={estilos.acciones} aria-label="Vista del calendario" role="group">
          <button type="button" className={`button button--sm ${vista === 'mes' ? 'button--dark' : 'button--outline'}`} aria-pressed={vista === 'mes'} onClick={() => setVista('mes')}>Mes</button>
          <button type="button" className={`button button--sm ${vista === 'semana' ? 'button--dark' : 'button--outline'}`} aria-pressed={vista === 'semana'} onClick={() => setVista('semana')}>Semana</button>
        </div>
      </div>
      <div className={estilos.barra}>
        <p aria-live="polite" className={estilos.periodo}>
          {vista === 'mes' ? FORMATO_MES.format(new Date(`${primerDia}T12:00:00Z`)) : `${dato(primerDia)} – ${dato(ultimoDia)}`}
        </p>
        <div className={estilos.acciones} aria-label="Cambiar período" role="group">
          <button type="button" className="button button--outline button--sm" onClick={() => avanzar(-1)}>Anterior</button>
          <button type="button" className="button button--outline button--sm" onClick={() => setFecha(hoy)}>Hoy</button>
          <button type="button" className="button button--outline button--sm" onClick={() => avanzar(1)}>Siguiente</button>
        </div>
      </div>
      {eventos.size === 0 && <p className="panel__aviso">No hay ensayos en este período con los filtros seleccionados.</p>}
      <ol className={estilos.calendario} aria-label="Ensayos por día">
        {dias.map((dia) => {
          const items = eventos.get(dia) ?? [];
          const fuera = dia < primerDia || dia > ultimoDia;
          return (
            <li key={dia} className={estilos.dia} data-fuera={fuera} data-vacio={items.length === 0}>
              <time dateTime={dia} aria-current={dia === hoy ? 'date' : undefined}>{dato(dia)}</time>
              {items.length > 0 && <ul className={estilos.eventos}>
                {items.sort((a, b) => a.instante.localeCompare(b.instante)).map(({ contenido, destino, instante }) => (
                  <li key={`${contenido.id}-${destino.plataforma}`}>
                    <button className={estilos.evento} type="button" onClick={() => abrir(contenido)}>
                      <strong>{contenido.titulo}</strong>
                      <span>{nombresMeta[destino.plataforma]} · {nombresEstadosMeta[destino.estado]}</span>
                      <time dateTime={instante}>{mostrarFechaMeta(instante)}</time>
                    </button>
                  </li>
                ))}
              </ul>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
