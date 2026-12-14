import type { Metadata } from 'next';
import Link from 'next/link';
import { CerrarSesion } from '@/components/CerrarSesion';
import { esAdmin, esBroker } from '@/lib/auth';
import { exigirSesionBasica } from '@/lib/guardias';
import { nombreRol } from '@/lib/roles';
import { solicitudesSinResponder } from '@/lib/solicitudes';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Panel',
  robots: { index: false, follow: false },
};

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  // Guardia de base. Cada página vuelve a pedir lo suyo con exigirSesion o
  // exigirAdmin: la autorización no se delega en un solo punto.
  const sesion = await exigirSesionBasica();
  const mostrarUsuarios = esAdmin(sesion.rol) && !sesion.password_temporal;
  // El broker es externo: ve fichas, proyectos, tareas y sus solicitudes.
  const broker = esBroker(sesion.rol);
  const equipo = !broker && !sesion.password_temporal;
  // El contador es un aviso: si la base no responde, el panel igual se muestra.
  // Al broker se le cuentan solo las suyas.
  const sinResponder = sesion.password_temporal
    ? 0
    : await solicitudesSinResponder(broker ? sesion.usuario_id : undefined).catch(() => 0);

  return (
    <div className="panel">
      <div className="panel__bar">
        <div className="panel__bar-inner container">
          <div className="panel__identidad">
            <p className="panel__eyebrow">Panel interno</p>
            <p className="panel__usuario">
              {sesion.nombre} · {nombreRol(sesion.rol)}
            </p>
          </div>
          <nav className="panel__nav" aria-label="Panel">
            <Link className="panel__nav-link" href="/panel">
              Inicio
            </Link>
            {equipo ? (
              <>
                <Link className="panel__nav-link" href="/panel/propiedades">
                  Propiedades
                </Link>
                <Link className="panel__nav-link" href="/panel/crm">
                  CRM
                </Link>
                <Link className="panel__nav-link" href="/panel/leads">
                  Agenda de leads
                </Link>
                <Link className="panel__nav-link" href="/panel/marketing">
                  Marketing
                </Link>
              </>
            ) : null}
            {sesion.password_temporal ? null : (
              <>
                <Link className="panel__nav-link" href="/panel/proyectos">
                  Proyectos
                </Link>
                <Link className="panel__nav-link" href="/panel/tareas">
                  Tareas
                </Link>
                <Link className="panel__nav-link" href="/panel/solicitudes">
                  Solicitudes
                  {sinResponder > 0 ? (
                    <span className="panel__contador" title={`${sinResponder} sin responder`}>
                      {sinResponder}
                      <span className="visually-hidden"> sin responder</span>
                    </span>
                  ) : null}
                </Link>
                <Link className="panel__nav-link" href="/panel/fichas">
                  Fichas
                </Link>
              </>
            )}
            {equipo ? (
              <Link className="panel__nav-link" href="/panel/drive">
                Drive
              </Link>
            ) : null}
            {/* Lo de administrador va junto: gestionar cuentas y publicar
                hacia afuera son las dos cosas que no puede hacer un EDITOR. */}
            {mostrarUsuarios ? (
              <>
                <Link className="panel__nav-link" href="/panel/usuarios">
                  Usuarios
                </Link>
                <Link className="panel__nav-link" href="/panel/redes">
                  Redes
                </Link>
              </>
            ) : null}
            <CerrarSesion />
          </nav>
        </div>
      </div>
      <div className="panel__body container">{children}</div>
    </div>
  );
}
