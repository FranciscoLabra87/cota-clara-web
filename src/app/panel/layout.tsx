import type { Metadata } from 'next';
import { visitasPorConfirmar } from '@/features/agenda/servidor';
import { PanelNavegacion, type EnlacePanel } from '@/components/panel/PanelNavegacion';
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
  const sesion = await exigirSesionBasica();
  const broker = esBroker(sesion.rol);
  const temporal = Boolean(sesion.password_temporal);
  const inicio = temporal ? '/panel/clave' : '/panel';

  // Al broker se le cuentan solo sus solicitudes, y no ve la agenda. Los dos
  // contadores son informativos: si la consulta falla, la barra sale sin ellos.
  const [pendientes, visitas] = temporal
    ? [0, 0]
    : await Promise.all([
        solicitudesSinResponder(broker ? sesion.usuario_id : undefined).catch(() => 0),
        broker ? 0 : visitasPorConfirmar().catch(() => 0),
      ]);

  const enlaces: EnlacePanel[] = [{ href: inicio, label: temporal ? 'Cambiar contraseña' : 'Inicio' }];
  if (!temporal) {
    if (!broker) enlaces.push(
      { href: '/panel/crm', label: 'CRM' },
      { href: '/panel/agenda', label: 'Agenda', pendientes: visitas },
      { href: '/panel/propiedades', label: 'Propiedades' },
    );
    enlaces.push(
      { href: '/panel/proyectos', label: 'Proyectos' },
      { href: '/panel/tareas', label: 'Tareas' },
      { href: '/panel/solicitudes', label: 'Solicitudes', pendientes },
      { href: '/panel/fichas', label: 'Fichas' },
    );
    if (!broker) enlaces.push({ href: '/panel/drive', label: 'Drive' });
    if (esAdmin(sesion.rol)) enlaces.push(
      { href: '/panel/usuarios', label: 'Usuarios' },
      { href: '/panel/redes', label: 'Redes' },
    );
  }

  return (
    <div className="panel">
      <PanelNavegacion enlaces={enlaces} nombre={sesion.nombre} rol={nombreRol(sesion.rol)} inicio={inicio} />
      <main id="contenido" className="panel__body container" tabIndex={-1}>{children}</main>
    </div>
  );
}
