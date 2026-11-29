import Link from 'next/link';
import { Suspense } from 'react';
import { CapacidadPanel } from '@/components/CapacidadPanel';
import { esAdmin } from '@/lib/auth';
import { medirCapacidad } from '@/lib/capacidad';
import { obtenerDB } from '@/lib/db';
import { formatNumero } from '@/lib/format';
import { exigirSesion } from '@/lib/guardias';
import { solicitudesSinResponder } from '@/lib/solicitudes';
import { pendientesDe } from '@/lib/tareas';
import estilos from './centro.module.css';

export const dynamic = 'force-dynamic';

const cartera = [
  { titulo: 'Propiedades', descripcion: 'Crea y edita fichas, agrégales fotos y publícalas en el sitio.', href: '/panel/propiedades' },
  { titulo: 'CRM', descripcion: 'Haz seguimiento a tus interesados y filtra por operación y sector.', href: '/panel/crm' },
  { titulo: 'Proyectos y stock', descripcion: 'Gestiona unidades, precios y disponibilidad de cada proyecto.', href: '/panel/proyectos' },
];

const recursos = [
  { titulo: 'Fichas', descripcion: 'Prepara fichas comerciales y técnico-legales en PDF.', href: '/panel/fichas' },
  { titulo: 'Drive', descripcion: 'Accede a los documentos, fotos y videos del equipo.', href: '/panel/drive' },
];

const usuarios = {
  titulo: 'Usuarios',
  descripcion: 'Administra las cuentas, roles y accesos del equipo.',
  href: '/panel/usuarios',
};

export default async function PanelPage() {
  const sesion = await exigirSesion();
  const primerNombre = sesion.nombre.trim().split(/\s+/)[0];
  const admin = esAdmin(sesion.rol);
  const [pendientes, solicitudes, publicadas] = await Promise.all([
    pendientesDe(sesion.usuario_id).catch(() => null),
    solicitudesSinResponder().catch(() => null),
    contarFichasPublicadas().catch(() => null),
  ]);

  return (
    <div className={estilos.centro}>
      <h1 className="panel__title">Hola, {primerNombre}</h1>

      <section className={estilos.destacado} aria-labelledby="publicaciones-inicio">
        <div>
          <h2 id="publicaciones-inicio">Publicaciones</h2>
          <p>Prepara avisos para portales inmobiliarios y borradores para Facebook e Instagram.</p>
        </div>
        <Link className="button button--outline-light" href="/panel/publicaciones">Ver canales <span aria-hidden="true">→</span></Link>
      </section>

      <section aria-labelledby="estado-inicio">
        <h2 className={estilos.subtitulo} id="estado-inicio">Pendientes y cartera</h2>
        <ul className={estilos.rejilla}>
          <li>
            <Link className={estilos.indicador} href="/panel/solicitudes">
              <span>Solicitudes sin responder</span>
              <strong>{mostrarTotal(solicitudes)}</strong>
            </Link>
          </li>
          <li>
            <Link className={estilos.indicador} href="/panel/tareas">
              <span>Tus tareas abiertas</span>
              <strong>{mostrarTotal(pendientes?.abiertas ?? null)}</strong>
              {pendientes && pendientes.vencidas > 0 ? (
                <span className={estilos.vencidas}>
                  {formatNumero(pendientes.vencidas)} {pendientes.vencidas === 1 ? 'vencida' : 'vencidas'}
                </span>
              ) : null}
            </Link>
          </li>
          <li>
            <Link className={estilos.indicador} href="/panel/propiedades">
              <span>Fichas publicadas en Cota Clara</span>
              <strong>{mostrarTotal(publicadas)}</strong>
            </Link>
          </li>
        </ul>
      </section>

      <Grupo titulo="Gestión comercial" id="gestion-inicio" enlaces={cartera} />
      <Grupo titulo="Recursos del equipo" id="recursos-inicio" enlaces={admin ? [...recursos, usuarios] : recursos} />

      {admin ? (
        <details className={estilos.capacidad}>
          <summary>Capacidad y almacenamiento</summary>
          <Suspense fallback={<p className={estilos.espera}>Consultando capacidad…</p>}>
            <CapacidadInterna />
          </Suspense>
        </details>
      ) : null}
    </div>
  );
}

function Grupo({ titulo, id, enlaces }: { titulo: string; id: string; enlaces: typeof cartera }) {
  return (
    <section aria-labelledby={id}>
      <h2 className={estilos.subtitulo} id={id}>{titulo}</h2>
      <ul className={estilos.rejilla}>
        {enlaces.map((enlace) => (
          <li key={enlace.href}>
            <Link className={estilos.herramienta} href={enlace.href}>
              <h3>{enlace.titulo} <span aria-hidden="true">→</span></h3>
              <p>{enlace.descripcion}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function mostrarTotal(total: number | null) {
  return total === null ? 'N/D' : formatNumero(total);
}

async function contarFichasPublicadas() {
  const db = await obtenerDB();
  return db.prepare("SELECT COUNT(*) AS total FROM propiedades WHERE estado = 'PUBLICADA'").first<number>('total');
}

async function CapacidadInterna() {
  const datos = await medirCapacidad().catch(() => null);
  return datos ? <CapacidadPanel datos={datos} /> : <p className={estilos.espera}>No pudimos consultar la capacidad.</p>;
}
