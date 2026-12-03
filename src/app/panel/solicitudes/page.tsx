import { SolicitudesPanel, type SolicitudFila } from '@/components/SolicitudesPanel';
import { esBroker } from '@/lib/auth';
import { exigirSesion } from '@/lib/guardias';
import { configuracionCorreo } from '@/lib/correo';
import { solicitudesRecientes } from '@/lib/solicitudes';

export const dynamic = 'force-dynamic';

const FORMATO = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short' });

// SQLite entrega la hora en UTC y sin zona ('2026-11-12 23:40:05'). Se pasa a
// hora de Chile acá, en el servidor: si la armara el navegador, dependería de
// la zona del computador de quien mira y el HTML del servidor no calzaría.
const horaDeChile = (utc: string) => FORMATO.format(new Date(`${utc.replace(' ', 'T')}Z`));

export default async function SolicitudesPage() {
  const sesion = await exigirSesion();
  // El broker ve solo las que trajo su enlace, y no las responde ni las borra:
  // el trato con el cliente lo lleva Cota Clara.
  const broker = esBroker(sesion.rol);

  const solicitudes: SolicitudFila[] = (await solicitudesRecientes(200, broker ? sesion.usuario_id : undefined)).map(({ creadaEn, respondidaEn, ...resto }) => ({
    ...resto,
    respondidaEn,
    llego: horaDeChile(creadaEn),
    respondidaCuando: respondidaEn ? horaDeChile(respondidaEn) : null,
  }));

  return <SolicitudesPanel solicitudes={solicitudes} correoListo={configuracionCorreo().lista} soloLectura={broker} />;
}
