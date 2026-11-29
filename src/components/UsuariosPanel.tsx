'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import estilos from './UsuariosPanel.module.css';

export type UsuarioFila = {
  id: number;
  rut: string;
  nombre: string;
  email: string | null;
  rol: string;
  activo: number;
  password_temporal: number;
  ultimoIngreso: string | null;
};

type ClaveEntregada = { nombre: string; clave: string; propia?: boolean };
type Aviso = { texto: string; error?: boolean };

export function UsuariosPanel({ usuarios, yoId }: { usuarios: UsuarioFila[]; yoId: number }) {
  const id = useId();
  const router = useRouter();
  const [trabajando, setTrabajando] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [clave, setClave] = useState<ClaveEntregada | null>(null);
  const [accionesAbiertas, setAccionesAbiertas] = useState<number | null>(null);
  const claveRef = useRef<HTMLElement>(null);
  const avisoRef = useRef<HTMLParagraphElement>(null);
  const bloqueado = trabajando || Boolean(clave?.propia);

  useEffect(() => {
    if (clave) claveRef.current?.focus();
  }, [clave]);

  useEffect(() => {
    if (aviso) avisoRef.current?.focus();
  }, [aviso]);

  async function pedir(url: string, body?: unknown) {
    setAviso(null);
    setTrabajando(true);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body ?? {}),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setAviso({ texto: typeof cuerpo.error === 'string' ? cuerpo.error : 'No pudimos completar la acción.', error: true });
        return null;
      }
      return cuerpo;
    } catch {
      setAviso({ texto: 'No pudimos conectar. Intenta de nuevo.', error: true });
      return null;
    } finally {
      setTrabajando(false);
    }
  }

  async function crear(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const datos = new FormData(form);
    const cuerpo = await pedir('/api/panel/usuarios', {
      rut: datos.get('rut'),
      nombre: datos.get('nombre'),
      email: datos.get('email'),
      rol: datos.get('rol'),
    });
    if (typeof cuerpo?.clave_temporal === 'string') {
      setClave({ nombre: String(datos.get('nombre') ?? '').trim(), clave: cuerpo.clave_temporal });
      form.reset();
      router.refresh();
    }
  }

  async function restablecer(usuario: UsuarioFila) {
    const cuerpo = await pedir(`/api/panel/usuarios/${usuario.id}/reset-clave`);
    if (typeof cuerpo?.clave_temporal !== 'string') return;

    const propia = usuario.id === yoId;
    setClave({ nombre: usuario.nombre, clave: cuerpo.clave_temporal, propia });
    // Restablecer la cuenta propia cierra la sesión. La clave queda visible hasta copiarla.
    if (!propia) router.refresh();
  }

  async function cambiarRol(usuario: UsuarioFila) {
    const rol = usuario.rol === 'ADMIN' ? 'EDITOR' : 'ADMIN';
    if (await pedir(`/api/panel/usuarios/${usuario.id}/rol`, { rol })) {
      setAviso({ texto: `Rol actualizado para ${usuario.nombre}.` });
      router.refresh();
    }
  }

  async function cambiarEstado(usuario: UsuarioFila) {
    const activo = !usuario.activo;
    if (await pedir(`/api/panel/usuarios/${usuario.id}/estado`, { activo })) {
      setAviso({ texto: `Cuenta de ${usuario.nombre} ${activo ? 'activada' : 'desactivada'}.` });
      router.refresh();
    }
  }

  function ocultarClave() {
    if (clave?.propia) {
      router.replace('/acceso');
      return;
    }
    setClave(null);
  }

  return (
    <div className={estilos.pantalla}>
      <header className={estilos.cabecera}>
        <div>
          <h1 className="panel__title">Usuarios</h1>
          <p className={estilos.descripcion}>Gestiona las cuentas y los permisos del equipo.</p>
        </div>
        {clave?.propia ? null : <a className="button button--primary" href="#nueva-cuenta">Agregar cuenta</a>}
      </header>

      {clave ? (
        <section ref={claveRef} className={estilos.clave} tabIndex={-1} aria-labelledby={`${id}-clave`}>
          <h2 className={estilos.subtitulo} id={`${id}-clave`}>Contraseña temporal de {clave.nombre}</h2>
          <p className={estilos.valorClave}>{clave.clave}</p>
          <p className={estilos.descripcion}>
            {clave.propia
              ? 'Guárdala antes de volver a ingresar. Tendrás que cambiarla al entrar.'
              : 'Compártela por un medio seguro. Se muestra una sola vez y se cambia al entrar.'}
          </p>
          <button type="button" className="button button--outline" onClick={ocultarClave}>
            {clave.propia ? 'Ya la guardé, volver a ingresar' : 'Ya la guardé'}
          </button>
        </section>
      ) : null}

      {aviso ? (
        <p
          ref={avisoRef}
          tabIndex={-1}
          className={aviso.error ? estilos.error : estilos.aviso}
          role={aviso.error ? 'alert' : 'status'}
        >
          {aviso.texto}
        </p>
      ) : null}

      <section aria-labelledby={`${id}-cuentas`}>
        <div className={estilos.encabezadoSeccion}>
          <h2 className={estilos.subtitulo} id={`${id}-cuentas`}>Cuentas del equipo</h2>
          <p className={estilos.descripcion}>{usuarios.length} {usuarios.length === 1 ? 'cuenta' : 'cuentas'}</p>
        </div>
        <ul className={estilos.lista} role="list">
          {usuarios.map((usuario) => {
            const propia = usuario.id === yoId;
            const visible = accionesAbiertas === usuario.id;
            const accionesId = `${id}-acciones-${usuario.id}`;
            const estado = !usuario.activo ? 'inactiva' : usuario.password_temporal ? 'pendiente' : 'activa';

            return (
              <li className={estilos.fila} key={usuario.id}>
                <div className={estilos.identidad}>
                  <h3>{usuario.nombre}</h3>
                  <p className={estilos.rut}>{usuario.rut}{propia ? ' · Tu cuenta' : ''}</p>
                </div>
                <dl className={estilos.datos}>
                  <div>
                    <dt>Rol</dt>
                    <dd>{usuario.rol === 'ADMIN' ? 'Administrador' : 'Editor'}</dd>
                  </div>
                  <div>
                    <dt>Estado</dt>
                    <dd className={`${estilos.estado} ${estilos[estado]}`}>
                      {estado === 'inactiva' ? 'Desactivada' : estado === 'pendiente' ? 'Clave temporal pendiente' : 'Activa'}
                    </dd>
                  </div>
                  <div>
                    <dt>Último ingreso</dt>
                    <dd>{usuario.ultimoIngreso ?? 'Nunca'}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  className={`button button--outline button--sm ${estilos.controlAcciones}`}
                  aria-label={`Acciones de ${usuario.nombre}`}
                  aria-expanded={visible}
                  aria-controls={accionesId}
                  onClick={() => setAccionesAbiertas(visible ? null : usuario.id)}
                >
                  Acciones
                  <span className={estilos.flecha} aria-hidden="true" />
                </button>
                <div id={accionesId} className={estilos.acciones} hidden={!visible}>
                  <button
                    type="button"
                    className="button button--outline button--sm"
                    onClick={() => restablecer(usuario)}
                    disabled={bloqueado}
                  >
                    Restablecer contraseña
                  </button>
                  {propia ? null : (
                    <>
                      <button
                        type="button"
                        className="button button--outline button--sm"
                        onClick={() => cambiarRol(usuario)}
                        disabled={bloqueado}
                      >
                        {usuario.rol === 'ADMIN' ? 'Hacer editor' : 'Hacer administrador'}
                      </button>
                      <button
                        type="button"
                        className={`button button--outline button--sm ${usuario.activo ? estilos.desactivar : ''}`}
                        onClick={() => cambiarEstado(usuario)}
                        disabled={bloqueado}
                      >
                        {usuario.activo ? 'Desactivar cuenta' : 'Activar cuenta'}
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={estilos.nuevaCuenta} id="nueva-cuenta" aria-labelledby={`${id}-nueva`}>
        <div>
          <h2 className={estilos.subtitulo} id={`${id}-nueva`}>Agregar una cuenta</h2>
          <p className={estilos.descripcion}>Al crearla, obtendrás una contraseña temporal para compartir con la persona.</p>
        </div>
        <form className={estilos.formulario} onSubmit={crear}>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-nombre`}>Nombre</label>
            <input className="field__control" id={`${id}-nombre`} name="nombre" type="text" required disabled={bloqueado} />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-rut`}>RUT</label>
            <input
              className="field__control"
              id={`${id}-rut`}
              name="rut"
              type="text"
              placeholder="12.345.678-9"
              required
              disabled={bloqueado}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-email`}>
              Correo <span className="field__optional">(opcional)</span>
            </label>
            <input className="field__control" id={`${id}-email`} name="email" type="email" disabled={bloqueado} />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={`${id}-rol`}>Rol</label>
            <select
              className="field__control field__control--select"
              id={`${id}-rol`}
              name="rol"
              defaultValue="EDITOR"
              aria-describedby={`${id}-roles`}
              disabled={bloqueado}
            >
              <option value="EDITOR">Editor</option>
              <option value="ADMIN">Administrador</option>
            </select>
          </div>
          <p className={`field__hint ${estilos.ayudaRol}`} id={`${id}-roles`}>
            Los editores gestionan propiedades. Los administradores también gestionan las cuentas del equipo.
          </p>
          <button type="submit" className={`button button--primary ${estilos.submit}`} disabled={bloqueado}>
            Crear cuenta
          </button>
        </form>
      </section>
    </div>
  );
}
