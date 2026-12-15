'use client';

import Link from 'next/link';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import { origenRecordado } from './RecordarOrigen';
import { normalizarCodigoBroker, PARAM_BROKER } from '@/lib/broker-codigo';
import { comunas } from '@/data/site';
import { tipos } from '@/data/properties';
import { COMUNAS_PROPIETARIO, INTENCIONES_PROPIETARIO, OFERTA_ESTIMACION, OTRA_COMUNA, PLAZO_ESTIMACION } from '@/lib/propietarios';

/**
 * `propietario` es el de la landing /propietarios: viaja al servidor como una
 * tasación con `oferta`, y el servidor arma su motivo (src/lib/propietarios.ts).
 */
type Variante = 'tasacion' | 'contacto' | 'visita' | 'propietario';

type Props = {
  variante: Variante;
  titulo: string;
  bajada?: string;
  propiedad?: string;
  boton?: string;
  /** Opciones de «¿Qué necesitas?»; la segunda pide fecha. Solo en la ficha. */
  motivos?: readonly string[];
  /**
   * Id del formulario, para enlazarlo desde la página. `#<ancla>` lleva al
   * formulario y `#<ancla>-reunion` además elige la segunda opción de motivos.
   */
  ancla?: string;
};

type Errores = Partial<Record<string, string>>;

// El broker externo comparte la ficha con su código en el enlace
// (?b=CODIGO). Se guarda en la pestaña para que siga valiendo si la persona
// navega a otra página antes de escribir, y el servidor lo resuelve: acá no
// se sabe de quién es ni si existe.
const LLAVE_BROKER = 'cota_broker';

export function recordarBroker() {
  try {
    const codigo = normalizarCodigoBroker(new URLSearchParams(window.location.search).get(PARAM_BROKER));
    if (codigo) sessionStorage.setItem(LLAVE_BROKER, codigo);
  } catch {
    // Sin sessionStorage (modo privado estricto) la solicitud entra sin broker.
  }
}

export function brokerRecordado(): string {
  try {
    return normalizarCodigoBroker(sessionStorage.getItem(LLAVE_BROKER));
  } catch {
    return '';
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validar(datos: Record<string, string>, variante: Variante): Errores {
  const e: Errores = {};
  if ((datos.nombre ?? '').trim().length < 2) e.nombre = 'Escribe tu nombre.';
  if (!EMAIL.test((datos.email ?? '').trim())) e.email = 'Escribe un correo válido, por ejemplo nombre@correo.cl.';
  const fono = (datos.telefono ?? '').replace(/\D/g, '');
  if (variante === 'propietario' && !fono) e.telefono = 'Escribe un teléfono para llamarte o escribirte por WhatsApp.';
  else if (fono && fono.length < 8) e.telefono = 'Revisa el teléfono: debe tener al menos 8 dígitos.';
  if (variante === 'propietario' && !datos.motivo) e.motivo = 'Elige si quieres vender o arrendar.';
  if (variante === 'tasacion' || variante === 'propietario') {
    if (!datos.tipo) e.tipo = 'Elige el tipo de propiedad.';
    if (!datos.comuna) e.comuna = 'Elige la comuna.';
  }
  if (variante === 'contacto' && (datos.mensaje ?? '').trim().length < 10) {
    e.mensaje = 'Cuéntanos brevemente qué necesitas (al menos 10 caracteres).';
  }
  if (!datos.acepto) e.acepto = 'Necesitamos tu autorización para contactarte.';
  return e;
}

export function LeadForm({ variante, titulo, bajada, propiedad, boton, motivos, ancla }: Props) {
  const id = useId();
  const [estado, setEstado] = useState<'inicial' | 'enviando' | 'listo' | 'error'>('inicial');
  const [errores, setErrores] = useState<Errores>({});
  const propietario = variante === 'propietario';
  // Las opciones de «¿Qué necesitas?»: las de la ficha, o vender y arrendar en
  // la landing de propietarios, donde no se marca ninguna de entrada.
  const opciones = propietario ? INTENCIONES_PROPIETARIO : motivos;
  const [motivo, setMotivo] = useState(propietario ? '' : (motivos?.[0] ?? ''));
  const pideFecha = variante === 'visita' && (!motivos || motivo === motivos[1]);

  useEffect(recordarBroker, []);

  // Los botones de la cabecera de la ficha enlazan acá. El navegador ya hace
  // el scroll; esto elige el motivo y deja el cursor en el nombre.
  useEffect(() => {
    if (!ancla || !motivos) return;
    const leer = () => {
      const hash = window.location.hash;
      if (hash !== `#${ancla}` && hash !== `#${ancla}-reunion`) return;
      if (hash === `#${ancla}-reunion`) setMotivo(motivos[1]);
      document.getElementById(`${id}-nombre`)?.focus({ preventScroll: true });
    };
    leer();
    window.addEventListener('hashchange', leer);
    return () => window.removeEventListener('hashchange', leer);
  }, [ancla, motivos, id]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = Object.fromEntries(Array.from(new FormData(form).entries()).map(([k, v]) => [k, String(v)]));
    const nuevos = validar(datos, variante);
    setErrores(nuevos);
    if (Object.keys(nuevos).length) {
      // El foco va al primer error en el orden de la pantalla, no en el de la validación.
      const primero = Array.from(form.elements).find((el) => (el as HTMLInputElement).name in nuevos);
      (primero as HTMLElement | undefined)?.focus();
      return;
    }
    setEstado('enviando');
    try {
      const res = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...datos,
          variante: propietario ? 'tasacion' : variante,
          oferta: propietario ? OFERTA_ESTIMACION : undefined,
          propiedad,
          broker: brokerRecordado() || undefined,
          origen: origenRecordado() || undefined,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      if (propietario) setMotivo('');
      setEstado('listo');
    } catch {
      setEstado('error');
    }
  }

  if (estado === 'listo') {
    return (
      <div className="lead-form lead-form--done" role="status">
        <span className="lead-form__done-icon">
          <Icon name="check" />
        </span>
        <p className="lead-form__title">Recibimos tu solicitud</p>
        <p className="lead-form__intro">
          {propietario
            ? `Te contactaremos dentro del próximo día hábil para confirmar los datos de tu propiedad, y te enviaremos la estimación dentro de las ${PLAZO_ESTIMACION} siguientes.`
            : 'Te contactaremos dentro del próximo día hábil para coordinar los siguientes pasos.'}
        </p>
        <button type="button" className="button button--outline" onClick={() => setEstado('inicial')}>
          Enviar otra solicitud
        </button>
      </div>
    );
  }

  const campo = (name: string) => ({
    id: `${id}-${name}`,
    name,
    'aria-invalid': errores[name] ? true : undefined,
    'aria-describedby': errores[name] ? `${id}-${name}-error` : undefined,
  });
  const error = (name: string) =>
    errores[name] ? (
      <span className="field__error" id={`${id}-${name}-error`}>
        {errores[name]}
      </span>
    ) : null;
  const fieldClass = (name: string) => `field${errores[name] ? ' field--invalid' : ''}`;

  return (
    <form className="lead-form" id={ancla} method="post" action="/api/contacto" noValidate onSubmit={onSubmit} aria-labelledby={`${id}-titulo`}>
      {ancla ? <div className="lead-form__ancla" id={`${ancla}-reunion`} /> : null}
      <div className="lead-form__head">
        <p className="lead-form__title" id={`${id}-titulo`}>
          {titulo}
        </p>
        {bajada ? <p className="lead-form__intro">{bajada}</p> : null}
      </div>

      {opciones ? (
        <fieldset
          className="lead-form__motivos"
          aria-invalid={errores.motivo ? true : undefined}
          aria-describedby={errores.motivo ? `${id}-motivo-error` : undefined}
        >
          <legend className="field__label">{propietario ? '¿Qué quieres hacer?' : '¿Qué necesitas?'}</legend>
          {opciones.map((m) => (
            <label key={m} className={`lead-form__motivo${motivo === m ? ' lead-form__motivo--activo' : ''}`}>
              <input type="radio" name="motivo" value={m} checked={motivo === m} onChange={() => setMotivo(m)} />
              <span>{m}</span>
            </label>
          ))}
          {error('motivo')}
        </fieldset>
      ) : null}

      {variante === 'tasacion' || propietario ? (
        <div className="lead-form__row">
          <div className={fieldClass('tipo')}>
            <label className="field__label" htmlFor={`${id}-tipo`}>
              Tipo de propiedad
            </label>
            <select className="field__control field__control--select" defaultValue="" {...campo('tipo')}>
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
            <select className="field__control field__control--select" defaultValue="" {...campo('comuna')}>
              <option value="">Elige una opción</option>
              {(propietario ? COMUNAS_PROPIETARIO : comunas).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              {propietario ? <option value={OTRA_COMUNA}>{OTRA_COMUNA}</option> : <option value="Otra">Otra comuna</option>}
            </select>
            {error('comuna')}
          </div>
          {propietario ? null : (
            <div className="field">
              <label className="field__label" htmlFor={`${id}-motivo`}>
                Motivo
              </label>
              <select className="field__control field__control--select" defaultValue="Vender" {...campo('motivo')}>
                <option>Vender</option>
                <option>Arrendar</option>
                <option>Herencia o partición</option>
                <option>Comprar con respaldo</option>
                <option>Otro</option>
              </select>
            </div>
          )}
        </div>
      ) : null}

      <div className="lead-form__row">
        <div className={fieldClass('nombre')}>
          <label className="field__label" htmlFor={`${id}-nombre`}>
            Nombre
          </label>
          <input className="field__control" type="text" autoComplete="name" {...campo('nombre')} />
          {error('nombre')}
        </div>
        <div className={fieldClass('telefono')}>
          <label className="field__label" htmlFor={`${id}-telefono`}>
            {propietario ? 'Teléfono o WhatsApp' : <>Teléfono <span className="field__optional">(opcional)</span></>}
          </label>
          <input className="field__control" type="tel" autoComplete="tel" inputMode="tel" {...campo('telefono')} />
          {error('telefono')}
        </div>
      </div>

      <div className={fieldClass('email')}>
        <label className="field__label" htmlFor={`${id}-email`}>
          Correo
        </label>
        <input className="field__control" type="email" autoComplete="email" {...campo('email')} />
        {error('email')}
      </div>

      {pideFecha ? (
        <div className="field">
          <label className="field__label" htmlFor={`${id}-fecha`}>
            Fecha preferida <span className="field__optional">(opcional)</span>
          </label>
          <input className="field__control" type="date" {...campo('fecha')} />
        </div>
      ) : null}

      {variante !== 'tasacion' ? (
        <div className={fieldClass('mensaje')}>
          <label className="field__label" htmlFor={`${id}-mensaje`}>
            {propietario ? 'Cuéntanos de tu propiedad' : 'Mensaje'}{' '}
            {variante === 'visita' || propietario ? <span className="field__optional">(opcional)</span> : null}
          </label>
          <textarea className="field__control field__control--textarea" rows={propietario ? 3 : 4} {...campo('mensaje')} />
          {propietario ? (
            <span className="field__hint">Metros cuadrados, dormitorios, estacionamiento o estado: nos ayuda a estimar mejor.</span>
          ) : null}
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
          No pudimos enviar tu solicitud. Inténtalo más tarde.
        </p>
      ) : null}

      <button type="submit" className="button button--primary button--block" disabled={estado === 'enviando'}>
        {estado === 'enviando' ? 'Enviando…' : boton ?? 'Enviar'}
      </button>
    </form>
  );
}
