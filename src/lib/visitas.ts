import { ACCIONES_CLIC, type AccionClic } from './clics-acciones';
import { obtenerDB } from './db';

// Contador de visitas de las fichas públicas. Suma por propiedad y por día,
// sin guardar nada de quién visitó: ni ip, ni navegador, ni cookies.

const DIA_CHILE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' });

/** El día en Chile, como YYYY-MM-DD. Lo que pasa a las 22:00 cuenta para hoy, no para mañana. */
export const diaDeChile = (fecha = new Date()) => DIA_CHILE.format(fecha);

// Tope de visitas contadas por día, sumando todas las propiedades. El
// endpoint es público y cada visita escribe en la base: sin tope, un script
// podría gastar la cuota diaria de escrituras de D1, y con ella se caerían
// también el formulario de contacto y el panel. Pasado el tope, las visitas
// de ese día dejan de sumarse y lo demás sigue funcionando.
export const MAX_VISITAS_POR_DIA = 20_000;

/**
 * Suma una visita a la ficha de ese slug, si está publicada. Devuelve si se
 * contó. Un slug que no existe, un borrador o el tope del día no cuentan.
 */
export async function contarVisita(slug: string, dia = diaDeChile()): Promise<boolean> {
  const db = await obtenerDB();
  const resultado = await db
    .prepare(
      `INSERT INTO propiedad_visitas (propiedad_id, dia, total)
       SELECT id, ?1, 1 FROM propiedades
       WHERE slug = ?2 AND estado = 'PUBLICADA'
         AND (SELECT COALESCE(SUM(total), 0) FROM propiedad_visitas WHERE dia = ?1) < ?3
       ON CONFLICT (propiedad_id, dia) DO UPDATE SET total = total + 1`,
    )
    .bind(dia, slug, MAX_VISITAS_POR_DIA)
    .run();
  return (resultado.meta.changes ?? 0) > 0;
}

export type Visitas = { total: number; semana: number };

/** Visitas de cada propiedad: el total histórico y las de los últimos 7 días, hoy incluido. */
export async function visitasPorPropiedad(hoy = new Date()): Promise<Map<number, Visitas>> {
  const desde = diaDeChile(new Date(hoy.getTime() - 6 * 24 * 60 * 60 * 1000));
  const db = await obtenerDB();
  const { results } = await db
    .prepare(
      `SELECT propiedad_id, SUM(total) AS total, SUM(CASE WHEN dia >= ? THEN total ELSE 0 END) AS semana
       FROM propiedad_visitas GROUP BY propiedad_id`,
    )
    .bind(desde)
    .all<{ propiedad_id: number; total: number; semana: number }>();
  return new Map(results.map((f) => [f.propiedad_id, { total: f.total, semana: f.semana }]));
}

// Tope de clics contados por día entre todas las propiedades, por la misma
// razón que el de visitas. Un interesado pulsa uno o dos botones por ficha:
// pasar de esto en un día es un script, no gente.
export const MAX_CLICS_POR_DIA = 5_000;

/**
 * Suma un clic en un botón de contacto de la ficha de ese slug (WhatsApp,
 * llamar, solicitar visita o compartir), si está publicada. Igual que las
 * visitas: sin guardar quién pulsó, solo cuántos por día.
 */
export async function contarClic(slug: string, accion: AccionClic, dia = diaDeChile()): Promise<boolean> {
  const db = await obtenerDB();
  const resultado = await db
    .prepare(
      `INSERT INTO propiedad_clics (propiedad_id, dia, accion, total)
       SELECT id, ?1, ?2, 1 FROM propiedades
       WHERE slug = ?3 AND estado = 'PUBLICADA'
         AND (SELECT COALESCE(SUM(total), 0) FROM propiedad_clics WHERE dia = ?1) < ?4
       ON CONFLICT (propiedad_id, dia, accion) DO UPDATE SET total = total + 1`,
    )
    .bind(dia, accion, slug, MAX_CLICS_POR_DIA)
    .run();
  return (resultado.meta.changes ?? 0) > 0;
}

/** Clics de una propiedad por acción: el total histórico y los de los últimos 7 días. */
export type Clics = { total: number; semana: number; porAccion: Record<AccionClic, number> };

const sinClics = (): Clics => ({
  total: 0,
  semana: 0,
  porAccion: Object.fromEntries(ACCIONES_CLIC.map((a) => [a, 0])) as Record<AccionClic, number>,
});

/** Los clics de cada propiedad. Las que no tienen ninguno no salen en el mapa: usar `clicsDe`. */
export async function clicsPorPropiedad(hoy = new Date()): Promise<Map<number, Clics>> {
  const desde = diaDeChile(new Date(hoy.getTime() - 6 * 24 * 60 * 60 * 1000));
  const db = await obtenerDB();
  const { results } = await db
    .prepare(
      `SELECT propiedad_id, accion, SUM(total) AS total, SUM(CASE WHEN dia >= ? THEN total ELSE 0 END) AS semana
       FROM propiedad_clics GROUP BY propiedad_id, accion`,
    )
    .bind(desde)
    .all<{ propiedad_id: number; accion: string; total: number; semana: number }>();
  const mapa = new Map<number, Clics>();
  for (const f of results) {
    // Una acción que se sacó de la lista deja de mostrarse, pero sus filas quedan.
    if (!(ACCIONES_CLIC as readonly string[]).includes(f.accion)) continue;
    const c = mapa.get(f.propiedad_id) ?? sinClics();
    c.total += f.total;
    c.semana += f.semana;
    c.porAccion[f.accion as AccionClic] += f.total;
    mapa.set(f.propiedad_id, c);
  }
  return mapa;
}

/** Los clics de una propiedad, en cero si no tiene. */
export const clicsDe = (mapa: Map<number, Clics>, id: number): Clics => mapa.get(id) ?? sinClics();
