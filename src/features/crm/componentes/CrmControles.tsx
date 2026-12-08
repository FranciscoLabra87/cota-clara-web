'use client';

import { useId, useState } from 'react';
import { CANALES, ETAPAS, nombreSemaforo, PLAZOS, RENTAS, SEMAFOROS, VALORACIONES, type Interesado, type Semaforo } from '../modelo';

type PropiedadCrm = { id: number; titulo: string };

const PEDIR_CORREO = 'Hola, soy del equipo de Cota Clara. ¿Me compartes tu correo para continuar con tu consulta? Si también quieres recibir novedades y campañas de propiedades por correo, por favor confírmamelo.';

export function contactoCrm(telefono: string) {
  const numero = telefono.trim();
  if (!/^\+?[\d\s().-]+$/.test(numero)) return {};
  const digitos = numero.replace(/\D/g, '');
  if (digitos.length < 5) return {};

  const internacional = numero.startsWith('+') || digitos.startsWith('00');
  const completo = digitos.startsWith('00') ? digitos.slice(2) : digitos;
  const llamada = `tel:${internacional ? '+' : ''}${completo}`;
  let whatsapp = completo;
  if (!internacional && !/^56\d{9}$/.test(completo)) {
    if (!/^\d{9}$/.test(completo)) return { llamada };
    whatsapp = `56${completo}`;
  }
  return { llamada, whatsapp: /^[1-9]\d{6,14}$/.test(whatsapp) ? `https://wa.me/${whatsapp}` : undefined };
}

export function datosFicha(form: HTMLFormElement) {
  const campos = new FormData(form);
  const modificado = campos.has('marketingEditado');
  const aceptaMarketing = campos.has('aceptaMarketing');
  campos.delete('marketingEditado');
  campos.delete('aceptaMarketing');
  return { ...Object.fromEntries(campos), ...(modificado ? { aceptaMarketing } : {}) } as Record<string, FormDataEntryValue | boolean>;
}

export function CrmSemaforo({ valor }: { valor: Semaforo }) {
  return <span className={`crm__semaforo crm__semaforo--${valor}`}>{nombreSemaforo(valor)}</span>;
}

export function CrmCampos({ interesado, propiedades, disabled }: {
  interesado?: Omit<Interesado, 'creadoEn'>;
  propiedades?: PropiedadCrm[];
  disabled: boolean;
}) {
  const id = useId();
  const [telefono, setTelefono] = useState(interesado?.telefono ?? '');
  const [email, setEmail] = useState(interesado?.email ?? '');
  const [permiso, setPermiso] = useState<{ email: string; aceptado: boolean } | null>(null);
  const emailNormalizado = email.trim().toLowerCase();
  const permisoEditado = permiso?.email === emailNormalizado;
  const permisoOriginal = interesado?.email.toLowerCase() === emailNormalizado && interesado.aceptaMarketing;
  const whatsapp = contactoCrm(telefono).whatsapp;

  return (
    <fieldset className="crm__campos" disabled={disabled} aria-label="Datos del interesado">
      {propiedades ? (
        <div className="field crm__campo--ancho">
          <label className="field__label" htmlFor={`${id}-propiedad`}>Propiedad de origen</label>
          <select className="field__control field__control--select" id={`${id}-propiedad`} name="propiedadId" defaultValue="" required>
            <option value="" disabled>Selecciona la propiedad</option>
            {propiedades.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
          </select>
        </div>
      ) : null}
      <div className="field">
        <label className="field__label" htmlFor={`${id}-nombre`}>Nombre</label>
        <input className="field__control" id={`${id}-nombre`} name="nombre" defaultValue={interesado?.nombre} required minLength={2} maxLength={120} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-telefono`}>Teléfono</label>
        <input className="field__control" id={`${id}-telefono`} name="telefono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={40} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-email`}>Correo</label>
        <input
          className="field__control"
          id={`${id}-email`}
          name="email"
          type="email"
          value={email}
          required={!interesado || Boolean(interesado.email)}
          maxLength={160}
          onChange={(e) => setEmail(e.target.value)}
        />
        {!email.trim() && whatsapp ? (
          <a className="crm__pedir-correo" href={`${whatsapp}?text=${encodeURIComponent(PEDIR_CORREO)}`} target="_blank" rel="noopener noreferrer">
            Pedir correo por WhatsApp
          </a>
        ) : null}
      </div>
      {interesado?.canal !== 'web' ? (
        <div className="field">
          <label className="field__label" htmlFor={`${id}-canal`}>Canal de origen</label>
          <select className="field__control field__control--select" id={`${id}-canal`} name="canal" defaultValue={interesado?.canal ?? 'manual'}>
            {CANALES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
      ) : null}
      <label className="field__check crm__campo--ancho crm__permiso">
        <input
          type="checkbox"
          name="aceptaMarketing"
          checked={permisoEditado ? permiso.aceptado : permisoOriginal}
          disabled={!emailNormalizado}
          onChange={(e) => setPermiso({ email: emailNormalizado, aceptado: e.target.checked })}
        />
        <span>El cliente aceptó recibir novedades y campañas por correo</span>
      </label>
      {!interesado || permisoEditado ? <input type="hidden" name="marketingEditado" value="1" /> : null}
      <div className="field">
        <label className="field__label" htmlFor={`${id}-perfil`}>Perfil profesional</label>
        <input className="field__control" id={`${id}-perfil`} name="perfilProfesional" defaultValue={interesado?.perfilProfesional} maxLength={160} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-sector`}>Sector que busca</label>
        <input className="field__control" id={`${id}-sector`} name="sector" defaultValue={interesado?.sector} maxLength={160} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-renta`}>Cumplimiento de renta</label>
        <select className="field__control field__control--select" id={`${id}-renta`} name="renta" defaultValue={interesado?.renta ?? 'sin_evaluar'}>
          {RENTAS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-plazo`}>Plazo de búsqueda</label>
        <select className="field__control field__control--select" id={`${id}-plazo`} name="plazo" defaultValue={interesado?.plazo ?? 'sin_definir'}>
          {PLAZOS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select>
      </div>
      {!interesado ? (
        <div className="field">
          <label className="field__label" htmlFor={`${id}-etapa`}>Etapa</label>
          <select className="field__control field__control--select" id={`${id}-etapa`} name="etapa" defaultValue="nuevo">
            {ETAPAS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>
        </div>
      ) : null}
      <div className={interesado ? 'field crm__campo--ancho' : 'field'}>
        <label className="field__label" htmlFor={`${id}-semaforo`}>Semáforo de colaboración</label>
        <select
          className="field__control field__control--select"
          id={`${id}-semaforo`}
          name="semaforo"
          aria-describedby={`${id}-semaforo-ayuda`}
          defaultValue={interesado?.semaforo ?? 'sin_evaluar'}
        >
          {SEMAFOROS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <span className="field__hint" id={`${id}-semaforo-ayuda`}>Marca amarillo si quiere colaborar y expresa dudas o molestia.</span>
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-problema`}>Problema o freno</label>
        <textarea
          className="field__control"
          id={`${id}-problema`}
          name="problema"
          defaultValue={interesado?.problema}
          rows={3}
          maxLength={600}
          placeholder="Ej. Enviará los documentos. Le molestó que se los pidieran de nuevo."
        />
      </div>
      <div className="field">
        <label className="field__label" htmlFor={`${id}-diagnostico`}>Diagnóstico de búsqueda</label>
        <textarea
          className="field__control"
          id={`${id}-diagnostico`}
          name="diagnostico"
          defaultValue={interesado?.diagnostico}
          rows={3}
          maxLength={600}
          placeholder="Ej. Busca una casa en Quilpué y quiere coordinar una visita."
        />
      </div>
      <fieldset className="crm__valoracion crm__campo--ancho">
        <legend className="field__label">Cómo fue la conversación</legend>
        <div className="crm__caritas">
          {VALORACIONES.map((v) => (
            <label key={v.value} className="crm__carita">
              <input type="radio" name="valoracion" value={v.value} defaultChecked={(interesado?.valoracion ?? 'sin_valorar') === v.value} />
              {v.emoji ? <span className="crm__carita-emoji" aria-hidden="true">{v.emoji}</span> : null}
              <span>{v.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {!interesado ? (
        <div className="field crm__campo--ancho">
          <label className="field__label" htmlFor={`${id}-nota`}>Primera nota <span className="field__optional">(opcional)</span></label>
          <textarea className="field__control" id={`${id}-nota`} name="nota" rows={3} maxLength={2000} />
        </div>
      ) : null}
    </fieldset>
  );
}
