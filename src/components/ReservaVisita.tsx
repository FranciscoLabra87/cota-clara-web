'use client';

import Link from 'next/link';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import { normalizarCodigoBroker, PARAM_BROKER } from '@/lib/broker-codigo';
import { validarRut } from '@/lib/crypto';
import type { DiaDisponible, Sugerencia } from '@/features/agenda/reservas';

// Reserva de visita en dos pasos.
//
// Paso 1: los datos. Se mandan a /api/contacto, que los guarda y los deja en el
// CRM. Si la persona abandona acá, el equipo igual la puede llamar: por eso los
// datos van primero y el horario después, y no todo en un envío.
//
// Paso 2: el horario. La hora queda pendiente de confirmación. El calendario lo
// arma el servidor, que es el que sabe qué está tomado; acá solo se dibuja.

type Props = {
  /** El slug de la propiedad. El servidor lee de la base todo lo demás. */
  propiedad: string;
  titulo: string;
  /** Id del formulario, para enlazarlo desde la cabecera de la ficha. */
  ancla?: string;
};

type Paso = 'datos' | 'horario' | 'listo';
type Errores = Partial<Record<string, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LLAVE_BROKER = 'cota_broker';

const DIA_LARGO = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const DIA_CORTO = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', weekday: 'short', day: 'numeric' });
const MES_CORTO = new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', month: 'short' });

const comoFecha = (fecha: string) => new Date(`${fecha}T12:00:00Z`);
const largo = (fecha: string) => DIA_LARGO.format(comoFecha(fecha));

function brokerRecordado(): string {
  try {
    const guardado = normalizarCodigoBroker(sessionStorage.getItem(LLAVE_BROKER));
    if (guardado) return guardado;
    return normalizarCodigoBroker(new URLSearchParams(window.location.search).get(PARAM_BROKER));
  } catch {
    return '';
  }
}

function validarDatos(datos: Record<string, string>): Errores {
  const e: Errores = {};
  if ((datos.nombre ?? '').trim().length < 2) e.nombre = 'Escribe tu nombre y apellido.';
  if (!validarRut(datos.rut ?? '')) e.rut = 'Escribe tu RUT, con dígito verificador. Por ejemplo 12.345.678-5.';
  if (!EMAIL.test((datos.email ?? '').trim())) e.email = 'Escribe un correo válido, por ejemplo nombre@correo.cl.';
  if ((datos.telefono ?? '').replace(/\D/g, '').length < 8) e.telefono = 'Escribe un teléfono de contacto, con al menos 8 dígitos.';
  if (!datos.acepto) e.acepto = 'Necesitamos tu autorización para contactarte.';
  return e;
}

export function ReservaVisita({ propiedad, titulo, ancla }: Props) {
  const id = useId();
  const [paso, setPaso] = useState<Paso>('datos');
  const [errores, setErrores] = useState<Errores>({});
  const [trabajando, setTrabajando] = useState(false);
  const [alerta, setAlerta] = useState('');
  const [dias, setDias] = useState<DiaDisponible[]>([]);
  const [dia, setDia] = useState('');
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [reservado, setReservado] = useState<Sugerencia | null>(null);
  const [nombre, setNombre] = useState('');
  // La llave que entrega el primer paso. Vive solo en memoria: si la persona
  // recarga, vuelve a llenar los datos y se guarda otra solicitud.
  const clave = useRef('');

  /** El calendario lo pide el servidor recién cuando los datos ya están guardados. */
  async function cargarHorarios(): Promise<boolean> {
    try {
      const res = await fetch(`/api/reservas/disponibilidad?propiedad=${encodeURIComponent(propiedad)}`, { cache: 'no-store' });
      const cuerpo = (await res.json()) as { ok?: boolean; dias?: DiaDisponible[] };
      if (!res.ok || !cuerpo.ok || !cuerpo.dias?.length) {
        setAlerta('Guardamos tus datos, pero no pudimos cargar las horas disponibles. Te contactaremos para coordinar la visita.');
        return false;
      }
      setDias(cuerpo.dias);
      setDia(cuerpo.dias[0].fecha);
      return true;
    } catch {
      setAlerta('Guardamos tus datos, pero no pudimos cargar las horas disponibles. Te contactaremos para coordinar la visita.');
      return false;
    }
  }

  async function enviarDatos(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = Object.fromEntries(Array.from(new FormData(form).entries()).map(([k, v]) => [k, String(v)]));
    const nuevos = validarDatos(datos);
    setErrores(nuevos);
    const primero = Object.keys(nuevos)[0];
    if (primero) {
      form.querySelector<HTMLElement>(`[name="${primero}"]`)?.focus();
      return;
    }

    setTrabajando(true);
    setAlerta('');
    try {
      const res = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...datos,
          variante: 'visita',
          motivo: 'Agendar una reunión',
          propiedad,
          broker: brokerRecordado() || undefined,
        }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { ok?: boolean; clave?: string; error?: string };
      if (!res.ok || !cuerpo.ok) {
        setAlerta(cuerpo.error || 'No pudimos registrar tus datos. Inténtalo más tarde.');
        return;
      }
      setNombre(datos.nombre.trim());
      clave.current = cuerpo.clave ?? '';
      // Sin llave no hay segundo paso, pero los datos ya quedaron guardados.
      if (!clave.current) {
        setAlerta('Guardamos tus datos. Te contactaremos para coordinar el día y la hora de la visita.');
        return;
      }
      if (await cargarHorarios()) setPaso('horario');
    } catch {
      setAlerta('No pudimos registrar tus datos. Inténtalo más tarde.');
    } finally {
      setTrabajando(false);
    }
  }

  async function reservar(fecha: string, hora: string) {
    setTrabajando(true);
    setAlerta('');
    setSugerencias([]);
    try {
      const res = await fetch('/api/reservas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clave: clave.current, fecha, hora }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        motivo?: string;
        sugerencias?: Sugerencia[];
      };
      if (res.ok && cuerpo.ok) {
        setReservado({ fecha, hora });
        setPaso('listo');
        return;
      }
      setAlerta(cuerpo.error || 'No pudimos reservar esa hora.');
      if (cuerpo.sugerencias?.length) setSugerencias(cuerpo.sugerencias);
      // El calendario quedó viejo: se vuelve a pedir para no ofrecer lo tomado.
      if (cuerpo.motivo === 'ocupado') await cargarHorarios();
    } catch {
      setAlerta('No pudimos reservar esa hora. Inténtalo de nuevo.');
    } finally {
      setTrabajando(false);
    }
  }

  if (paso === 'listo' && reservado) {
    return (
      <div className="reserva reserva--listo" id={ancla} role="status">
        <span className="reserva__ok">
          <Icon name="check" />
        </span>
        <p className="reserva__titulo">Reservamos tu visita</p>
        <p className="reserva__intro">
          {largo(reservado.fecha)} a las {reservado.hora} h, hora de Chile.
        </p>
        <p className="reserva__nota">
          Queda a tu nombre mientras la confirmamos. Te escribimos a tu correo con el detalle y te confirmamos dentro de un día hábil.
        </p>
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

  if (paso === 'horario') {
    const horas = dias.find((d) => d.fecha === dia)?.bloques ?? [];
    return (
      <div className="reserva" id={ancla}>
        <div className="reserva__head">
          <p className="reserva__titulo">Elige el día y la hora</p>
          <p className="reserva__intro">
            Listo{nombre ? `, ${nombre.split(/\s+/)[0]}` : ''}. Tus datos quedaron registrados. Cada visita dura media hora y queda
            pendiente de confirmación.
          </p>
        </div>

        {alerta ? (
          <p className="reserva__alerta" role="alert">
            {alerta}
          </p>
        ) : null}

        {sugerencias.length ? (
          <div className="reserva__sugerencias">
            <p className="reserva__sugerencias-titulo">Horas libres más cercanas</p>
            <div className="reserva__horas">
              {sugerencias.map((s) => (
                <button
                  className="reserva__hora reserva__hora--sugerida"
                  key={`${s.fecha}-${s.hora}`}
                  type="button"
                  disabled={trabajando}
                  onClick={() => reservar(s.fecha, s.hora)}
                >
                  {DIA_CORTO.format(comoFecha(s.fecha))} · {s.hora}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <fieldset className="reserva__grupo">
          <legend className="field__label">Día</legend>
          <div className="reserva__dias">
            {dias.map((d) => (
              <button
                className={`reserva__dia${d.fecha === dia ? ' reserva__dia--activo' : ''}`}
                key={d.fecha}
                type="button"
                aria-pressed={d.fecha === dia}
                onClick={() => setDia(d.fecha)}
              >
                <span className="reserva__dia-semana">{DIA_CORTO.format(comoFecha(d.fecha))}</span>
                <span className="reserva__dia-mes">{MES_CORTO.format(comoFecha(d.fecha))}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="reserva__grupo">
          <legend className="field__label">Hora {dia ? <span className="field__optional">· {largo(dia)}</span> : null}</legend>
          <div className="reserva__horas">
            {horas.map((hora) => (
              <button className="reserva__hora" key={hora} type="button" disabled={trabajando} onClick={() => reservar(dia, hora)}>
                {hora}
              </button>
            ))}
          </div>
          {!horas.length ? <p className="reserva__nota">Ese día ya no tiene horas libres. Elige otro.</p> : null}
        </fieldset>

        <p className="reserva__nota">
          Si ninguna hora te acomoda, escríbenos y lo coordinamos: ya tenemos tus datos.
        </p>
      </div>
    );
  }

  return (
    <form className="reserva" id={ancla} noValidate onSubmit={enviarDatos} aria-labelledby={`${id}-titulo`}>
      <div className="reserva__head">
        <p className="reserva__titulo" id={`${id}-titulo`}>
          Reserva una visita
        </p>
        <p className="reserva__intro">{titulo}</p>
        <p className="reserva__pasos" aria-hidden="true">
          <span className="reserva__paso reserva__paso--activo">1 · Tus datos</span>
          <span className="reserva__paso">2 · Día y hora</span>
        </p>
      </div>

      <div className={fieldClass('nombre')}>
        <label className="field__label" htmlFor={`${id}-nombre`}>
          Nombre y apellido
        </label>
        <input className="field__control" type="text" autoComplete="name" {...campo('nombre')} />
        {error('nombre')}
      </div>

      <div className="reserva__fila">
        <div className={fieldClass('rut')}>
          <label className="field__label" htmlFor={`${id}-rut`}>
            RUT
          </label>
          <input className="field__control" type="text" inputMode="text" placeholder="12.345.678-5" {...campo('rut')} />
          {error('rut')}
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

      <div className="field">
        <label className="field__label" htmlFor={`${id}-mensaje`}>
          Mensaje <span className="field__optional">(opcional)</span>
        </label>
        <textarea className="field__control field__control--textarea" rows={3} maxLength={2000} {...campo('mensaje')} />
      </div>

      <div className="reserva__honeypot" aria-hidden="true">
        <label htmlFor={`${id}-empresa`}>No completar</label>
        <input id={`${id}-empresa`} name="empresa" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className={`${fieldClass('acepto')} field--check`}>
        <label className="field__check" htmlFor={`${id}-acepto`}>
          <input type="checkbox" value="si" {...campo('acepto')} />
          <span>
            Autorizo a Cota Clara a contactarme por esta visita según su <Link href="/contacto">política de privacidad</Link>.
          </span>
        </label>
        {error('acepto')}
      </div>

      {alerta ? (
        <p className="reserva__alerta" role="alert">
          {alerta}
        </p>
      ) : null}

      <button type="submit" className="button button--primary button--block" disabled={trabajando}>
        {trabajando ? 'Guardando…' : 'Continuar y elegir la hora'}
      </button>
    </form>
  );
}
