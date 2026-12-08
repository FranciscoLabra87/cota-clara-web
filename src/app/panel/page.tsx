import Link from 'next/link';
import { CapacidadPanel } from '@/components/CapacidadPanel';
import { EnlaceBroker } from '@/components/EnlaceBroker';
import { proximoEvento, visitasPorConfirmar } from '@/features/agenda/servidor';
import { esAdmin, esBroker, formatearRut } from '@/lib/auth';
import { asegurarCodigoBroker } from '@/lib/brokers';
import { medirCapacidad } from '@/lib/capacidad';
import { exigirSesion } from '@/lib/guardias';
import { nombreRol } from '@/lib/roles';
import { solicitudesSinResponder } from '@/lib/solicitudes';
import { pendientesDe } from '@/lib/tareas';
import { diaDeChile } from '@/lib/visitas';

export const dynamic = 'force-dynamic';

export default async function PanelPage() {
  const sesion = await exigirSesion();
  const primerNombre = sesion.nombre.trim().split(/\s+/)[0];
  const broker = esBroker(sesion.rol);
  const [pendientes, sinResponder, evento, porConfirmar] = await Promise.all([
    pendientesDe(sesion.usuario_id),
    solicitudesSinResponder(broker ? sesion.usuario_id : undefined),
    broker ? null : proximoEvento(diaDeChile()),
    broker ? 0 : visitasPorConfirmar(diaDeChile()).catch(() => 0),
  ]);
  const capacidad = esAdmin(sesion.rol) ? await medirCapacidad() : null;
  // Si el código se perdió o la cuenta pasó a broker por SQL, se crea acá.
  const codigoBroker = broker ? await asegurarCodigoBroker(sesion.usuario_id).catch(() => null) : null;

  return (
    <>
      <h1 className="panel__title">Hola, {primerNombre}</h1>
      <p className="panel__intro">
        Entraste como <strong>{formatearRut(sesion.rut_norm)}</strong>, con rol de {nombreRol(sesion.rol).toLowerCase()}.
      </p>

      {codigoBroker ? <EnlaceBroker codigo={codigoBroker} /> : null}

      {porConfirmar > 0 ? (
        <p className="panel__pendientes" role="status">
          <span className="panel__contador panel__contador--grande">{porConfirmar}</span>
          <span>
            {porConfirmar === 1
              ? 'Hay 1 visita reservada desde el sitio por confirmar.'
              : `Hay ${porConfirmar} visitas reservadas desde el sitio por confirmar.`}
          </span>
          <Link className="button button--primary button--sm" href="/panel/agenda">
            Ver la agenda
          </Link>
        </p>
      ) : null}

      {sinResponder > 0 ? (
        <p className="panel__pendientes" role="status">
          <span className="panel__contador panel__contador--grande">{sinResponder}</span>
          <span>
            {broker
              ? sinResponder === 1
                ? 'Llegó 1 solicitud por tu enlace.'
                : `Llegaron ${sinResponder} solicitudes por tu enlace.`
              : sinResponder === 1
                ? 'Hay 1 solicitud del sitio sin responder.'
                : `Hay ${sinResponder} solicitudes del sitio sin responder.`}
          </span>
          <Link className="button button--primary button--sm" href="/panel/solicitudes">
            Ver solicitudes
          </Link>
        </p>
      ) : null}

      <div className="panel__grid">
        {broker ? null : (
        <article className="panel__card">
          <h2 className="panel__card-title">Drive</h2>
          <p className="panel__card-text">
            Fotos, videos y documentos del equipo. Cada uno sube a su carpeta, de a muchos archivos a la vez, y todos ven todas las
            carpetas.
          </p>
          <Link className="button button--primary button--sm" href="/panel/drive">
            Abrir el Drive
          </Link>
        </article>
        )}
        <article className="panel__card">
          <h2 className="panel__card-title">Fichas de propiedades</h2>
          <p className="panel__card-text">{broker
            ? 'Arma la ficha comercial de cualquier propiedad, elige las fotos y descarga el PDF para presentarla. Desde ahí también copias el enlace de cada una con tu código.'
            : 'Crea una ficha comercial visual con los datos del aviso o una ficha técnico-legal con antecedentes detallados. Elige las fotos y descarga el PDF.'}</p>
          <Link className="button button--primary button--sm" href="/panel/fichas">Generar fichas</Link>
        </article>
        {broker ? null : (
        <article className="panel__card">
          <h2 className="panel__card-title">Propiedades</h2>
          <p className="panel__card-text">
            Carga, edita y publica propiedades con sus fotos. Lo que publiques aparece en el sitio al tiro, sin esperar un
            despliegue.
          </p>
          <Link className="button button--primary button--sm" href="/panel/propiedades">
            Gestionar propiedades
          </Link>
        </article>
        )}

        <article className="panel__card">
          <h2 className="panel__card-title">Proyectos y stock</h2>
          <p className="panel__card-text">
            Las unidades de cada proyecto de inversión: tipologías, precios y disponibilidad. Se cargan pegando la planilla de la
            inmobiliaria, y lo disponible fija el «desde» del aviso.
          </p>
          <Link className="button button--primary button--sm" href="/panel/proyectos">
            Ver proyectos
          </Link>
        </article>

        <article className={`panel__card${pendientes.vencidas ? ' panel__card--pendiente' : ''}`}>
          <h2 className="panel__card-title">Tareas</h2>
          <p className="panel__card-text">
            {pendientes.abiertas === 0
              ? 'No tienes tareas pendientes.'
              : `Tienes ${pendientes.abiertas} ${pendientes.abiertas === 1 ? 'tarea pendiente' : 'tareas pendientes'}${
                  pendientes.vencidas ? `, ${pendientes.vencidas} ${pendientes.vencidas === 1 ? 'vencida' : 'vencidas'}` : ''
                }.`}
          </p>
          <Link className="button button--primary button--sm" href="/panel/tareas">
            Ver tareas
          </Link>
        </article>

        {broker ? null : (
        <article className="panel__card">
          <h2 className="panel__card-title">CRM</h2>
          <p className="panel__card-text">
            Registra interesados de Meta y otros canales, consulta sus datos y sigue las conversaciones y visitas del equipo.
          </p>
          <Link className="button button--primary button--sm" href="/panel/crm">
            Abrir el CRM
          </Link>
        </article>
        )}

        {broker ? null : (
          <article className="panel__card">
            <h2 className="panel__card-title">Agenda</h2>
            <p className="panel__card-text">
              {evento ? (
                <>
                  <strong>{evento.titulo}</strong><br />
                  {evento.fecha.split('-').reverse().join('/')} · {evento.hora} h (Chile)
                </>
              ) : 'No hay eventos próximos.'}
            </p>
            <Link className="button button--primary button--sm" href="/panel/agenda">Ver agenda</Link>
          </article>
        )}

        <article className="panel__card">
          <h2 className="panel__card-title">Solicitudes</h2>
          <p className="panel__card-text">
            {broker
              ? 'Las consultas que llegaron por tu enlace de difusión, con lo que escribió cada persona. Las responde el equipo de Cota Clara.'
              : 'Lo que llega por los formularios del sitio: consultas, tasaciones y visitas. Quedan guardadas aunque el aviso por correo no salga.'}
          </p>
          <Link className="button button--primary button--sm" href="/panel/solicitudes">
            Ver solicitudes
          </Link>
        </article>

        {esAdmin(sesion.rol) ? (
          <article className="panel__card">
            <h2 className="panel__card-title">Usuarios</h2>
            <p className="panel__card-text">
              Crea las cuentas del equipo, resetea contraseñas y desactiva accesos. Cada cuenta nueva parte con una clave
              temporal que su dueño cambia al entrar.
            </p>
            <Link className="button button--primary button--sm" href="/panel/usuarios">
              Gestionar usuarios
            </Link>
          </article>
        ) : null}

        <article className="panel__card">
          <h2 className="panel__card-title">Tu contraseña</h2>
          <p className="panel__card-text">
            Cámbiala cuando quieras. Al cambiarla se cierran todas las sesiones abiertas con la anterior.
          </p>
          <Link className="button button--outline button--sm" href="/panel/clave">
            Cambiar contraseña
          </Link>
        </article>
      </div>
      {capacidad ? <CapacidadPanel datos={capacidad} /> : null}
    </>
  );
}
