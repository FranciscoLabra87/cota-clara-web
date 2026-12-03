import { generarCodigoBroker, normalizarCodigoBroker } from './broker-codigo';
import { obtenerDB } from './db';

// El código en sí (alfabeto, largo, normalización) vive en broker-codigo.ts,
// que no toca la base: así lo usa también el formulario público del sitio.
export { generarCodigoBroker, LARGO_CODIGO, normalizarCodigoBroker, PARAM_BROKER } from './broker-codigo';

// El broker externo y su código. El código viaja en el enlace que él comparte
// (/propiedades/<slug>?b=CODIGO) y es lo único que ata una solicitud del sitio
// a su cuenta: no hay sesión ni cookie del lado del cliente.

/**
 * Asigna un código a esa cuenta si todavía no tiene. Reintenta ante el choque
 * del índice único, que con este alfabeto no debería pasar nunca.
 */
export async function asegurarCodigoBroker(usuarioId: number): Promise<string | null> {
  const db = await obtenerDB();
  const actual = await db
    .prepare(`SELECT codigo_broker FROM usuarios WHERE id = ?`)
    .bind(usuarioId)
    .first<{ codigo_broker: string | null }>();
  if (!actual) return null;
  if (actual.codigo_broker) return actual.codigo_broker;

  for (let intento = 0; intento < 5; intento += 1) {
    const codigo = generarCodigoBroker();
    try {
      const fila = await db
        .prepare(`UPDATE usuarios SET codigo_broker = ? WHERE id = ? AND codigo_broker IS NULL RETURNING codigo_broker`)
        .bind(codigo, usuarioId)
        .first<{ codigo_broker: string }>();
      if (fila) return fila.codigo_broker;
      // Otro pedido se lo asignó mientras tanto: sirve ese.
      const ya = await db
        .prepare(`SELECT codigo_broker FROM usuarios WHERE id = ?`)
        .bind(usuarioId)
        .first<{ codigo_broker: string | null }>();
      if (ya?.codigo_broker) return ya.codigo_broker;
    } catch {
      // Chocó con el índice único: otro código.
    }
  }
  return null;
}

/** El id del broker activo dueño de ese código, o null. */
export async function brokerPorCodigo(codigo: unknown): Promise<number | null> {
  const limpio = normalizarCodigoBroker(codigo);
  if (!limpio) return null;
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT id FROM usuarios WHERE codigo_broker = ? AND rol = 'BROKER' AND activo = 1`)
    .bind(limpio)
    .first<{ id: number }>();
  return fila?.id ?? null;
}

/** El nombre del broker, para el aviso al equipo. */
export async function nombreDeBroker(brokerId: number): Promise<string | null> {
  const db = await obtenerDB();
  const fila = await db.prepare(`SELECT nombre FROM usuarios WHERE id = ?`).bind(brokerId).first<{ nombre: string }>();
  return fila?.nombre ?? null;
}
