import type { Metadata } from 'next';
import Link from 'next/link';
import { CerrarSesion } from '@/components/CerrarSesion';
import { esAdmin } from '@/lib/auth';
import { modulosGestion } from '@/lib/gestion/acceso';
import { exigirSesionBasica } from '@/lib/guardias';
import { solicitudesSinResponder } from '@/lib/solicitudes';
import '@/styles/blocks/panel.css';
import '@/styles/blocks/unidades.css';
import '@/styles/blocks/capacidad.css';
import '@/styles/blocks/drive.css';
import '@/styles/blocks/crm.css';
import '@/styles/blocks/tareas.css';
import '@/styles/blocks/ficha-comercial.css';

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
  // El contador es un aviso: si la base no responde, el panel igual se muestra.
  const [sinResponder, gestion] = sesion.password_temporal
    ? [0, { difusion: false, meta: false }] as const
    : await Promise.all([solicitudesSinResponder().catch(() => 0), modulosGestion()]);

  return (
    <div className="panel">
      <div className="panel__bar">
        <div className="panel__bar-inner container">
          <div className="panel__identidad">
            <p className="panel__eyebrow">Panel interno</p>
            <p className="panel__usuario">
              {sesion.nombre} · {sesion.rol === 'ADMIN' ? 'Administrador' : 'Editor'}
            </p>
          </div>
          <nav className="panel__nav" aria-label="Panel">
            <Link className="panel__nav-link" href="/panel">
              Inicio
            </Link>
            {sesion.password_temporal ? null : (
              <>
                <Link className="panel__nav-link" href="/panel/propiedades">
                  Propiedades
                </Link>
                {gestion.difusion && (
                  <Link className="panel__nav-link" href="/panel/difusion">Difusión</Link>
                )}
                {gestion.meta && (
                  <Link className="panel__nav-link" href="/panel/meta">Meta Manager</Link>
                )}
                <Link className="panel__nav-link" href="/panel/proyectos">
                  Proyectos
                </Link>
                <Link className="panel__nav-link" href="/panel/crm">
                  CRM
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
                <Link className="panel__nav-link" href="/panel/drive">
                  Drive
                </Link>
              </>
            )}
            {mostrarUsuarios ? (
              <Link className="panel__nav-link" href="/panel/usuarios">
                Usuarios
              </Link>
            ) : null}
            <CerrarSesion />
          </nav>
        </div>
      </div>
      <div className="panel__body container">{children}</div>
    </div>
  );
}
