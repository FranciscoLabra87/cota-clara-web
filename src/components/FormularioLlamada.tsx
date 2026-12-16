'use client';

import Link from 'next/link';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import { brokerRecordado, recordarBroker } from './LeadForm';
import { origenRecordado } from './RecordarOrigen';
import { COMUNAS_LLAMADA, OFERTA_LLAMADA, OPERACIONES_LLAMADA, SEGMENTOS_LLAMADA, validarLlamada } from '@/lib/llamada';

// «Te llamamos»: cuatro preguntas y un ejecutivo llama. Entra por
// /api/contacto como una consulta con `oferta: 'llamada'`; la operación viaja
// en `motivo` y residencial o comercial en `tipo`, y el servidor las valida
// contra las mismas listas (src/lib/llamada.ts).

type Errores = Partial<Record<string, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function validar(datos: Record<string, string>): Errores {
  const e: Errores = validarLlamada({
    operacion: datos.motivo ?? '',
    segmento: datos.tipo ?? '',
    comuna: datos.comuna ?? '',
    telefono: datos.telefono ?? '',
  });
  // El formulario nombra sus campos como los guarda el servidor.
  const errores: Errores = { motivo: e.operacion, tipo: e.segmento, comuna: e.comuna, telefono: e.telefono };
  if ((datos.nombre ?? '').trim().length < 2) errores.nombre = 'Escribe tu nombre.';
  if (!EMAIL.test((datos.email ?? '').trim())) errores.email = 'Escribe un correo válido, por ejemplo nombre@correo.cl.';
  if (!datos.acepto) errores.acepto = 'Necesitamos tu autorización para llamarte.';
  return Object.fromEntries(Object.entries(errores).filter(([, v]) => v));
}

export function FormularioLlamada() {
  const id = useId();
  const [estado, setEstado] = useState<'inicial' | 'enviando' | 'listo' | 'error'>('inicial');
  const [errores, setErrores] = useState<Errores>({});
  const [operacion, setOperacion] = useState('');
  const [segmento, setSegmento] = useState('');

  useEffect(recordarBroker, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = Object.fromEntries(Array.from(new FormData(form).entries()).map(([k, v]) => [k, String(v)]));
    const nuevos = validar(datos);
    setErrores(nuevos);
    if (Object.keys(nuevos).length) {
      // El foco va al primer error en el orden de la pantalla.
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
          variante: 'contacto',
          oferta: OFERTA_LLAMADA,
          broker: brokerRecordado() || undefined,
          origen: origenRecordado() || undefined,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      form.reset();
      setOperacion('');
      setSegmento('');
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
        <p className="lead-form__title">Recibimos tus datos</p>
        <p className="lead-form__intro">Un ejecutivo de Cota Clara te llamará dentro del próximo día hábil.</p>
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

  // Las dos preguntas de opciones se dibujan igual que los motivos de la ficha.
  const opciones = (name: string, leyenda: string, lista: readonly string[], valor: string, elegir: (v: string) => void) => (
    <fieldset
      className="lead-form__motivos"
      aria-invalid={errores[name] ? true : undefined}
      aria-describedby={errores[name] ? `${id}-${name}-error` : undefined}
    >
      <legend className="field__label field__label--pregunta">{leyenda}</legend>
      {lista.map((o) => (
        <label key={o} className={`lead-form__motivo${valor === o ? ' lead-form__motivo--activo' : ''}`}>
          <input type="radio" name={name} value={o} checked={valor === o} onChange={() => elegir(o)} />
          <span>{o}</span>
        </label>
      ))}
      {error(name)}
    </fieldset>
  );

  return (
    <form className="lead-form" method="post" action="/api/contacto" noValidate onSubmit={onSubmit} aria-labelledby={`${id}-titulo`}>
      <div className="lead-form__head">
        <p className="lead-form__title" id={`${id}-titulo`}>
          Te llamamos
        </p>
        <p className="lead-form__intro">Cuatro preguntas y un ejecutivo te llama dentro de un día hábil.</p>
      </div>

      {opciones('motivo', '1. ¿Qué necesitas?', OPERACIONES_LLAMADA, operacion, setOperacion)}
      {opciones('tipo', '2. ¿Residencial o comercial?', SEGMENTOS_LLAMADA, segmento, setSegmento)}

      <div className={fieldClass('comuna')}>
        <label className="field__label field__label--pregunta" htmlFor={`${id}-comuna`}>
          3. ¿En qué sector?
        </label>
        <select className="field__control field__control--select" defaultValue="" {...campo('comuna')}>
          <option value="">Elige la comuna</option>
          {COMUNAS_LLAMADA.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        {error('comuna')}
      </div>

      <fieldset className="lead-form__grupo">
        <legend className="field__label field__label--pregunta">4. ¿Cómo te contactamos?</legend>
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
              Teléfono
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
      </fieldset>

      <div className="lead-form__honeypot" aria-hidden="true">
        <label htmlFor={`${id}-empresa`}>No completar</label>
        <input id={`${id}-empresa`} name="empresa" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className={`${fieldClass('acepto')} field--check`}>
        <label className="field__check" htmlFor={`${id}-acepto`}>
          <input type="checkbox" value="si" {...campo('acepto')} />
          <span>
            Autorizo a Cota Clara a llamarme por esta solicitud según su <Link href="/privacidad">política de privacidad</Link>.
          </span>
        </label>
        {error('acepto')}
      </div>

      {estado === 'error' ? (
        <p className="lead-form__alert" role="alert">
          No pudimos enviar tus datos. Inténtalo más tarde o escríbenos por WhatsApp.
        </p>
      ) : null}

      <button type="submit" className="button button--primary button--block" disabled={estado === 'enviando'}>
        {estado === 'enviando' ? 'Enviando…' : 'Quiero que me llamen'}
      </button>
    </form>
  );
}
