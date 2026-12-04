import { obtenerDB } from '@/lib/db';
import type { DatosEvento, EventoAgenda } from './modelo';

const CAMPOS = 'id, titulo, fecha, hora, lugar, detalle';

export async function listarEventos(): Promise<EventoAgenda[]> {
  const db = await obtenerDB();
  const { results } = await db.prepare(`SELECT ${CAMPOS} FROM agenda_eventos ORDER BY fecha, hora, id`).all<EventoAgenda>();
  return results;
}

export async function proximoEvento(hoy: string): Promise<EventoAgenda | null> {
  const db = await obtenerDB();
  return db.prepare(
    `SELECT ${CAMPOS} FROM agenda_eventos WHERE fecha >= ? ORDER BY fecha, hora, id LIMIT 1`,
  ).bind(hoy).first<EventoAgenda>();
}

export async function eventoPorId(id: number): Promise<EventoAgenda | null> {
  const db = await obtenerDB();
  return db.prepare(`SELECT ${CAMPOS} FROM agenda_eventos WHERE id = ?`).bind(id).first<EventoAgenda>();
}

export async function crearEvento({ titulo, fecha, hora, lugar, detalle }: DatosEvento, usuarioId: number) {
  const db = await obtenerDB();
  return db.prepare(
    `INSERT INTO agenda_eventos (titulo, fecha, hora, lugar, detalle, creado_por)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING ${CAMPOS}`,
  ).bind(titulo, fecha, hora, lugar, detalle, usuarioId).first<EventoAgenda>();
}

export async function actualizarEvento(id: number, { titulo, fecha, hora, lugar, detalle }: DatosEvento) {
  const db = await obtenerDB();
  return db.prepare(
    `UPDATE agenda_eventos SET titulo = ?, fecha = ?, hora = ?, lugar = ?, detalle = ?, actualizado_en = datetime('now')
     WHERE id = ? RETURNING ${CAMPOS}`,
  ).bind(titulo, fecha, hora, lugar, detalle, id).first<EventoAgenda>();
}
