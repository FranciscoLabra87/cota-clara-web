import { errorJson, ipDe, json, registrar } from '@/lib/auth';
import { obtenerDB } from '@/lib/db';
import { configMarketing, sincronizarMarketing } from '@/lib/marketing-meta';
import { exigirEquipoApi } from '@/lib/panel-api';

export const dynamic = 'force-dynamic';

/** Entre una sincronización a mano y la siguiente, para no martillar a Meta. */
const ESPERA_SEG = 60;

// El botón «Sincronizar ahora» del tablero. Hace lo mismo que el cron de cada
// cuarto de hora: solo lee de Meta.
export async function POST(request: Request) {
  const acceso = await exigirEquipoApi(request);
  if (!acceso.ok) return acceso.respuesta;

  const config = configMarketing();
  if (!config) return errorJson('Meta no está conectado: falta el secreto META_TOKEN.', 409);

  const db = await obtenerDB();
  const reciente = await db
    .prepare(`SELECT 1 FROM marketing_sincronizacion WHERE id = 1 AND ultima_en > datetime('now', ?)`)
    .bind(`-${ESPERA_SEG} seconds`)
    .first();
  if (reciente) return errorJson('Se acaba de sincronizar. Espera un minuto.', 429);

  const resumen = await sincronizarMarketing(db, config);
  await registrar('MARKETING_SINCRONIZADO', {
    usuarioId: acceso.sesion.usuario_id,
    detalle: { contactosNuevos: resumen?.contactosNuevos ?? 0, alCrm: resumen?.alCrm ?? 0 },
    ip: ipDe(request),
  });
  return json({ ok: true, ...resumen });
}
