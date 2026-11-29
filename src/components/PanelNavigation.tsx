'use client';

import Link from 'next/link';
import { useSelectedLayoutSegments } from 'next/navigation';
import { useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '@/components/Icon';
import { Logo } from '@/components/Logo';

type Acceso = { href: string; texto: string; segmento?: string };

const principales: ReadonlyArray<Acceso> = [
  { href: '/panel', texto: 'Inicio' },
  { href: '/panel/publicaciones', texto: 'Publicaciones', segmento: 'publicaciones' },
  { href: '/panel/propiedades', texto: 'Propiedades', segmento: 'propiedades' },
  { href: '/panel/crm', texto: 'CRM', segmento: 'crm' },
];

const operacion: ReadonlyArray<Acceso> = [
  { href: '/panel/proyectos', texto: 'Proyectos y stock', segmento: 'proyectos' },
  { href: '/panel/solicitudes', texto: 'Solicitudes', segmento: 'solicitudes' },
  { href: '/panel/tareas', texto: 'Tareas', segmento: 'tareas' },
];

const recursos: ReadonlyArray<Acceso> = [
  { href: '/panel/fichas', texto: 'Fichas', segmento: 'fichas' },
  { href: '/panel/drive', texto: 'Drive', segmento: 'drive' },
];

const usuarios: Acceso = { href: '/panel/usuarios', texto: 'Usuarios', segmento: 'usuarios' };
const clave: Acceso = { href: '/panel/clave', texto: 'Mi contraseña', segmento: 'clave' };
const sitio: Acceso = { href: '/', texto: 'Ver sitio público' };

export function PanelNavigation({ administrador, sinResponder }: { administrador: boolean; sinResponder: number }) {
  const segmentos = useSelectedLayoutSegments();
  const segmento = segmentos[0] ?? null;
  const seccion = segmento === 'meta' || segmento === 'difusion' ? 'publicaciones' : segmento;
  const ubicacion = segmentos.length > 1 || seccion !== segmento ? 'location' : 'page';
  const [menuAbierto, mostrarMenu] = useState(false);
  const interruptor = useRef<HTMLButtonElement>(null);

  function cerrarConEscape(evento: KeyboardEvent<HTMLElement>) {
    if (evento.key === 'Escape' && menuAbierto && interruptor.current?.offsetParent) {
      mostrarMenu(false);
      interruptor.current.focus();
    }
  }

  function mostrarAccesos(accesos: ReadonlyArray<Acceso>, clase = 'panel-shell__lista') {
    return (
      <ul className={clase}>
        {accesos.map(({ href, texto, segmento: enlace }) => {
          const activo = href === '/panel' ? segmento === null : enlace === seccion;
          const contador = enlace === 'solicitudes' && sinResponder > 0;
          return (
            <li key={href}>
              <Link
                className="panel-shell__enlace"
                href={href}
                aria-current={activo ? ubicacion : undefined}
                onNavigate={() => mostrarMenu(false)}
              >
                {texto}
                {contador && (
                  <span className="panel-shell__contador">
                    {sinResponder}
                    <span className="visually-hidden"> sin responder</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <nav className="panel-shell__navegacion" aria-label="Panel corporativo" onKeyDown={cerrarConEscape}>
      <div className="panel-shell__navegacion-interior">
        <Link className="panel-shell__marca" href="/panel" aria-label="Cota Clara, inicio del panel">
          <Logo variant="negativo" />
        </Link>
        {mostrarAccesos(principales, 'panel-shell__lista panel-shell__lista--principal')}
        <button
          ref={interruptor}
          className="panel-shell__menu"
          type="button"
          aria-expanded={menuAbierto}
          aria-controls="panel-secciones"
          onClick={() => mostrarMenu((abierto) => !abierto)}
        >
          <Icon name={menuAbierto ? 'close' : 'menu'} />
          Más secciones
        </button>
        <div id="panel-secciones" className={`panel-shell__grupos${menuAbierto ? ' panel-shell__grupos--abierto' : ''}`}>
          <div className="panel-shell__grupo">
            <p className="panel-shell__grupo-titulo">Operación</p>
            {mostrarAccesos(operacion)}
          </div>
          <div className="panel-shell__grupo">
            <p className="panel-shell__grupo-titulo">Recursos</p>
            {mostrarAccesos(recursos)}
          </div>
          <div className="panel-shell__grupo">
            <p className="panel-shell__grupo-titulo">Cuenta</p>
            {mostrarAccesos(administrador ? [usuarios, clave, sitio] : [clave, sitio])}
          </div>
        </div>
      </div>
    </nav>
  );
}
