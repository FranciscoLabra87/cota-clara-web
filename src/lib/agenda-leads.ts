import { nombreTipo, type TipoPropiedad } from '@/data/properties';
import { obtenerDB } from './db';
import { esCanalLead, esEstadoLead, type EstadoLead } from './agenda-leads-estados';

export { ESTADOS_LEAD, CANALES_LEAD, esEstadoLead, nombreEstadoLead, numeroWhatsApp, type EstadoLead } from './agenda-leads-estados';

// Agenda de leads: los interesados que llegan por fuera del sitio (los chats
// del Marketplace, sobre todo), con lo que contestaron, qué hay que hacer y
// cuándo volver a contactarlos. Lo ve y lo edita el equipo; el broker no.

export class ErrorLead extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export type Lead = {
  id: number;
  nombre: string;
  telefono: string;
  email: string;
  canal: string;
  aviso: string;
  propiedadId: number | null;
  propiedadTitulo: string | null;
  propiedadSlug: string | null;
  interesadoId: number | null;
  respuestas: string;
  nota: string;
  estado: EstadoLead;
  /** AAAA-MM-DD */
  proximo: string | null;
  responsableId: number | null;
  responsableNombre: string | null;
};

export type DatosLead = {
  nombre: string;
  telefono: string;
  email: string;
  canal: string;
  aviso: string;
  propiedadId: number | null;
  respuestas: string;
  nota: string;
  estado: EstadoLead;
  proximo: string | null;
  responsableId: number | null;
};

export const MAX_RESPUESTAS = 3000;
export const MAX_NOTA_LEAD = 2000;

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const esFecha = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Id opcional: vacío es null; algo que no es un id es undefined (error). */
function idOpcional(v: unknown): number | null | undefined {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function validarLead(body: Record<string, unknown>): { ok: true; datos: DatosLead } | { ok: false; error: string } {
  const nombre = texto(body.nombre, 120);
  if (nombre.length < 2) return { ok: false, error: 'Escribe el nombre del lead' };

  const email = texto(body.email, 160);
  if (email && !EMAIL.test(email)) return { ok: false, error: 'El correo no es válido' };

  const canal = texto(body.canal, 40) || 'marketplace';
  if (!esCanalLead(canal)) return { ok: false, error: 'El canal no es válido' };

  const estado = texto(body.estado, 20) || 'pendiente';
  if (!esEstadoLead(estado)) return { ok: false, error: 'El estado no es válido' };

  // Lo largo se rechaza en vez de cortarse: lo que contestó no se pierde a medias.
  const respuestas = typeof body.respuestas === 'string' ? body.respuestas.trim() : '';
  if (respuestas.length > MAX_RESPUESTAS) return { ok: false, error: `Lo que contestó pasa de ${MAX_RESPUESTAS} caracteres` };
  const nota = typeof body.nota === 'string' ? body.nota.trim() : '';
  if (nota.length > MAX_NOTA_LEAD) return { ok: false, error: `Qué hacer pasa de ${MAX_NOTA_LEAD} caracteres` };

  const proximo = texto(body.proximo, 10) || null;
  if (proximo && !esFecha(proximo)) return { ok: false, error: 'La fecha del próximo contacto no es válida' };

  const propiedadId = idOpcional(body.propiedadId);
  const responsableId = idOpcional(body.responsableId);
  if (propiedadId === undefined || responsableId === undefined) {
    return { ok: false, error: 'Revisa la propiedad o el responsable' };
  }

  return {
    ok: true,
    datos: {
      nombre,
      telefono: texto(body.telefono, 40),
      email,
      canal,
      aviso: texto(body.aviso, 160),
      propiedadId,
      respuestas,
      nota,
      estado,
      proximo,
      responsableId,
    },
  };
}

// ─── Lecturas ───

type Fila = {
  id: number;
  nombre: string;
  telefono: string;
  email: string;
  canal: string;
  aviso: string;
  propiedad_id: number | null;
  propiedad_titulo: string | null;
  propiedad_slug: string | null;
  propiedad_tipo: TipoPropiedad | null;
  propiedad_comuna: string | null;
  interesado_id: number | null;
  respuestas: string;
  nota: string;
  estado: EstadoLead;
  proximo: string | null;
  responsable_id: number | null;
  responsable_nombre: string | null;
};

const aLead = (f: Fila): Lead => ({
  id: f.id,
  nombre: f.nombre,
  telefono: f.telefono,
  email: f.email,
  canal: f.canal,
  aviso: f.aviso,
  propiedadId: f.propiedad_id,
  propiedadTitulo:
    f.propiedad_id === null
      ? null
      : f.propiedad_titulo?.trim() || `${nombreTipo(f.propiedad_tipo ?? 'casa')} · ${f.propiedad_comuna ?? ''}`,
  propiedadSlug: f.propiedad_slug,
  interesadoId: f.interesado_id,
  respuestas: f.respuestas,
  nota: f.nota,
  estado: f.estado,
  proximo: f.proximo,
  responsableId: f.responsable_id,
  responsableNombre: f.responsable_nombre,
});

/**
 * Toda la agenda. Primero los abiertos, por fecha de próximo contacto (los
 * sin fecha al final); después los agendados y al último los descartados.
 */
export async function listarLeads(): Promise<Lead[]> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(
      `SELECT l.id, l.nombre, l.telefono, l.email, l.canal, l.aviso, l.propiedad_id,
              p.titulo AS propiedad_titulo, p.slug AS propiedad_slug, p.tipo AS propiedad_tipo, p.comuna AS propiedad_comuna,
              l.interesado_id, l.respuestas, l.nota, l.estado, l.proximo, l.responsable_id, u.nombre AS responsable_nombre
       FROM agenda_leads l
       LEFT JOIN propiedades p ON p.id = l.propiedad_id
       LEFT JOIN usuarios u ON u.id = l.responsable_id
       ORDER BY CASE l.estado WHEN 'descartado' THEN 2 WHEN 'agendado' THEN 1 ELSE 0 END,
                l.proximo IS NULL, l.proximo, l.id`,
    )
    .all<Fila>();
  return results.map(aLead);
}

/** Quiénes pueden llevar un lead: el equipo activo. El broker no ve la agenda. */
export async function responsablesAgenda(): Promise<{ id: number; nombre: string }[]> {
  const db = await obtenerDB();
  const { results } = await db
    .prepare(`SELECT id, nombre FROM usuarios WHERE activo = 1 AND rol <> 'BROKER' ORDER BY nombre`)
    .all<{ id: number; nombre: string }>();
  return results;
}

// ─── Escrituras ───

/** La propiedad tiene que existir y el responsable ser del equipo y estar activo. */
async function revisarReferencias(datos: DatosLead): Promise<void> {
  const db = await obtenerDB();
  if (datos.propiedadId !== null) {
    const p = await db.prepare(`SELECT id FROM propiedades WHERE id = ?`).bind(datos.propiedadId).first();
    if (!p) throw new ErrorLead('Esa propiedad no existe', 422);
  }
  if (datos.responsableId !== null) {
    const u = await db.prepare(`SELECT id FROM usuarios WHERE id = ? AND activo = 1 AND rol <> 'BROKER'`)
      .bind(datos.responsableId)
      .first();
    if (!u) throw new ErrorLead('Ese responsable no es del equipo o está desactivado', 422);
  }
}

export async function crearLead(datos: DatosLead, usuarioId: number): Promise<number> {
  await revisarReferencias(datos);
  const db = await obtenerDB();
  const fila = await db
    .prepare(
      `INSERT INTO agenda_leads (nombre, telefono, email, canal, aviso, propiedad_id, respuestas, nota, estado, proximo, responsable_id, creado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .bind(
      datos.nombre,
      datos.telefono,
      datos.email,
      datos.canal,
      datos.aviso,
      datos.propiedadId,
      datos.respuestas,
      datos.nota,
      datos.estado,
      datos.proximo,
      datos.responsableId,
      usuarioId,
    )
    .first<{ id: number }>();
  return fila!.id;
}

export async function actualizarLead(id: number, datos: DatosLead): Promise<void> {
  await revisarReferencias(datos);
  const db = await obtenerDB();
  const fila = await db
    .prepare(
      `UPDATE agenda_leads
       SET nombre = ?, telefono = ?, email = ?, canal = ?, aviso = ?, propiedad_id = ?, respuestas = ?, nota = ?,
           estado = ?, proximo = ?, responsable_id = ?, actualizado_en = datetime('now')
       WHERE id = ? RETURNING id`,
    )
    .bind(
      datos.nombre,
      datos.telefono,
      datos.email,
      datos.canal,
      datos.aviso,
      datos.propiedadId,
      datos.respuestas,
      datos.nota,
      datos.estado,
      datos.proximo,
      datos.responsableId,
      id,
    )
    .first();
  if (!fila) throw new ErrorLead('Ese lead ya no existe', 404);
}

/** El cambio rápido desde la lista: solo el estado. */
export async function cambiarEstadoLead(id: number, estado: EstadoLead): Promise<void> {
  const db = await obtenerDB();
  const fila = await db
    .prepare(`UPDATE agenda_leads SET estado = ?, actualizado_en = datetime('now') WHERE id = ? RETURNING id`)
    .bind(estado, id)
    .first();
  if (!fila) throw new ErrorLead('Ese lead ya no existe', 404);
}

export async function borrarLead(id: number): Promise<void> {
  const db = await obtenerDB();
  const fila = await db.prepare(`DELETE FROM agenda_leads WHERE id = ? RETURNING id`).bind(id).first();
  if (!fila) throw new ErrorLead('Ese lead ya no existe', 404);
}
