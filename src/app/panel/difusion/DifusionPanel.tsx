'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState, useTransition } from 'react';
import { nombreTipo } from '@/data/properties';
import { horaDeChile } from '@/lib/fecha';
import { formatPrecio, periodoPrecio } from '@/lib/format';
import { descargarFotosDifusion } from '@/lib/gestion/difusion-descarga';
import {
  accionesSimuladas, canalManual, canalesSimulados, estadosDifusion, nombreCanal,
  textoParaCopiar, tituloParaCanal, transiciones, urlMarketplace, validarCanal,
  type AccionSimulada, type CambioDifusion, type CanalSimulado, type EstadoDifusion,
  type EventoDifusion, type VistaDifusion,
} from '@/lib/gestion/difusion-modelo';

type Props = {
  ficha: VistaDifusion;
  ultimos: EventoDifusion[];
  historial: EventoDifusion[];
  puedeRegistrar: boolean;
};

type Pendiente = Omit<Extract<CambioDifusion, { modo: 'SIMULADO' }>, 'solicitud'>
  | Omit<Extract<CambioDifusion, { modo: 'MANUAL' }>, 'solicitud'>;
type Mensaje = { texto: string; error?: boolean };

export function DifusionPanel({ ficha, ultimos, historial, puedeRegistrar }: Props) {
  const router = useRouter();
  const [refrescando, iniciarRefresco] = useTransition();
  const [accion, cambiarAccion] = useState<AccionSimulada>('publicar');
  const [elegidos, elegir] = useState<CanalSimulado[]>([]);
  const [confirmacion, confirmar] = useState<Pendiente | null>(null);
  const [ocupado, marcarOcupado] = useState(false);
  const [descarga, marcarDescarga] = useState(false);
  const [aviso, mostrarAviso] = useState<Mensaje>();
  const [avisoFotos, mostrarAvisoFotos] = useState<Mensaje>();
  const intento = useRef<{ solicitud: string; datos: string } | null>(null);
  const manual = ultimos.find((evento) => evento.canal === canalManual);
  const anterior = Object.fromEntries(ultimos.map((evento) => [evento.canal, evento]));
  const canales = canalesSimulados.map((canal) => ({
    ...canal,
    ultimo: anterior[canal.id],
    validacion: validarCanal(ficha, canal.id),
  }));
  const seleccion = canales.filter(({ id, ultimo }) => elegidos.includes(id)
    && transiciones[accion].desde.includes(ultimo?.estado ?? null)
    && (accion !== 'actualizar' || ultimo?.revision !== ficha.revision));
  const puedeSimular = seleccion.length > 0 && (
    transiciones[accion].hasta !== 'ACTIVO' || seleccion.every(({ validacion }) => !validacion.errores.length)
  );
  const espera = ocupado || refrescando;

  useEffect(() => {
    if (confirmacion) document.getElementById('difusion-confirmacion')?.focus();
  }, [confirmacion]);

  async function guardar() {
    if (!confirmacion || espera) return;
    const datos = JSON.stringify(confirmacion);
    const solicitud = intento.current?.datos === datos ? intento.current.solicitud : crypto.randomUUID();
    intento.current = { datos, solicitud };
    marcarOcupado(true);
    mostrarAviso(undefined);
    try {
      const respuesta = await fetch(`/api/panel/difusion/${ficha.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...confirmacion, solicitud }),
      });
      const resultado = await respuesta.json() as { error?: string; errores?: Record<string, string[]> };
      if (!respuesta.ok) {
        const detalle = Object.values(resultado.errores ?? {}).flat().join(' ');
        if (respuesta.status === 409) {
          confirmar(null);
          iniciarRefresco(() => router.refresh());
        }
        mostrarAviso({ texto: [resultado.error ?? 'No se pudo guardar.', detalle].filter(Boolean).join(' '), error: true });
        return;
      }
      mostrarAviso({ texto: confirmacion.modo === 'SIMULADO' ? 'Simulación guardada en el historial.' : 'Aviso manual guardado en el historial.' });
      confirmar(null);
      elegir([]);
      intento.current = null;
      iniciarRefresco(() => router.refresh());
    } catch {
      mostrarAviso({ texto: 'No se pudo confirmar el registro. Vuelve a pulsar Confirmar para recuperar el resultado.', error: true });
    } finally {
      marcarOcupado(false);
    }
  }

  function prepararSimulacion() {
    if (!puedeSimular) return;
    mostrarAviso(undefined);
    confirmar({
      modo: 'SIMULADO', accion, canales: seleccion.map(({ id }) => id), huella: ficha.huella,
      previos: Object.fromEntries(seleccion.map(({ id, ultimo }) => [id, ultimo?.id ?? null])),
    });
  }

  function prepararManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    const estado = datos.get('estado') as EstadoDifusion;
    const original = String(datos.get('url') ?? '').trim();
    const url = urlMarketplace(original);
    if ((!url && original) || (!url && estado !== 'RETIRADO')) {
      mostrarAviso({ texto: 'Ingresa el enlace completo de un aviso en Facebook Marketplace.', error: true });
      return;
    }
    mostrarAviso(undefined);
    confirmar({ modo: 'MANUAL', estado, url, huella: ficha.huella, previos: { [canalManual]: manual?.id ?? null } });
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoParaCopiar(ficha));
      mostrarAvisoFotos({ texto: 'Texto del aviso copiado.' });
    } catch {
      mostrarAvisoFotos({ texto: 'Selecciona el texto de la vista previa y cópialo manualmente.', error: true });
    }
  }

  async function guardarFotos() {
    marcarDescarga(true);
    mostrarAvisoFotos(undefined);
    try {
      await descargarFotosDifusion(ficha.fotos, ficha.id);
      mostrarAvisoFotos({ texto: 'Paquete de fotos listo.' });
    } catch (error) {
      mostrarAvisoFotos({ texto: error instanceof Error ? error.message : 'No se pudo preparar el paquete.', error: true });
    } finally {
      marcarDescarga(false);
    }
  }

  return (
    <div className="difusion">
      <Link className="difusion__volver" href="/panel/difusion">← Difusión inmobiliaria</Link>
      <div className="difusion__encabezado">
        <div>
          <p className="difusion__tipo">{nombreTipo(ficha.tipo)} · {ficha.comuna} · {ficha.operacion === 'venta' ? 'Venta' : 'Arriendo'}</p>
          <h1 className="panel__title">{ficha.titulo}</h1>
        </div>
        <Link className="button button--outline button--sm" href={`/panel/propiedades/${ficha.id}`}>Editar ficha</Link>
      </div>
      <div className="difusion__detalle">
        <section className="difusion__bloque difusion__vista" aria-labelledby="difusion-vista">
          <div className="difusion__encabezado-seccion">
            <h2 id="difusion-vista">Vista previa</h2>
            <span className="panel__badge">{ficha.revision ? `Revisión ${ficha.revision}` : (historial.length ? 'Cambios por registrar' : 'Sin revisión registrada')}</span>
          </div>
          <div className="difusion__precio">{formatPrecio(ficha.precio)} {periodoPrecio(ficha.precio)}</div>
          <p className="difusion__descripcion">{ficha.descripcion || 'La ficha todavía no tiene descripción.'}</p>
          {ficha.fotos.length ? (
            <ul className="difusion__fotos" aria-label="Fotos en orden del aviso">
              {ficha.fotos.map(({ clave, alt }, indice) => (
                <li key={clave}>
                  <a href={`/fotos/${clave}`} target="_blank" rel="noreferrer" aria-label={`Abrir foto ${indice + 1}${alt ? `: ${alt}` : ''}`}>
                    <img src={`/fotos/${clave}`} alt={alt} width={120} height={80} loading="lazy" />
                  </a>
                </li>
              ))}
            </ul>
          ) : <p className="difusion__secundario">La ficha todavía no tiene fotos.</p>}
          <div className="difusion__acciones">
            <button className="button button--outline button--sm" type="button" onClick={copiar}>Copiar texto</button>
            <button className="button button--outline button--sm" type="button" onClick={guardarFotos} disabled={descarga || !ficha.fotos.length}>
              {descarga ? 'Preparando ZIP…' : 'Descargar fotos (ZIP)'}
            </button>
          </div>
          {avisoFotos && <p role={avisoFotos.error ? 'alert' : 'status'} className={avisoFotos.error ? 'difusion__error' : 'difusion__secundario'}>{avisoFotos.texto}</p>}
          <div className="difusion__separador" />
          <h3>Cota Clara</h3>
          <p className="difusion__secundario">Estado en el sitio · {ficha.estado === 'PUBLICADA' ? 'Publicada' : 'Borrador'}</p>
          {ficha.estado === 'PUBLICADA' && <Link href={`/propiedades/${ficha.slug}`}>Abrir ficha pública</Link>}
        </section>
        <section className="difusion__bloque" aria-labelledby="difusion-canales">
          <h2 id="difusion-canales">Portales inmobiliarios</h2>
          <p className="difusion__secundario">Simula el ciclo de un aviso. Las conexiones a los portales están pendientes.</p>
          {puedeRegistrar && <label className="field difusion__campo">
            <span className="field__label">Acción a simular</span>
            <select className="field__control field__control--select" value={accion} disabled={espera || !!confirmacion}
              onChange={(event) => { cambiarAccion(event.target.value as AccionSimulada); elegir([]); }}>
              {Object.entries(accionesSimuladas).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          </label>}
          <ul className="difusion__canales">
            {canales.map(({ id, nombre, modalidad, requisito, ultimo, validacion }) => {
              const titulo = tituloParaCanal(ficha.titulo, id);
              const compatible = transiciones[accion].desde.includes(ultimo?.estado ?? null)
                && (accion !== 'actualizar' || ultimo?.revision !== ficha.revision);
              return (
                <li key={id}>
                  <div className="difusion__encabezado-seccion">
                    <h3>{nombre}</h3><span className="panel__badge">Sin conexión</span>
                  </div>
                  <p className="difusion__secundario">{modalidad} · {requisito}</p>
                  <p className="difusion__secundario">{ultimo ? `Estado simulado · ${estadosDifusion[ultimo.estado]} · Revisión ${ultimo.revision}` : 'Sin simulaciones'}</p>
                  <details>
                    <summary>Validación y título</summary>
                    <p><strong>{titulo}</strong></p>
                    {validacion.errores.length ? (
                      <ul className="difusion__error">{validacion.errores.map((mensaje) => <li key={mensaje}>{mensaje}</li>)}</ul>
                    ) : <p>Los datos comprobados para el ensayo están completos.</p>}
                    {validacion.recomendaciones.length > 0 && (
                      <ul>{validacion.recomendaciones.map((mensaje) => <li key={mensaje}>{mensaje}</li>)}</ul>
                    )}
                  </details>
                  {id === 'chilepropiedades' && ficha.estado === 'PUBLICADA' &&
                    <a className="difusion__muestra" href={`/api/panel/difusion/contratos/chilepropiedades/${ficha.id}`}>Descargar muestra XML de la ficha</a>}
                  {puedeRegistrar && (
                    <label className="field__check">
                      <input type="checkbox" checked={elegidos.includes(id)} disabled={!compatible || espera || !!confirmacion}
                        onChange={(event) => elegir(event.target.checked ? [...elegidos, id] : elegidos.filter((canal) => canal !== id))} />
                      <span>{compatible ? 'Incluir en la simulación' : 'Acción no disponible para el estado actual'}<span className="visually-hidden"> · {nombre}</span></span>
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
          {puedeRegistrar && <button type="button" className="button button--primary button--sm" disabled={!puedeSimular || espera || !!confirmacion}
            onClick={prepararSimulacion}>Revisar simulación</button>}
          {seleccion.length > 0 && !puedeSimular && <p className="difusion__error">Revisa las validaciones de los canales seleccionados.</p>}
        </section>
      </div>

      <section className="difusion__bloque" aria-labelledby="difusion-manual">
        <div className="difusion__encabezado-seccion">
          <h2 id="difusion-manual">Facebook Marketplace</h2>
          <span className="panel__badge">Gestión manual</span>
        </div>
        <p className="difusion__secundario">Revisa que el texto y las fotos estén autorizados para difusión antes de usarlos en Marketplace.</p>
        <div className="difusion__acciones">
          <a className="button button--outline button--sm" href="https://www.facebook.com/marketplace/" target="_blank" rel="noreferrer">Abrir Marketplace</a>
          {manual?.url && <a className="button button--outline button--sm" href={manual.url} target="_blank" rel="noreferrer">Ver aviso registrado</a>}
        </div>
        <p className="difusion__secundario">{manual ? `Registrado como ${estadosDifusion[manual.estado].toLowerCase()} · Revisión ${manual.revision}` : 'Sin aviso registrado'}</p>
        {puedeRegistrar && (
          <form className="difusion__manual" onSubmit={prepararManual} key={manual?.id}>
            <label className="field">
              <span className="field__label">URL del aviso</span>
              <input className="field__control" type="url" name="url" defaultValue={manual?.url ?? ''} maxLength={400}
                disabled={espera || !!confirmacion} placeholder="https://www.facebook.com/marketplace/item/…" />
            </label>
            <label className="field">
              <span className="field__label">Estado informado</span>
              <select className="field__control field__control--select" name="estado" defaultValue={manual?.estado ?? 'ACTIVO'} disabled={espera || !!confirmacion}>
                {Object.entries(estadosDifusion).map(([id, nombre]) => <option key={id} value={id} disabled={id === 'RETIRADO' && !manual}>{nombre}</option>)}
              </select>
            </label>
            <button className="button button--primary button--sm" disabled={espera || !!confirmacion}>Revisar registro</button>
          </form>
        )}
      </section>

      {confirmacion && (
        <section className="difusion__bloque difusion__confirmacion" aria-labelledby="difusion-confirmacion">
          <h2 id="difusion-confirmacion" tabIndex={-1}>{confirmacion.modo === 'SIMULADO' ? 'Confirmar simulación local' : 'Confirmar registro manual'}</h2>
          {confirmacion.modo === 'SIMULADO' ? (
            <>
              <p>{accionesSimuladas[confirmacion.accion]} en {confirmacion.canales.length} {confirmacion.canales.length === 1 ? 'canal' : 'canales'} de prueba.</p>
              <ul>{confirmacion.canales.map((canal) => <li key={canal}>{nombreCanal(canal)}</li>)}</ul>
            </>
          ) : <p>El aviso quedará registrado como {estadosDifusion[confirmacion.estado].toLowerCase()}.</p>}
          <div className="difusion__acciones">
            <button className="button button--primary button--sm" type="button" onClick={guardar} disabled={espera}>{ocupado ? 'Guardando…' : 'Confirmar'}</button>
            <button className="button button--outline button--sm" type="button" onClick={() => confirmar(null)} disabled={espera}>Cancelar</button>
          </div>
        </section>
      )}
      {aviso && <p role={aviso.error ? 'alert' : 'status'} className={aviso.error ? 'difusion__error' : 'difusion__aviso'}>{aviso.texto}</p>}

      <section className="difusion__bloque" aria-labelledby="difusion-actividad">
        <h2 id="difusion-actividad">Actividad reciente</h2>
        {historial.length ? (
          <ul className="difusion__historial">
            {historial.map((evento) => (
              <li key={evento.id}>
                <strong>{nombreCanal(evento.canal)}</strong>
                <span>{evento.modo === 'SIMULADO' ? `Simulación · ${accionesSimuladas[evento.accion as AccionSimulada]}` : 'Registro manual'}</span>
                <span>{estadosDifusion[evento.estado]} · Revisión {evento.revision}</span>
                <time dateTime={evento.creadoEn.replace(' ', 'T') + 'Z'}>{horaDeChile(evento.creadoEn)}</time>
              </li>
            ))}
          </ul>
        ) : <p className="difusion__secundario">Todavía no hay actividad para esta ficha.</p>}
      </section>
    </div>
  );
}
