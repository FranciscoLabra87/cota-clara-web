import type { Metadata } from 'next';
import { CerrarSesion } from '@/components/CerrarSesion';
import { LogoSymbol } from '@/components/Logo';
import { PanelNavigation } from '@/components/PanelNavigation';
import { esAdmin } from '@/lib/auth';
import { exigirSesionBasica } from '@/lib/guardias';
import { solicitudesSinResponder } from '@/lib/solicitudes';
import '@/styles/blocks/panel.css';
import '@/styles/blocks/panel-shell.css';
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
  const sesion = await exigirSesionBasica();
  const temporal = Boolean(sesion.password_temporal);
  const administrador = esAdmin(sesion.rol);
  const sinResponder = temporal ? 0 : await solicitudesSinResponder().catch(() => 0);

  return (
    <div className={`panel panel-shell${temporal ? ' panel-shell--temporal' : ''}`}>
      <header className="panel-shell__cabecera">
        <div className="panel-shell__contexto">
          <span className="logo panel-shell__simbolo"><LogoSymbol /></span>
          <span>Acceso corporativo</span>
        </div>
        <div className="panel-shell__perfil">
          <span className="panel-shell__nombre">{sesion.nombre}</span>
          <span className="panel-shell__rol">{administrador ? 'Administrador' : 'Editor'}</span>
        </div>
        <div className="panel-shell__sesion"><CerrarSesion /></div>
      </header>
      {temporal ? null : <PanelNavigation administrador={administrador} sinResponder={sinResponder} />}
      <main id="contenido" className="panel__body container" tabIndex={-1}>{children}</main>
    </div>
  );
}
