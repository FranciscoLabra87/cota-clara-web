import { obtenerDB } from '@/lib/db';
import type { DatosEvento, EstadoVisita, EventoAgenda, Visitante } from './modelo';
import { ahoraEnChile } from './modelo';
import {
  bloqueLibre,
  disponibilidad,
  DURACION,
  enVentana,
  MARGEN,
  sugerencias,
  type DiaDisponible,
  type Sugerencia,
  type Tomado,
  VENTANA_DIAS,
} from './reservas';

// Las dos clases de fila de agenda_eventos: los eventos del equipo y las
// visitas reservadas desde la ficha. Las consultas devuelven las dos con la
// misma forma, así el calendario del panel lee una sola lista.

const CAMPOS = `e.id, e.titulo, e.fecha, e.hora, e.lugar, e.detalle, e.tipo, e.estado, e.duracion,
  e.propiedad_id AS propiedadId, p.slug AS propiedadSlug, e.interesado_id AS interesadoId,
  e.visitante, e.rut, e.email, e.telefono`;
const DESDE = 'FROM agenda_eventos e LEFT JOIN propiedades p ON p.id = e.propiedad_id';

/** Las visitas que cuentan para el choque: ni canceladas ni de otra propiedad. */
const VIGENTES = "e.estado IN ('pendiente', 'confirmada', 'realizada')";

export async function listarEventos(): Promise<EventoAgenda[]> {
  const db = await obtenerDB();
  const { results } = await db.prepare(`SELECT ${CAMPOS} ${DESDE} ORDER BY e.fecha, e.hora, e.id`).all<EventoAgenda>();
  return results;
}

export async function proximoEvento(hoy: string): Promise<EventoAgenda | null> {
  const db = await obtenerDB();
  return db
    .prepare(`SELECT ${CAMPOS} ${DESDE} WHERE e.fecha >= ? AND ${VIGENTES} ORDER BY e.fecha, e.hora, e.id LIMIT 1`)
    .bind(hoy)
    .first<EventoAgenda>();
}

export async function eventoPorId(id: number): Promise<EventoAgenda | null> {
  const db = await obtenerDB();
  return db.prepare(`SELECT ${CAMPOS} ${DESDE} WHERE e.id = ?`).bind(id).first<EventoAgenda>();
}

/** Las visitas que esperan que alguien del equipo las confirme. */
export async function visitasPorConfirmar(hoy = ahoraEnChile().fecha): Promise<number> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT COUNT(*) AS n FROM agenda_eventos WHERE tipo = 'visita' AND estado = 'pendiente' AND fecha >= ?`)
    .bind(hoy)
    .first<{ n: number }>();
  return fila?.n ?? 0;
}

export async function crearEvento({ titulo, fecha, hora, lugar, detalle }: DatosEvento, usuarioId: number) {
  const db = await obtenerDB();
  const fila = await db
    .prepare(
      `INSERT INTO agenda_eventos (titulo, fecha, hora, lugar, detalle, creado_por)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .bind(titulo, fecha, hora, lugar, detalle, usuarioId)
    .first<{ id: number }>();
  return fila ? eventoPorId(fila.id) : null;
}

export async function actualizarEvento(id: number, { titulo, fecha, hora, lugar, detalle }: DatosEvento) {
  const db = await obtenerDB();
  const fila = await db
    .prepare(
      `UPDATE agenda_eventos SET titulo = ?, fecha = ?, hora = ?, lugar = ?, detalle = ?, actualizado_en = datetime('now')
       WHERE id = ? RETURNING id`,
    )
    .bind(titulo, fecha, hora, lugar, detalle, id)
    .first<{ id: number }>();
  return fila ? eventoPorId(fila.id) : null;
}

// ─── Reserva de visitas ───

/**
 * Lo que ya está tomado en esa propiedad, por fecha, dentro de la ventana.
 * Incluye los eventos del equipo que quedaron colgados de la propiedad: si
 * alguien del equipo bloqueó esa hora, la visita tampoco cabe.
 */
async function tomadosDe(propiedadId: number, desde: string): Promise<Record<string, Tomado[]>> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(
      `SELECT fecha, hora, duracion FROM agenda_eventos
       WHERE propiedad_id = ? AND fecha >= ? AND fecha <= date(?, '+${VENTANA_DIAS} days')
         AND estado IN ('pendiente', 'confirmada', 'realizada')`,
    )
    .bind(propiedadId, desde, desde)
    .all<{ fecha: string; hora: string; duracion: number }>();

  const porFecha: Record<string, Tomado[]> = {};
  for (const fila of results) (porFecha[fila.fecha] ??= []).push({ hora: fila.hora, duracion: fila.duracion });
  return porFecha;
}

/** La propiedad publicada de ese slug, o null. Solo se reservan visitas a fichas vivas. */
export async function propiedadParaVisita(slug: string): Promise<{ id: number; titulo: string; comuna: string } | null> {
  const db = await obtenerDB();
  return db
    .prepare(`SELECT id, titulo, comuna FROM propiedades WHERE slug = ? AND estado = 'PUBLICADA' AND baja_en IS NULL`)
    .bind(slug)
    .first<{ id: number; titulo: string; comuna: string }>();
}

/** Los días con horas libres de una propiedad. */
export async function diasDisponibles(propiedadId: number, ahora = ahoraEnChile()): Promise<DiaDisponible[]> {
  return disponibilidad(ahora, await tomadosDe(propiedadId, ahora.fecha));
}

export type Reserva = {
  solicitudId: number;
  propiedadId: number;
  propiedadSlug: string;
  interesadoId: number | null;
  visitante: Visitante;
  fecha: string;
  hora: string;
};

export type ResultadoReserva =
  | { ok: true; id: number; reserva: Reserva }
  | { ok: false; motivo: 'clave' }
  | { ok: false; motivo: 'propiedad' }
  | { ok: false; motivo: 'fuera-de-ventana' }
  | { ok: false; motivo: 'ya-reservada' }
  | { ok: false; motivo: 'ocupado'; sugerencias: Sugerencia[] };

type FilaSolicitud = {
  id: number;
  nombre: string;
  rut: string;
  email: string;
  telefono: string;
  propiedad: string;
  reservada: number | null;
};

/**
 * Cuelga la visita de la solicitud que guardó el primer paso. La clave es lo
 * único que autoriza: sin ella no se puede reservar a nombre de otro.
 *
 * El choque se vuelve a medir acá, no solo en el navegador: entre que se
 * dibujó el calendario y se eligió la hora, otra persona pudo tomarla. Cuando
 * eso pasa se devuelven las horas libres más cercanas para ofrecerlas.
 */
export async function reservarVisita(
  clave: string,
  fecha: string,
  hora: string,
  ahora = ahoraEnChile(),
): Promise<ResultadoReserva> {
  const db = await obtenerDB();
  const solicitud = await db
    .prepare(
      `SELECT s.id, s.nombre, s.rut, s.email, s.telefono, s.propiedad,
              (SELECT a.id FROM agenda_eventos a WHERE a.solicitud_id = s.id) AS reservada
       FROM solicitudes s WHERE s.reserva_clave = ?`,
    )
    .bind(clave)
    .first<FilaSolicitud>();
  if (!solicitud) return { ok: false, motivo: 'clave' };
  if (solicitud.reservada !== null) return { ok: false, motivo: 'ya-reservada' };

  const propiedad = await propiedadParaVisita(solicitud.propiedad);
  if (!propiedad) return { ok: false, motivo: 'propiedad' };

  if (!enVentana(fecha, hora, ahora)) return { ok: false, motivo: 'fuera-de-ventana' };

  const tomados = await tomadosDe(propiedad.id, ahora.fecha);
  if (!bloqueLibre(fecha, hora, ahora, tomados[fecha] ?? [])) {
    return { ok: false, motivo: 'ocupado', sugerencias: sugerencias({ fecha, hora }, disponibilidad(ahora, tomados)) };
  }

  const interesado = await db
    .prepare(`SELECT id FROM crm_interesados WHERE solicitud_id = ?`)
    .bind(solicitud.id)
    .first<{ id: number }>();

  const titulo = `Visita · ${propiedad.titulo}`;
  const lugar = propiedad.comuna;
  const detalle = `Reserva desde el sitio. ${solicitud.nombre}${solicitud.rut ? ` · RUT ${solicitud.rut}` : ''}`;

  // El UNIQUE de solicitud_id y el chequeo del bloque corren en la misma
  // sentencia: si dos personas eligen la misma hora a la vez, la segunda no
  // inserta nada y se le ofrecen alternativas.
  const fila = await db
    .prepare(
      `INSERT INTO agenda_eventos
         (titulo, fecha, hora, lugar, detalle, tipo, estado, duracion,
          propiedad_id, solicitud_id, interesado_id, visitante, rut, email, telefono)
       SELECT ?1, ?2, ?3, ?4, ?5, 'visita', 'pendiente', ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13
       WHERE NOT EXISTS (
         SELECT 1 FROM agenda_eventos a
         WHERE a.propiedad_id = ?7 AND a.fecha = ?2
           AND a.estado IN ('pendiente', 'confirmada', 'realizada')
           AND abs((CAST(substr(a.hora, 1, 2) AS INTEGER) * 60 + CAST(substr(a.hora, 4, 2) AS INTEGER))
                 - (CAST(substr(?3, 1, 2) AS INTEGER) * 60 + CAST(substr(?3, 4, 2) AS INTEGER))) < ?14
       )
       RETURNING id`,
    )
    .bind(
      titulo,
      fecha,
      hora,
      lugar,
      detalle,
      DURACION,
      propiedad.id,
      solicitud.id,
      interesado?.id ?? null,
      solicitud.nombre,
      solicitud.rut,
      solicitud.email,
      solicitud.telefono,
      MARGEN,
    )
    .first<{ id: number }>();

  if (!fila) {
    const frescos = await tomadosDe(propiedad.id, ahora.fecha);
    return { ok: false, motivo: 'ocupado', sugerencias: sugerencias({ fecha, hora }, disponibilidad(ahora, frescos)) };
  }

  // La clave se quema: ya cumplió su único propósito.
  await db.prepare(`UPDATE solicitudes SET reserva_clave = NULL WHERE id = ?`).bind(solicitud.id).run();

  // El interesado del CRM pasa a «Visita agendada» y queda el registro.
  if (interesado) {
    await db.batch([
      db.prepare(`UPDATE crm_interesados SET etapa = 'agendada', actualizado_en = datetime('now') WHERE id = ?`).bind(interesado.id),
      db
        .prepare(`INSERT INTO crm_actividades (interesado_id, tipo, detalle) VALUES (?, 'etapa', ?)`)
        .bind(interesado.id, `Reservó una visita para el ${fecha} a las ${hora} desde el sitio. Queda por confirmar.`),
    ]);
  }

  return {
    ok: true,
    id: fila.id,
    reserva: {
      solicitudId: solicitud.id,
      propiedadId: propiedad.id,
      propiedadSlug: solicitud.propiedad,
      interesadoId: interesado?.id ?? null,
      visitante: { nombre: solicitud.nombre, rut: solicitud.rut, email: solicitud.email, telefono: solicitud.telefono },
      fecha,
      hora,
    },
  };
}

/** La visita que corresponde a una clave pública, para su archivo de calendario. */
export async function visitaPorClave(clave: string): Promise<EventoAgenda | null> {
  const db = await obtenerDB();
  return db
    .prepare(`SELECT ${CAMPOS} ${DESDE} WHERE e.clave = ? AND e.tipo = 'visita'`)
    .bind(clave)
    .first<EventoAgenda>();
}

/** Deja una clave pública en la visita, para el enlace del calendario del correo. */
export async function claveDeVisita(id: number): Promise<string | null> {
  const db = await obtenerDB();
  const clave = `visita-${id}-${crypto.randomUUID()}`;
  const fila = await db
    .prepare(`UPDATE agenda_eventos SET clave = ? WHERE id = ? AND clave IS NULL RETURNING clave`)
    .bind(clave, id)
    .first<{ clave: string }>();
  if (fila) return fila.clave;
  const actual = await db.prepare(`SELECT clave FROM agenda_eventos WHERE id = ?`).bind(id).first<{ clave: string | null }>();
  return actual?.clave ?? null;
}

const ETAPA_POR_ESTADO: Partial<Record<EstadoVisita, string>> = {
  confirmada: 'confirmada',
  realizada: 'visito',
};

/**
 * Cambia el estado de una visita desde el panel. Confirmar y marcar realizada
 * mueven también al interesado del CRM y dejan su registro.
 */
export async function cambiarEstadoVisita(id: number, estado: EstadoVisita, usuarioId: number): Promise<EventoAgenda | null> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(
      `UPDATE agenda_eventos
       SET estado = ?1,
           confirmada_por = CASE WHEN ?1 = 'confirmada' THEN ?2 ELSE confirmada_por END,
           confirmada_en = CASE WHEN ?1 = 'confirmada' THEN datetime('now') ELSE confirmada_en END,
           actualizado_en = datetime('now')
       WHERE id = ?3 AND tipo = 'visita' RETURNING id, interesado_id AS interesadoId`,
    )
    .bind(estado, usuarioId, id)
    .first<{ id: number; interesadoId: number | null }>();
  if (!fila) return null;

  const etapa = ETAPA_POR_ESTADO[estado];
  if (fila.interesadoId !== null && etapa) {
    await db.batch([
      db
        .prepare(`UPDATE crm_interesados SET etapa = ?, actualizado_en = datetime('now') WHERE id = ?`)
        .bind(etapa, fila.interesadoId),
      db
        .prepare(`INSERT INTO crm_actividades (interesado_id, tipo, detalle, usuario_id) VALUES (?, ?, ?, ?)`)
        .bind(
          fila.interesadoId,
          estado === 'realizada' ? 'visita' : 'etapa',
          estado === 'realizada' ? 'Realizó la visita agendada.' : 'Se confirmó la visita agendada.',
          usuarioId,
        ),
    ]);
  }
  return eventoPorId(id);
}

/**
 * Mueve una visita a otra hora desde el panel, con la misma medida de choque
 * que el formulario público. La antelación no se exige: el equipo puede
 * reagendar para hoy si habló por teléfono.
 */
export async function reagendarVisita(
  id: number,
  fecha: string,
  hora: string,
): Promise<{ ok: true; visita: EventoAgenda } | { ok: false; motivo: 'no-existe' | 'ocupado' }> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(
      `UPDATE agenda_eventos SET fecha = ?2, hora = ?3, actualizado_en = datetime('now')
       WHERE id = ?1 AND tipo = 'visita'
         AND NOT EXISTS (
           SELECT 1 FROM agenda_eventos a
           WHERE a.id != ?1 AND a.propiedad_id = agenda_eventos.propiedad_id AND a.fecha = ?2
             AND a.estado IN ('pendiente', 'confirmada', 'realizada')
             AND abs((CAST(substr(a.hora, 1, 2) AS INTEGER) * 60 + CAST(substr(a.hora, 4, 2) AS INTEGER))
                   - (CAST(substr(?3, 1, 2) AS INTEGER) * 60 + CAST(substr(?3, 4, 2) AS INTEGER))) < ${MARGEN}
         )
       RETURNING id`,
    )
    .bind(id, fecha, hora)
    .first<{ id: number }>();
  if (!fila) {
    const existe = await db.prepare(`SELECT id FROM agenda_eventos WHERE id = ? AND tipo = 'visita'`).bind(id).first();
    return { ok: false, motivo: existe ? 'ocupado' : 'no-existe' };
  }
  const visita = await eventoPorId(id);
  return visita ? { ok: true, visita } : { ok: false, motivo: 'no-existe' };
}
