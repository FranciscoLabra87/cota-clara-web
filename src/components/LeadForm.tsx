'use client';

import Link from 'next/link';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import { comunas } from '@/data/site';
import { MOTIVO_COTIZACION, MOTIVO_REUNION, MOTIVO_VISITA, tipos } from '@/data/properties';
import { registrarSolicitudEnviada } from '@/lib/analytics';
import { LIMITES_LEAD, MOTIVO_BUSQUEDA, MOTIVO_CAPTACION, MOTIVOS_TASACION, validarLead, type ErroresLead, type VarianteLead } from '@/lib/validar-lead';

type Props = {
  variante: VarianteLead;
  titulo: string;
  bajada?: string;
  propiedad?: string;
  boton?: string;
  /** Opciones de contacto en una ficha. */
  motivos?: readonly string[];
  /** Id del formulario para enlazarlo desde los botones de la ficha. */
  ancla?: string;
  tipologias?: readonly string[];
  busqueda?: { operacion?: string; comuna?: string; tipo?: string; precio?: string };
  motivoTasacion?: (typeof MOTIVOS_TASACION)[number];
  captacion?: boolean;
  /** Comuna ya elegida en el formulario de tasación (las páginas por comuna). */
  comunaTasacion?: string;
};

const CONFIRMACION_GENERAL = {
  titulo: 'Recibimos tu consulta',
  detalle: 'Te contactaremos para responder a tu consulta.',
};

function confirmacionDe(variante: VarianteLead, motivo: string) {
  if (motivo === MOTIVO_CAPTACION) return { titulo: 'Recibimos tu solicitud de venta', detalle: 'Te contactaremos para conocer la propiedad y explicarte cómo podemos ayudarte a venderla.' };
  if (variante === 'tasacion') return { titulo: 'Recibimos tu solicitud de tasación', detalle: 'Te contactaremos para conocer la propiedad y explicarte los próximos pasos.' };
  if (motivo === MOTIVO_BUSQUEDA) return { titulo: 'Recibimos tu solicitud de búsqueda', detalle: 'Revisaremos tus criterios y te contactaremos para conversar sobre las opciones.' };
  if (motivo === MOTIVO_VISITA || motivo === MOTIVO_REUNION) return { titulo: 'Recibimos tu solicitud de visita', detalle: 'Te contactaremos para confirmar una fecha y hora para la visita.' };
  if (motivo === MOTIVO_COTIZACION) return { titulo: 'Recibimos tu solicitud de cotización', detalle: 'Te contactaremos para revisar la disponibilidad y el precio de la tipología.' };
  if (variante === 'visita') return { titulo: 'Recibimos tu consulta por la propiedad', detalle: 'Te contactaremos para responder a tu consulta.' };
  return CONFIRMACION_GENERAL;
}

function tipoDeSolicitud(variante: VarianteLead, motivo: string) {
  if (variante === 'visita') {
    if (motivo === MOTIVO_VISITA || motivo === MOTIVO_REUNION) return 'visita';
    if (motivo === MOTIVO_COTIZACION) return 'cotizacion';
    return 'consulta_propiedad';
  }
  if (variante === 'contacto' && motivo === MOTIVO_BUSQUEDA) return 'busqueda';
  if (variante === 'tasacion' && motivo === MOTIVO_CAPTACION) return 'captacion';
  return variante;
}

export function LeadForm({ variante, titulo, bajada, propiedad, boton, motivos, ancla, tipologias, busqueda, motivoTasacion, captacion, comunaTasacion }: Props) {
  const id = useId();
  const [estado, setEstado] = useState<'inicial' | 'enviando' | 'listo' | 'error'>('inicial');
  const [errores, setErrores] = useState<ErroresLead>({});
  const [errorEnvio, setErrorEnvio] = useState('');
  const [motivo, setMotivo] = useState(motivos?.[0] ?? '');
  const [tipologia, setTipologia] = useState('');
  const [otraComuna, setOtraComuna] = useState(false);
  const [confirmacion, setConfirmacion] = useState(CONFIRMACION_GENERAL);
  const opciones = motivos && tipologias?.length ? [...motivos, MOTIVO_COTIZACION] : motivos;
  const pideFecha = variante === 'visita' && (!motivos || motivo === MOTIVO_VISITA || motivo === MOTIVO_REUNION);
  const esBusqueda = variante === 'contacto' && busqueda !== undefined;
  const textoBoton = pideFecha && motivos ? 'Solicitar visita' : motivo === MOTIVO_COTIZACION ? 'Solicitar cotización' : boton ?? 'Enviar';

  useEffect(() => {
    if (!ancla || !motivos) return;
    const leer = (evento?: HashChangeEvent) => {
      const hash = window.location.hash;
      const prefijoTipologia = `#${ancla}-tipologia=`;
      if (hash === `#${ancla}`) {
        setMotivo(motivos[0]);
      } else if (hash === `#${ancla}-visita` || hash === `#${ancla}-reunion`) {
        setMotivo(MOTIVO_VISITA);
      } else if (hash.startsWith(prefijoTipologia)) {
        let codigo: string;
        try {
          codigo = decodeURIComponent(hash.slice(prefijoTipologia.length));
        } catch {
          return;
        }
        if (!tipologias?.includes(codigo)) return;
        setMotivo(MOTIVO_COTIZACION);
        setTipologia(codigo);
      } else {
        return;
      }
      if (evento) setEstado((actual) => actual === 'listo' ? 'inicial' : actual);
      requestAnimationFrame(() => {
        document.getElementById(ancla)?.scrollIntoView();
        document.getElementById(`${id}-nombre`)?.focus({ preventScroll: true });
      });
    };
    leer();
    window.addEventListener('hashchange', leer);
    return () => window.removeEventListener('hashchange', leer);
  }, [ancla, motivos, tipologias, id]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = Object.fromEntries(Array.from(new FormData(form).entries()).map(([k, v]) => [k, String(v)]));
    const solicitud = { ...datos, variante, propiedad, captacion: captacion ? 'si' : undefined };
    const validacion = validarLead(solicitud);
    setErrorEnvio('');
    setErrores(validacion.ok ? {} : validacion.errores);
    if (!validacion.ok) {
      const primero = Object.keys(validacion.errores)[0];
      form.querySelector<HTMLElement>(`[name="${primero}"]`)?.focus();
      return;
    }
    setEstado('enviando');
    try {
      const res = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(solicitud),
      });
      if (!res.ok) {
        const fallo = await res.json().catch(() => null) as { error?: string; errores?: ErroresLead } | null;
        if (res.status === 422 && fallo?.errores) {
          setErrores(fallo.errores);
          form.querySelector<HTMLElement>(`[name="${Object.keys(fallo.errores)[0]}"]`)?.focus();
        }
        setErrorEnvio(fallo?.error || 'No pudimos enviar tu solicitud. Inténtalo más tarde.');
        setEstado('error');
        return;
      }
      const enviado = validacion.lead.motivo;
      registrarSolicitudEnviada(tipoDeSolicitud(variante, enviado));
      setConfirmacion(confirmacionDe(variante, enviado));
      setOtraComuna(false);
      form.reset();
      if (ancla && window.location.hash.startsWith(`#${ancla}-`)) {
        window.history.replaceState(window.history.state, '', `#${ancla}`);
      }
      setEstado('listo');
    } catch {
      setErrorEnvio('No pudimos enviar tu solicitud. Inténtalo más tarde.');
      setEstado('error');
    }
  }

  if (estado === 'listo') {
    return (
      <div className="lead-form lead-form--done" id={ancla} role="status">
        <span className="lead-form__done-icon">
          <Icon name="check" />
        </span>
        <p className="lead-form__title">{confirmacion.titulo}</p>
        <p className="lead-form__intro">{confirmacion.detalle}</p>
        <button type="button" className="button button--outline" onClick={() => setEstado('inicial')}>
          Enviar otra solicitud
        </button>
      </div>
    );
  }

  const campo = (name: keyof ErroresLead) => ({
    id: `${id}-${name}`,
    name,
    'aria-invalid': errores[name] ? true : undefined,
    'aria-describedby': errores[name] ? `${id}-${name}-error` : undefined,
  });
  const error = (name: keyof ErroresLead) =>
    errores[name] ? (
      <span className="field__error" id={`${id}-${name}-error`}>
        {errores[name]}
      </span>
    ) : null;
  const fieldClass = (name: keyof ErroresLead) => `field${errores[name] ? ' field--invalid' : ''}`;

  return (
    <form className="lead-form" id={ancla} noValidate onSubmit={onSubmit} aria-labelledby={`${id}-titulo`}>
      {ancla && motivos ? (
        <>
          <div className="lead-form__ancla" id={`${ancla}-visita`} aria-hidden="true" />
          <div className="lead-form__ancla" id={`${ancla}-reunion`} aria-hidden="true" />
        </>
      ) : null}
      <div className="lead-form__head">
        <p className="lead-form__title" id={`${id}-titulo`}>
          {titulo}
        </p>
        {bajada ? <p className="lead-form__intro">{bajada}</p> : null}
      </div>

      {opciones ? (
        <fieldset className="lead-form__motivos" aria-invalid={errores.motivo ? true : undefined} aria-describedby={errores.motivo ? `${id}-motivo-error` : undefined}>
          <legend className="field__label">¿Qué necesitas?</legend>
          {opciones.map((m) => (
            <label key={m} className={`lead-form__motivo${motivo === m ? ' lead-form__motivo--activo' : ''}`}>
              <input type="radio" name="motivo" value={m} checked={motivo === m} onChange={() => setMotivo(m)} />
              <span>{m}</span>
            </label>
          ))}
          {error('motivo')}
        </fieldset>
      ) : null}

      {motivo === MOTIVO_COTIZACION && tipologias?.length ? (
        <div className={fieldClass('tipologia')}>
          <label className="field__label" htmlFor={`${id}-tipologia`}>Tipología</label>
          <select className="field__control field__control--select" required value={tipologia} onChange={(event) => setTipologia(event.target.value)} {...campo('tipologia')}>
            <option value="">Elige la tipología</option>
            {tipologias.map((codigo) => <option key={codigo} value={codigo}>{codigo}</option>)}
          </select>
          {error('tipologia')}
        </div>
      ) : null}

      {variante === 'tasacion' ? (
        <div className="lead-form__row">
          <div className={fieldClass('tipo')}>
            <label className="field__label" htmlFor={`${id}-tipo`}>
              Tipo de propiedad
            </label>
            <select className="field__control field__control--select" defaultValue="" required {...campo('tipo')}>
              <option value="">Elige una opción</option>
              {tipos.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            {error('tipo')}
          </div>
          <div className={fieldClass('comuna')}>
            <label className="field__label" htmlFor={`${id}-comuna`}>
              Comuna
            </label>
            <select className="field__control field__control--select" defaultValue={comunaTasacion && comunas.includes(comunaTasacion) ? comunaTasacion : ''} required onChange={(event) => setOtraComuna(event.target.value === 'Otra')} {...campo('comuna')}>
              <option value="">Elige una opción</option>
              {comunas.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="Otra">Otra comuna</option>
            </select>
            {error('comuna')}
          </div>
          {otraComuna ? (
            <div className={fieldClass('comunaOtra')}>
              <label className="field__label" htmlFor={`${id}-comunaOtra`}>Nombre de la comuna</label>
              <input className="field__control" type="text" maxLength={LIMITES_LEAD.comunaOtra} required {...campo('comunaOtra')} />
              {error('comunaOtra')}
            </div>
          ) : null}
          <div className={fieldClass('motivo')}>
            <label className="field__label" htmlFor={`${id}-motivo`}>
              Motivo
            </label>
            <select className="field__control field__control--select" defaultValue={motivoTasacion ?? 'Vender'} {...campo('motivo')}>
              {MOTIVOS_TASACION.map((opcion) => <option key={opcion}>{opcion}</option>)}
            </select>
            {error('motivo')}
          </div>
        </div>
      ) : null}

      {esBusqueda ? (
        <fieldset className="lead-form__busqueda">
          <legend className="field__label">¿Qué propiedad buscas?</legend>
          <input type="hidden" name="motivo" value={MOTIVO_BUSQUEDA} />
          <div className="lead-form__row">
            <div className={fieldClass('operacion')}>
              <label className="field__label" htmlFor={`${id}-operacion`}>Operación</label>
              <select className="field__control field__control--select" defaultValue={busqueda.operacion} {...campo('operacion')}>
                <option value="">Sin preferencia</option>
                <option value="venta">Comprar</option>
                <option value="arriendo">Arrendar</option>
              </select>
              {error('operacion')}
            </div>
            <div className={fieldClass('tipo')}>
              <label className="field__label" htmlFor={`${id}-tipo`}>Tipo de propiedad</label>
              <select className="field__control field__control--select" defaultValue={busqueda.tipo} {...campo('tipo')}>
                <option value="">Sin preferencia</option>
                {tipos.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              {error('tipo')}
            </div>
            <div className={fieldClass('comuna')}>
              <label className="field__label" htmlFor={`${id}-comuna`}>Comuna <span className="field__optional">(opcional)</span></label>
              <input className="field__control" type="text" maxLength={LIMITES_LEAD.comuna} defaultValue={busqueda.comuna} {...campo('comuna')} />
              {error('comuna')}
            </div>
            <div className={fieldClass('precio')}>
              <label className="field__label" htmlFor={`${id}-precio`}>Presupuesto <span className="field__optional">(opcional)</span></label>
              <input className="field__control" type="text" maxLength={LIMITES_LEAD.precio} defaultValue={busqueda.precio} {...campo('precio')} />
              {error('precio')}
            </div>
          </div>
        </fieldset>
      ) : null}

      <div className="lead-form__row">
        <div className={fieldClass('nombre')}>
          <label className="field__label" htmlFor={`${id}-nombre`}>
            Nombre
          </label>
          <input className="field__control" type="text" autoComplete="name" maxLength={LIMITES_LEAD.nombre} required {...campo('nombre')} />
          {error('nombre')}
        </div>
        <div className={fieldClass('telefono')}>
          <label className="field__label" htmlFor={`${id}-telefono`}>
            Teléfono <span className="field__optional">(opcional)</span>
          </label>
          <input className="field__control" type="tel" autoComplete="tel" inputMode="tel" maxLength={LIMITES_LEAD.telefono} {...campo('telefono')} />
          {error('telefono')}
        </div>
      </div>

      <div className={fieldClass('email')}>
        <label className="field__label" htmlFor={`${id}-email`}>
          Correo
        </label>
        <input className="field__control" type="email" autoComplete="email" maxLength={LIMITES_LEAD.email} required {...campo('email')} />
        {error('email')}
      </div>

      {pideFecha ? (
        <div className={fieldClass('fecha')}>
          <label className="field__label" htmlFor={`${id}-fecha`}>
            Fecha preferida para visitar <span className="field__optional">(opcional)</span>
          </label>
          <input className="field__control" type="date" {...campo('fecha')} />
          {error('fecha')}
        </div>
      ) : null}

      {variante !== 'tasacion' ? (
        <div className={fieldClass('mensaje')}>
          <label className="field__label" htmlFor={`${id}-mensaje`}>
            {esBusqueda ? 'Cuéntanos qué buscas' : 'Mensaje'} {variante === 'visita' ? <span className="field__optional">(opcional)</span> : null}
          </label>
          <textarea className="field__control field__control--textarea" rows={4} maxLength={LIMITES_LEAD.mensaje} required={variante === 'contacto' && !esBusqueda} {...campo('mensaje')} />
          {error('mensaje')}
        </div>
      ) : null}

      <div className="lead-form__honeypot" aria-hidden="true">
        <label htmlFor={`${id}-empresa`}>No completar</label>
        <input id={`${id}-empresa`} name="empresa" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className={`${fieldClass('acepto')} field--check`}>
        <label className="field__check" htmlFor={`${id}-acepto`}>
          <input type="checkbox" value="si" {...campo('acepto')} />
          <span>
            Autorizo a Cota Clara a contactarme por esta solicitud según su <Link href="/privacidad">política de privacidad</Link>.
          </span>
        </label>
        {error('acepto')}
      </div>

      {estado === 'error' ? (
        <p className="lead-form__alert" role="alert">
          {errorEnvio || 'No pudimos enviar tu solicitud. Inténtalo más tarde.'}
        </p>
      ) : null}

      <button type="submit" className="button button--primary button--block" disabled={estado === 'enviando'}>
        {estado === 'enviando' ? 'Enviando…' : textoBoton}
      </button>
    </form>
  );
}
