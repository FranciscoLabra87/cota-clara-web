import type { Sesion } from '@/lib/auth';
import { obtenerDB } from '@/lib/db';
import type { Lead } from '@/lib/leads';
import { MOTIVO_REUNION } from '@/data/properties';
import {
  MAX_DETALLE,
  type Actividad,
  type CanalManual,
  type DatosInteresado,
  type Etapa,
  type Interesado,
  type Plazo,
  type Renta,
  type Resumen,
  type Semaforo,
  type TipoActividad,
  type TipoManual,
  type Valoracion,
} from './modelo';

// Los contactos cuentan para el último contacto de la propiedad.
const CONTACTOS = `('llamada','visita','mensaje')`;
const CERRADAS = `('cerrado','descartado')`;

export class ErrorCrm extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

// ─── Lecturas ───

type FilaInteresado = {
  id: number;
  propiedad_id: number;
  nombre: string;
  telefono: string;
  email: string;
  perfil_profesional: string;
  renta: Renta;
  sector: string;
  plazo: Plazo;
  valoracion: Valoracion;
  semaforo: Semaforo;
  problema: string;
  diagnostico: string;
  canal: CanalManual;
  marketing_aceptado_en: string | null;
  etapa: Etapa;
  origen: 'manual' | 'formulario';
  creado_por: number | null;
  creado_en: string;
};

const COLUMNAS_INTERESADO =
  `id, propiedad_id, nombre, telefono, email, perfil_profesional, renta, sector, plazo, valoracion,
   semaforo, problema, diagnostico, canal, marketing_aceptado_en, etapa, origen, creado_por, creado_en`;

const aInteresado = (f: FilaInteresado): Interesado => ({
  id: f.id,
  propiedadId: f.propiedad_id,
  nombre: f.nombre,
  telefono: f.telefono,
  email: f.email,
  perfilProfesional: f.perfil_profesional,
  renta: f.renta,
  sector: f.sector,
  plazo: f.plazo,
  valoracion: f.valoracion,
  semaforo: f.semaforo,
  problema: f.problema,
  diagnostico: f.diagnostico,
  canal: f.origen === 'formulario' ? 'web' : f.canal,
  aceptaMarketing: f.marketing_aceptado_en !== null,
  etapa: f.etapa,
  origen: f.origen,
  creadoPor: f.creado_por,
  creadoEn: f.creado_en,
});

export async function interesadosDe(propiedadId?: number): Promise<Interesado[]> {
  const db = await obtenerDB();
  const filtro = propiedadId === undefined ? '' : 'WHERE propiedad_id = ?';
  const { results } = await db
    .prepare(
      `SELECT ${COLUMNAS_INTERESADO}
       FROM crm_interesados ${filtro} ORDER BY actualizado_en DESC, id DESC`,
    )
    .bind(...(propiedadId === undefined ? [] : [propiedadId]))
    .all<FilaInteresado>();
  return results.map(aInteresado);
}

/** Todo el historial de los interesados de una propiedad, lo más nuevo primero. */
export function actividadesDe(propiedadId?: number): Promise<Actividad[]> {
  return listarActividades('i.propiedad_id', propiedadId);
}

export function actividadesDeInteresado(interesadoId: number): Promise<Actividad[]> {
  return listarActividades('a.interesado_id', interesadoId);
}

async function listarActividades(campo: 'i.propiedad_id' | 'a.interesado_id', id?: number): Promise<Actividad[]> {
  const db = await obtenerDB();
  const filtro = id === undefined ? '' : `WHERE ${campo} = ?`;
  const { results } = await db
    .prepare(
      `SELECT a.id, a.interesado_id, a.tipo, a.detalle, u.nombre AS usuario_nombre, a.fecha
       FROM crm_actividades a
       JOIN crm_interesados i ON i.id = a.interesado_id
       LEFT JOIN usuarios u ON u.id = a.usuario_id
       ${filtro}
       ORDER BY a.fecha DESC, a.id DESC`,
    )
    .bind(...(id === undefined ? [] : [id]))
    .all<{ id: number; interesado_id: number; tipo: TipoActividad; detalle: string; usuario_nombre: string | null; fecha: string }>();
  return results.map((f) => ({
    id: f.id,
    interesadoId: f.interesado_id,
    tipo: f.tipo,
    detalle: f.detalle,
    usuarioNombre: f.usuario_nombre,
    fecha: f.fecha,
  }));
}

/**
 * Los números de cada propiedad para la vista general y la cabecera del
 * tablero. Las propiedades sin interesados no vienen en el mapa.
 */
export async function resumenes(propiedadId?: number): Promise<Map<number, Resumen>> {
  const db = await obtenerDB();
  const filtro = propiedadId ? 'WHERE i.propiedad_id = ?' : '';
  const enlaces = propiedadId ? [propiedadId] : [];

  const [conteos, ultimos] = await db.batch<Record<string, unknown>>([
    db
      .prepare(
        `SELECT i.propiedad_id,
                COUNT(DISTINCT i.id) AS interesados,
                COUNT(DISTINCT CASE WHEN i.etapa NOT IN ${CERRADAS} THEN i.id END) AS activos,
                COUNT(CASE WHEN a.tipo = 'llamada' THEN 1 END) AS llamadas,
                COUNT(CASE WHEN a.tipo = 'visita' THEN 1 END) AS visitas
         FROM crm_interesados i
         LEFT JOIN crm_actividades a ON a.interesado_id = i.id
         ${filtro}
         GROUP BY i.propiedad_id`,
      )
      .bind(...enlaces),
    // El último contacto de cada propiedad: la actividad de contacto más nueva.
    db
      .prepare(
        `SELECT propiedad_id, tipo, usuario_nombre, interesado_nombre, fecha FROM (
           SELECT i.propiedad_id, a.tipo, u.nombre AS usuario_nombre, i.nombre AS interesado_nombre, a.fecha,
                  ROW_NUMBER() OVER (PARTITION BY i.propiedad_id ORDER BY a.fecha DESC, a.id DESC) AS n
           FROM crm_actividades a
           JOIN crm_interesados i ON i.id = a.interesado_id
           LEFT JOIN usuarios u ON u.id = a.usuario_id
           WHERE a.tipo IN ${CONTACTOS} ${propiedadId ? 'AND i.propiedad_id = ?' : ''}
         ) WHERE n = 1`,
      )
      .bind(...enlaces),
  ]);

  const mapa = new Map<number, Resumen>();
  for (const f of conteos.results) {
    mapa.set(Number(f.propiedad_id), {
      interesados: Number(f.interesados),
      activos: Number(f.activos),
      llamadas: Number(f.llamadas),
      visitas: Number(f.visitas),
      ultimo: null,
    });
  }
  for (const f of ultimos.results) {
    const resumen = mapa.get(Number(f.propiedad_id));
    if (!resumen) continue;
    resumen.ultimo = {
      tipo: f.tipo as TipoActividad,
      usuarioNombre: (f.usuario_nombre as string | null) ?? null,
      interesadoNombre: String(f.interesado_nombre),
      fecha: String(f.fecha),
    };
  }
  return mapa;
}

// ─── Escrituras ───

export async function crearInteresado(
  propiedadId: number,
  datos: DatosInteresado,
  usuarioId: number,
  { etapa = 'nuevo', nota = '' }: { etapa?: Etapa; nota?: string } = {},
): Promise<number> {
  if (nota.length > MAX_DETALLE) throw new ErrorCrm(`La observación pasa de ${MAX_DETALLE} caracteres`, 422);
  const db = await obtenerDB();
  const insertar = db
    .prepare(
      `INSERT INTO crm_interesados (
         propiedad_id, nombre, telefono, email, perfil_profesional, renta, sector, plazo, valoracion, canal, etapa,
         creado_por, marketing_aceptado_en, marketing_aceptado_por, semaforo, problema, diagnostico
       )
       SELECT id, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              CASE WHEN ? THEN datetime('now') END, ?, ?, ?, ?
       FROM propiedades WHERE id = ? RETURNING id`,
    )
    .bind(
      datos.nombre,
      datos.telefono,
      datos.email ?? '',
      datos.perfilProfesional ?? '',
      datos.renta ?? 'sin_evaluar',
      datos.sector ?? '',
      datos.plazo ?? 'sin_definir',
      datos.valoracion ?? 'sin_valorar',
      datos.canal ?? 'manual',
      etapa,
      usuarioId,
      Number(datos.aceptaMarketing === true),
      datos.aceptaMarketing ? usuarioId : null,
      datos.semaforo ?? 'sin_evaluar',
      datos.problema ?? '',
      datos.diagnostico ?? '',
      propiedadId,
    );
  // La nota se asocia a la última inserción solo si esta creó la fila en el lote.
  const sentencias = [insertar];
  if (nota) {
    sentencias.push(
      db
        .prepare(
          `INSERT INTO crm_actividades (interesado_id, tipo, detalle, usuario_id)
           SELECT last_insert_rowid(), 'nota', ?, ? WHERE changes() = 1`,
        )
        .bind(nota, usuarioId),
    );
  }
  const [{ results }] = await db.batch<{ id: number }>(sentencias);
  if (!results.length) throw new ErrorCrm('La propiedad no existe', 404);
  return results[0].id;
}

export async function interesadoPorId(id: number): Promise<Interesado> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`SELECT ${COLUMNAS_INTERESADO} FROM crm_interesados WHERE id = ?`)
    .bind(id)
    .first<FilaInteresado>();
  if (!fila) throw new ErrorCrm('El interesado ya no existe', 404);
  return aInteresado(fila);
}

export async function actualizarInteresado(id: number, datos: DatosInteresado, usuarioId: number): Promise<void> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(
      `UPDATE crm_interesados SET
         nombre = ?1, telefono = ?2, email = COALESCE(?3, email),
         perfil_profesional = COALESCE(?4, perfil_profesional),
         renta = COALESCE(?5, renta),
         sector = COALESCE(?6, sector),
         plazo = COALESCE(?7, plazo),
         valoracion = COALESCE(?8, valoracion),
         canal = CASE WHEN origen = 'manual' THEN COALESCE(?9, canal) ELSE canal END,
         marketing_aceptado_en = CASE
           WHEN ?10 = 1 AND (marketing_aceptado_en IS NULL OR email <> ?3 COLLATE NOCASE) THEN datetime('now')
           WHEN ?10 = 0 OR (?10 IS NULL AND email <> ?3 COLLATE NOCASE) THEN NULL
           ELSE marketing_aceptado_en
         END,
         marketing_aceptado_por = CASE
           WHEN ?10 = 1 AND (marketing_aceptado_en IS NULL OR email <> ?3 COLLATE NOCASE) THEN ?11
           WHEN ?10 = 0 OR (?10 IS NULL AND email <> ?3 COLLATE NOCASE) THEN NULL
           ELSE marketing_aceptado_por
         END,
         semaforo = COALESCE(?12, semaforo),
         problema = COALESCE(?13, problema),
         diagnostico = COALESCE(?14, diagnostico),
         actualizado_en = datetime('now')
       WHERE id = ?15 RETURNING id`,
    )
    .bind(
      datos.nombre,
      datos.telefono,
      datos.email ?? null,
      datos.perfilProfesional ?? null,
      datos.renta ?? null,
      datos.sector ?? null,
      datos.plazo ?? null,
      datos.valoracion ?? null,
      datos.canal ?? null,
      datos.aceptaMarketing === undefined ? null : Number(datos.aceptaMarketing),
      usuarioId,
      datos.semaforo ?? null,
      datos.problema ?? null,
      datos.diagnostico ?? null,
      id,
    )
    .first<{ id: number }>();
  if (!fila) throw new ErrorCrm('El interesado ya no existe', 404);
}

/** Mueve la tarjeta y deja el cambio en el historial, en una sola transacción. */
export async function moverEtapa(id: number, etapa: Etapa, usuarioId: number): Promise<void> {
  const db = await obtenerDB();
  const [, movimiento] = await db.batch<{ id: number }>([
    db
      .prepare(
        `INSERT INTO crm_actividades (interesado_id, tipo, detalle, usuario_id)
         SELECT id, 'etapa', ?, ? FROM crm_interesados WHERE id = ? AND etapa <> ?`,
      )
      .bind(etapa, usuarioId, id, etapa),
    db
      .prepare(
        `UPDATE crm_interesados
         SET etapa = ?1, actualizado_en = CASE WHEN etapa <> ?1 THEN datetime('now') ELSE actualizado_en END
         WHERE id = ?2 RETURNING id`,
      )
      .bind(etapa, id),
  ]);
  if (!movimiento.results.length) throw new ErrorCrm('El interesado ya no existe', 404);
}

export async function registrarActividad(
  id: number,
  tipo: TipoManual,
  detalle: string,
  usuarioId: number,
): Promise<number> {
  await interesadoPorId(id);
  if (tipo === 'nota' && !detalle) throw new ErrorCrm('Escribe la nota', 422);
  if (detalle.length > MAX_DETALLE) throw new ErrorCrm(`La observación pasa de ${MAX_DETALLE} caracteres`, 422);
  const db = await obtenerDB();
  const [insercion] = await db.batch<{ id: number }>([
    db
      .prepare(`INSERT INTO crm_actividades (interesado_id, tipo, detalle, usuario_id) VALUES (?, ?, ?, ?) RETURNING id`)
      .bind(id, tipo, detalle, usuarioId),
    db.prepare(`UPDATE crm_interesados SET actualizado_en = datetime('now') WHERE id = ?`).bind(id),
  ]);
  return insercion.results[0].id;
}

/** Lo borra quien lo creó o un administrador. Su historial cae con él. */
export async function borrarInteresado(id: number, sesion: Pick<Sesion, 'usuario_id' | 'rol'>): Promise<void> {
  const actual = await interesadoPorId(id);
  if (sesion.rol !== 'ADMIN' && actual.creadoPor !== sesion.usuario_id) {
    throw new ErrorCrm('Solo quien lo agregó o un administrador puede borrarlo', 403);
  }
  const db = await obtenerDB();
  await db.prepare(`DELETE FROM crm_interesados WHERE id = ?`).bind(id).run();
}

/**
 * Una solicitud de visita desde la ficha de una propiedad entra sola como
 * tarjeta «Nuevo» en su tablero, con el mensaje como primera nota. Las demás
 * variantes del formulario no traen propiedad y se quedan en Solicitudes.
 * El UNIQUE de solicitud_id evita duplicarla si se llama dos veces.
 */
export async function interesadoDesdeSolicitud(solicitudId: number, lead: Lead): Promise<number | null> {
  if (lead.variante !== 'visita' || !lead.propiedad) return null;
  const db = await obtenerDB();
  const propiedad = await db.prepare(`SELECT id FROM propiedades WHERE slug = ?`).bind(lead.propiedad).first<{ id: number }>();
  if (!propiedad) return null;

  const fila = await db
    .prepare(
      `INSERT INTO crm_interesados (propiedad_id, nombre, telefono, email, origen, solicitud_id)
       VALUES (?, ?, ?, ?, 'formulario', ?)
       ON CONFLICT(solicitud_id) DO NOTHING
       RETURNING id`,
    )
    .bind(propiedad.id, lead.nombre, lead.telefono, lead.email, solicitudId)
    .first<{ id: number }>();
  if (!fila) return null;

  const partes = [lead.motivo === MOTIVO_REUNION ? 'Pidió una reunión desde el sitio.' : 'Pidió información desde el sitio.'];
  if (lead.fecha) partes.push(`Fecha preferida: ${lead.fecha}.`);
  if (lead.mensaje) partes.push(lead.mensaje);
  await db
    .prepare(`INSERT INTO crm_actividades (interesado_id, tipo, detalle) VALUES (?, 'nota', ?)`)
    .bind(fila.id, partes.join(' ').slice(0, MAX_DETALLE))
    .run();
  return fila.id;
}
