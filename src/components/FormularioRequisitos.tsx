'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import { brokerRecordado, recordarBroker } from './LeadForm';
import { origenRecordado } from './RecordarOrigen';
import { formatearRut } from '@/lib/crypto';
import {
  errorDe,
  formatearMonto,
  leerMonto,
  MOTIVO_REQUISITOS,
  MOTIVO_VISITA,
  pasosPara,
  type Modalidad,
  type Perfil,
  type Respuestas,
} from '@/lib/requisitos';

const VACIAS: Respuestas = {
  nombre: '',
  email: '',
  rut: '',
  telefono: '',
  renta: '',
  modalidad: 'solo',
  renta2: '',
  proposito: '',
  financiamiento: '',
  uso: '',
  horario: '',
};

/** Lo que cambia de un perfil a otro, además de las preguntas. */
const TEXTOS: Record<Perfil, { titulo: string; bajada: string; autorizo: string }> = {
  arriendo: {
    titulo: 'Antes de tu visita',
    bajada: 'Cuéntanos un poco de ti y coordinamos la visita con respaldo.',
    autorizo: 'evaluar mi arriendo y contactarme',
  },
  venta: {
    titulo: 'Solicita tu visita',
    bajada: 'Cuéntanos qué buscas y cuándo te acomoda. Te confirmamos el día y la hora por WhatsApp.',
    autorizo: 'coordinar la visita y contactarme',
  },
  comercial: {
    titulo: 'Solicita tu visita',
    bajada: 'Cuéntanos para qué la buscas y cuándo te acomoda. Te confirmamos el día y la hora por WhatsApp.',
    autorizo: 'coordinar la visita y contactarme',
  },
};

/**
 * La propiedad por la que consulta la persona, leída en el servidor desde el
 * enlace (/requisitos/<slug>). Se le muestra arriba del formulario y viaja con
 * la solicitud, así nadie tiene que escribir por cuál viene.
 */
export type PropiedadConsultada = { slug: string; titulo: string; detalle: string };

/** Ordena lo escrito al salir del campo: el RUT con puntos y guion, los montos en pesos. */
function ordenar(campo: keyof Respuestas, valor: string): string {
  if (campo === 'rut' && valor.trim()) return formatearRut(valor);
  if (campo === 'renta' || campo === 'renta2') {
    const monto = leerMonto(valor);
    return monto === null ? valor : formatearMonto(monto);
  }
  return valor;
}

const FALTA_AUTORIZACION = 'Necesitamos tu autorización para usar estos datos y contactarte.';

const primerNombre = (nombre: string) => {
  const primero = nombre.trim().split(/\s+/)[0] ?? '';
  return /^\p{L}[\p{L}'’-]{1,29}$/u.test(primero) ? primero : '';
};

export function FormularioRequisitos({
  propiedad: consultada,
  perfil = 'arriendo',
}: {
  propiedad?: PropiedadConsultada;
  perfil?: Perfil;
}) {
  const id = useId();
  const [respuestas, setRespuestas] = useState<Respuestas>(VACIAS);
  const [indice, setIndice] = useState(0);
  const [error, setError] = useState('');
  const [acepto, setAcepto] = useState(false);
  const [estado, setEstado] = useState<'flujo' | 'enviando' | 'listo'>('flujo');
  const propiedad = consultada?.slug ?? '';
  const control = useRef<HTMLInputElement>(null);
  const iniciado = useRef(false);

  useEffect(() => {
    recordarBroker();
  }, []);

  const modalidad = respuestas.modalidad as Modalidad;
  const pasos = pasosPara(modalidad, perfil);
  const textos = TEXTOS[perfil];
  const paso = pasos[Math.min(indice, pasos.length - 1)];
  const ultimo = indice === pasos.length - 1;

  // Al cambiar de pregunta el cursor va al campo nuevo; en la primera carga no,
  // para que el teléfono no abra el teclado antes de que la persona lea.
  useEffect(() => {
    if (!iniciado.current) {
      iniciado.current = true;
      return;
    }
    control.current?.focus({ preventScroll: true });
  }, [indice]);

  // El agradecimiento es más bajo que el formulario: sin esto, en el teléfono
  // puede quedar fuera de la pantalla y parece que no pasó nada.
  useEffect(() => {
    if (estado === 'listo') document.getElementById(`${id}-listo`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [estado, id]);

  const escribir = (valor: string) => {
    setRespuestas((r) => ({ ...r, [paso.campo]: valor }));
    setError('');
  };

  async function enviar() {
    setEstado('enviando');
    try {
      const res = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variante: 'visita',
          motivo: perfil === 'arriendo' ? MOTIVO_REQUISITOS : MOTIVO_VISITA,
          nombre: respuestas.nombre,
          email: respuestas.email,
          telefono: respuestas.telefono,
          propiedad: propiedad || undefined,
          acepto: 'si',
          empresa: (document.getElementById(`${id}-empresa`) as HTMLInputElement | null)?.value ?? '',
          broker: brokerRecordado() || undefined,
          origen: origenRecordado() || undefined,
          ...(perfil === 'arriendo'
            ? {
                requisitos: {
                  rut: respuestas.rut,
                  renta: respuestas.renta,
                  modalidad: respuestas.modalidad,
                  renta2: modalidad === 'complementa' ? respuestas.renta2 : '',
                },
              }
            : {
                visita: {
                  perfil,
                  proposito: respuestas.proposito,
                  financiamiento: respuestas.financiamiento,
                  uso: respuestas.uso,
                  horario: respuestas.horario,
                },
              }),
        }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !cuerpo.ok) {
        setError(res.status === 422 && cuerpo.error ? cuerpo.error : (cuerpo.error ?? 'No pudimos enviar tus datos. Inténtalo de nuevo en unos minutos.'));
        setEstado('flujo');
        return;
      }
      setEstado('listo');
    } catch {
      setError('No pudimos enviar tus datos. Revisa tu conexión e inténtalo de nuevo.');
      setEstado('flujo');
    }
  }

  function avanzar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (estado !== 'flujo') return;
    const valor = ordenar(paso.campo, respuestas[paso.campo]);
    if (valor !== respuestas[paso.campo]) setRespuestas((r) => ({ ...r, [paso.campo]: valor }));
    const problema = errorDe(paso.campo, valor, modalidad);
    if (problema) {
      setError(problema);
      control.current?.focus();
      return;
    }
    if (!ultimo) {
      setIndice((i) => i + 1);
      setError('');
      return;
    }
    if (!acepto) {
      setError(FALTA_AUTORIZACION);
      return;
    }
    void enviar();
  }

  function volver() {
    if (indice === 0 || estado !== 'flujo') return;
    setIndice((i) => i - 1);
    setError('');
  }

  if (estado === 'listo') {
    const nombre = primerNombre(respuestas.nombre);
    return (
      <div className="requisitos__flujo requisitos__flujo--listo" id={`${id}-listo`} role="status">
        <span className="requisitos__listo-icono">
          <Icon name="check" />
        </span>
        <h2 className="requisitos__titulo">{nombre ? `¡Gracias, ${nombre}!` : '¡Gracias!'}</h2>
        <p className="requisitos__texto">
          Recibimos tus datos. Te escribiremos por WhatsApp dentro del próximo día hábil para coordinar la visita.
        </p>
        <Link className="button button--outline" href={propiedad ? `/propiedades/${propiedad}` : '/propiedades'}>
          {propiedad ? 'Volver a la propiedad' : 'Ver propiedades'}
        </Link>
      </div>
    );
  }

  const campoId = `${id}-${paso.campo}`;
  const errorId = `${id}-error`;
  // La falta de autorización no es culpa de la respuesta: el campo no se marca.
  const errorDelCampo = error !== '' && error !== FALTA_AUTORIZACION;

  return (
    <form className="requisitos__flujo" noValidate onSubmit={avanzar} aria-labelledby={`${id}-titulo`}>
      <div className="requisitos__cabeza">
        <h2 className="requisitos__titulo" id={`${id}-titulo`}>
          {textos.titulo}
        </h2>
        <p className="requisitos__texto">{textos.bajada}</p>
      </div>

      {consultada && (
        <div className="requisitos__propiedad">
          <span className="requisitos__propiedad-etiqueta">Consultas por</span>
          <strong className="requisitos__propiedad-titulo">{consultada.titulo}</strong>
          <span className="requisitos__propiedad-detalle">{consultada.detalle}</span>
        </div>
      )}

      <div className="requisitos__avance" aria-hidden="true">
        {pasos.map((p, n) => (
          <span key={p.campo} className={`requisitos__tramo${n < indice ? ' requisitos__tramo--hecho' : n === indice ? ' requisitos__tramo--actual' : ''}`} />
        ))}
      </div>
      <p className="requisitos__contador" aria-live="polite">
        Paso {indice + 1} de {pasos.length}
      </p>

      {paso.opciones ? (
        <fieldset className="requisitos__opciones" key={paso.campo}>
          <legend className="requisitos__pregunta">{paso.pregunta}</legend>
          {paso.ayuda ? <p className="field__hint">{paso.ayuda}</p> : null}
          {Object.entries(paso.opciones).map(([valor, etiqueta], n) => {
            const elegida = respuestas[paso.campo] === valor;
            return (
              <label key={valor} className={`requisitos__opcion${elegida ? ' requisitos__opcion--activa' : ''}`}>
                <input
                  ref={n === 0 ? control : undefined}
                  type="radio"
                  name={paso.campo}
                  value={valor}
                  checked={elegida}
                  onChange={() => escribir(valor)}
                />
                <span>{etiqueta}</span>
              </label>
            );
          })}
        </fieldset>
      ) : (
        <div className={`field requisitos__campo${errorDelCampo ? ' field--invalid' : ''}`}>
          <label className="requisitos__pregunta" htmlFor={campoId}>
            {paso.pregunta}
          </label>
          {paso.ayuda ? <p className="field__hint">{paso.ayuda}</p> : null}
          <input
            ref={control}
            key={paso.campo}
            id={campoId}
            className="field__control requisitos__control"
            type={paso.tipo ?? 'text'}
            inputMode={paso.inputMode}
            autoComplete={paso.autoComplete}
            maxLength={paso.max}
            placeholder={paso.placeholder}
            value={respuestas[paso.campo]}
            onChange={(e) => escribir(e.target.value)}
            onBlur={(e) => escribir(ordenar(paso.campo, e.target.value))}
            aria-invalid={errorDelCampo ? true : undefined}
            aria-describedby={errorDelCampo ? errorId : undefined}
          />
        </div>
      )}

      {ultimo ? (
        <div className="field field--check">
          <label className="field__check" htmlFor={`${id}-acepto`}>
            <input id={`${id}-acepto`} type="checkbox" checked={acepto} onChange={(e) => (setAcepto(e.target.checked), setError(''))} />
            <span>
              Autorizo a Cota Clara a usar estos datos para {textos.autorizo}, según su{' '}
              <Link href="/privacidad">política de privacidad</Link>.
            </span>
          </label>
        </div>
      ) : null}

      <p className="requisitos__error" id={errorId} role="alert">
        {error}
      </p>

      <div className="lead-form__honeypot" aria-hidden="true">
        <label htmlFor={`${id}-empresa`}>No completar</label>
        <input id={`${id}-empresa`} name="empresa" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="requisitos__acciones">
        {indice > 0 ? (
          <button type="button" className="button button--outline" onClick={volver} disabled={estado !== 'flujo'}>
            Atrás
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className="button button--primary" disabled={estado !== 'flujo'}>
          {estado === 'enviando' ? 'Enviando…' : ultimo ? 'Enviar mis datos' : 'Siguiente'}
          {estado === 'flujo' ? <Icon name={ultimo ? 'check' : 'arrow'} className="button__icon" /> : null}
        </button>
      </div>
    </form>
  );
}
