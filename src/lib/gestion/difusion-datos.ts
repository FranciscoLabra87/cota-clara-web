import { hashToken } from '@/lib/crypto';
import { obtenerDB } from '@/lib/db';
import {
  canalManual, canalesSimulados, datosParaVista, transiciones, urlMarketplace, validarCanal,
  type AccionSimulada, type CambioDifusion, type CanalDifusion,
  type EstadoDifusion, type EventoDifusion, type FichaDifusion, type VistaDifusion,
} from './difusion-modelo';

const canales = canalesSimulados.map(({ id }) => id);
const estados: readonly string[] = ['ACTIVO', 'PAUSADO', 'RETIRADO'];

// Una proyección del inventario maestro. Excluye coordenadas, archivos
// privados y campos de contacto. La misma lectura se comprueba al escribir,
// incluso si cambian el orden o los textos alternativos de las fotos.
const FUENTE = `SELECT json_object(
  'id', p.id, 'slug', p.slug, 'titulo', p.titulo, 'tipo', p.tipo,
  'operacion', p.operacion, 'comuna', p.comuna,
  'precio', json_object('valor', p.precio_valor, 'moneda', p.precio_moneda, 'periodo', p.precio_periodo),
  'gastosComunes', p.gastos_comunes, 'estado', p.estado, 'resumen', p.resumen, 'descripcion', p.descripcion,
  'superficieUtil', p.superficie_util, 'superficieTotal', p.superficie_total,
  'dormitorios', p.dormitorios, 'banos', p.banos,
  'fotos', (SELECT json_group_array(json_object('clave', foto.clave, 'alt', foto.alt))
    FROM (SELECT f.clave, f.alt FROM propiedad_fotos f WHERE f.propiedad_id = p.id ORDER BY f.orden, f.id) foto)
  ) AS ficha
  FROM propiedades p WHERE p.id = ?1`;

const EVENTOS = `SELECT e.id, e.canal, e.accion, e.modo, e.estado, r.revision, e.url, e.creado_en AS creadoEn
  FROM gestion_difusion_eventos e JOIN gestion_difusion_revisiones r ON r.id = e.revision_id`;

function avisoManualOcupado(parametroUrl: '?2' | '?10') {
  return `SELECT 1 FROM gestion_difusion_eventos m
    JOIN propiedades p ON p.id = m.propiedad_ref
    WHERE m.propiedad_ref <> ?1 AND m.canal = 'facebook-marketplace' AND m.url = ${parametroUrl} AND m.estado <> 'RETIRADO'
    AND m.id = (SELECT max(e.id) FROM gestion_difusion_eventos e WHERE e.propiedad_ref = m.propiedad_ref AND e.canal = m.canal)
  `;
}

// lower() en SQLite convierte las mayúsculas ASCII. Completa las del español.
function minusculasSql(columna: 'titulo' | 'comuna' | 'slug') {
  return Array.from('ÁÉÍÓÚÜÑ').reduce(
    (sql, letra) => `replace(${sql}, '${letra}', '${letra.toLowerCase()}')`,
    `lower(${columna})`,
  );
}

export async function buscarInventarioDifusion(q: string, pagina: number) {
  const db = await obtenerDB();
  const porPagina = 20;
  const consulta = q.normalize('NFC').toLocaleLowerCase('es-CL');
  const { results } = await db.prepare(`SELECT id, titulo, tipo, comuna, operacion, estado
    FROM propiedades
    WHERE ?1 = '' OR instr(${minusculasSql('titulo')}, ?1) > 0 OR instr(${minusculasSql('comuna')}, ?1) > 0
      OR instr(${minusculasSql('slug')}, ?1) > 0 OR cast(id AS TEXT) = ?1
    ORDER BY actualizado_en DESC, id DESC LIMIT ?2 OFFSET ?3`)
    .bind(consulta, porPagina + 1, (pagina - 1) * porPagina)
    .all<Pick<FichaDifusion, 'id' | 'titulo' | 'tipo' | 'comuna' | 'operacion' | 'estado'>>();
  return { propiedades: results.slice(0, porPagina), siguiente: results.length > porPagina };
}

async function leerFuente(db: D1Database, id: number) {
  const fuente = await db.prepare(FUENTE).bind(id).first<string>('ficha');
  if (!fuente) return null;
  const datos = datosParaVista(JSON.parse(fuente) as FichaDifusion);
  return { fuente, datos, huella: await hashToken(JSON.stringify(datos)) };
}

async function leerContextoDifusion(db: D1Database, id: number) {
  const fuente = await leerFuente(db, id);
  if (!fuente) return null;

  const [revision, ultimos] = await Promise.all([
    db.prepare('SELECT revision, huella FROM gestion_difusion_revisiones WHERE propiedad_ref = ? ORDER BY revision DESC LIMIT 1')
      .bind(id).first<{ revision: number; huella: string }>(),
    db.prepare(`${EVENTOS} WHERE e.id IN (
      SELECT MAX(id) FROM gestion_difusion_eventos WHERE propiedad_ref = ? GROUP BY canal
    )`).bind(id).all<EventoDifusion>(),
  ]);
  const ficha: VistaDifusion = {
    ...fuente.datos, huella: fuente.huella, revision: revision?.huella === fuente.huella ? revision.revision : null,
  };
  return { ficha, ultimos: ultimos.results, fuente: fuente.fuente };
}

export async function leerDifusion(id: number) {
  const db = await obtenerDB();
  const [lectura, historial] = await Promise.all([
    leerContextoDifusion(db, id),
    db.prepare(`${EVENTOS} WHERE e.propiedad_ref = ? ORDER BY e.id DESC LIMIT 20`).bind(id).all<EventoDifusion>(),
  ]);
  if (!lectura) return null;
  return { ficha: lectura.ficha, ultimos: lectura.ultimos, historial: historial.results };
}

export function leerCambioDifusion(valor: unknown): CambioDifusion | null {
  if (!valor || typeof valor !== 'object') return null;
  const { modo, accion, estado, url, solicitud, huella, canales: elegidos, previos } = valor as Record<string, unknown>;
  if (typeof solicitud !== 'string' || !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/.test(solicitud)) return null;
  if (typeof huella !== 'string' || !/^[a-f\d]{64}$/.test(huella)) return null;
  if (!previos || typeof previos !== 'object' || Array.isArray(previos)) return null;

  if (modo === 'SIMULADO') {
    if (typeof accion !== 'string' || !Object.hasOwn(transiciones, accion)) return null;
    if (!Array.isArray(elegidos) || !elegidos.length || elegidos.length > canales.length) return null;
    if (new Set(elegidos).size !== elegidos.length || !elegidos.every((id) => canales.includes(id))) return null;
    const destinos = canales.filter((canal) => elegidos.includes(canal));
    const comprobados = leerPrevios(previos, destinos);
    if (!comprobados) return null;
    return { modo, accion: accion as AccionSimulada, canales: destinos, solicitud, huella, previos: comprobados };
  }
  if (modo !== 'MANUAL' || typeof estado !== 'string' || !estados.includes(estado)) return null;
  const urlNormalizada = url === null ? null : urlMarketplace(url);
  if (urlNormalizada === null && (estado !== 'RETIRADO' || url !== null)) return null;
  const comprobados = leerPrevios(previos, [canalManual]);
  if (!comprobados) return null;
  return { modo, estado: estado as EstadoDifusion, url: urlNormalizada, solicitud, huella, previos: comprobados };
}

function leerPrevios(valor: object, destinos: readonly CanalDifusion[]): CambioDifusion['previos'] | null {
  const previos: CambioDifusion['previos'] = {};
  for (const canal of destinos) {
    if (!Object.hasOwn(valor, canal)) return null;
    const previo = (valor as Record<string, unknown>)[canal];
    if (previo !== null && !(typeof previo === 'number' && Number.isSafeInteger(previo) && previo > 0)) return null;
    previos[canal] = previo;
  }
  return previos;
}

type Resultado = { ok: true; eventos: EventoDifusion[]; repetido: boolean } |
  { ok: false; status: 404 | 409 | 422; error: string; errores?: Record<string, string[]> };

export async function registrarDifusion(id: number, actor: number, cambio: CambioDifusion): Promise<Resultado> {
  const db = await obtenerDB();
  const intencion = await hashToken(JSON.stringify({ id, actor, ...cambio }));
  const anteriores = await eventosDeSolicitud(db, cambio.solicitud);
  if (anteriores.length) return aceptarReintento(anteriores, intencion);

  async function recuperarReintento(error: string) {
    const eventos = await eventosDeSolicitud(db, cambio.solicitud);
    return eventos.length ? aceptarReintento(eventos, intencion) : conflicto(error);
  }

  const lectura = await leerContextoDifusion(db, id);
  if (!lectura) return { ok: false, status: 404, error: 'No existe esa propiedad.' };
  const { ficha, ultimos, fuente } = lectura;
  if (ficha.huella !== cambio.huella) return recuperarReintento('La ficha cambió. Vuelve a revisar el contenido.');
  const destinos = cambio.modo === 'SIMULADO' ? cambio.canales : [canalManual] as const;
  const estado = cambio.modo === 'SIMULADO' ? transiciones[cambio.accion].hasta : cambio.estado;
  const accion = cambio.modo === 'SIMULADO' ? cambio.accion : 'registrar';
  const url = cambio.modo === 'MANUAL' ? cambio.url : null;
  const errores: Record<string, string[]> = {};

  for (const canal of destinos) {
    const previo = ultimos.find((evento) => evento.canal === canal);
    if ((previo?.id ?? null) !== cambio.previos[canal]) return recuperarReintento('El estado de un canal cambió. Revisa la actividad.');
    if (cambio.modo === 'SIMULADO') {
      if (!transiciones[cambio.accion].desde.includes(previo?.estado ?? null)) {
        return conflicto('La acción no está disponible desde el estado de uno de los canales.');
      }
      if (cambio.accion === 'actualizar' && previo?.revision === ficha.revision) {
        return conflicto('Uno de los canales ya tiene esta revisión.');
      }
      if (estado === 'ACTIVO') {
        const validacion = validarCanal(ficha, canal);
        if (validacion.errores.length) errores[canal] = validacion.errores;
      }
    } else {
      if (estado === 'RETIRADO' && !previo) return conflicto('Registra el aviso antes de marcarlo retirado.');
      if (previo?.estado === estado && previo.url === url && previo.revision === ficha.revision) {
        return conflicto('El aviso ya tiene ese estado y esa revisión.');
      }
    }
  }

  if (Object.keys(errores).length) return { ok: false, status: 422, error: 'Completa los datos de los canales seleccionados.', errores };

  // Se comprueba la fuente y el último evento de todos los canales dentro de
  // la transacción. Así dos sesiones no dejan una simulación parcial, ni una
  // acción antigua vuelve a activar un aviso retirado posteriormente.
  const preparacion = `WITH fuente AS (${FUENTE}),
    destinos(canal, previo) AS (VALUES ${destinos.map((_, i) => `(?${i * 2 + 11}, ?${i * 2 + 12})`).join(', ')})
  `;
  const condiciones = `
    EXISTS (SELECT 1 FROM fuente WHERE ficha = ?2)
    AND NOT EXISTS (SELECT 1 FROM gestion_difusion_eventos WHERE solicitud = ?4)
    AND (?10 IS NULL OR ?9 = 'RETIRADO' OR NOT EXISTS (${avisoManualOcupado('?10')}))
    AND NOT EXISTS (
      SELECT 1 FROM destinos d
      WHERE coalesce((SELECT max(e.id) FROM gestion_difusion_eventos e WHERE e.propiedad_ref = ?1 AND e.canal = d.canal), 0) <> d.previo
    )`;
  const args = [
    id, fuente, ficha.huella, cambio.solicitud, intencion, actor, cambio.modo, accion, estado, url,
    ...destinos.flatMap((canal) => [canal, cambio.previos[canal] ?? 0]),
  ];
  const [, resultado] = await db.batch([
    db.prepare(`${preparacion}
      INSERT INTO gestion_difusion_revisiones(propiedad_id, propiedad_ref, revision, huella)
      SELECT ?1, ?1, (SELECT coalesce(max(revision), 0) + 1 FROM gestion_difusion_revisiones WHERE propiedad_ref = ?1), ?3
      WHERE ${condiciones}
      AND coalesce((SELECT huella FROM gestion_difusion_revisiones WHERE propiedad_ref = ?1 ORDER BY revision DESC LIMIT 1), '') <> ?3
    `).bind(...args),
    db.prepare(`${preparacion}
      INSERT INTO gestion_difusion_eventos(revision_id, propiedad_ref, actor_id, solicitud, intencion, canal, modo, accion, estado, url)
      SELECT CASE WHEN ?8 IN ('pausar', 'retirar')
          THEN (SELECT revision_id FROM gestion_difusion_eventos WHERE id = d.previo)
          ELSE (SELECT id FROM gestion_difusion_revisiones WHERE propiedad_ref = ?1 AND huella = ?3 ORDER BY revision DESC LIMIT 1)
        END,
        ?1, ?6, ?4, ?5, d.canal, ?7, ?8, ?9, ?10
      FROM destinos d WHERE ${condiciones}
    `).bind(...args),
  ]);

  const eventos = await eventosDeSolicitud(db, cambio.solicitud);
  if (!eventos.length) {
    const avisoDuplicado = url && estado !== 'RETIRADO'
      && await db.prepare(avisoManualOcupado('?2')).bind(id, url).first();
    return conflicto(avisoDuplicado
      ? 'Ese aviso de Marketplace ya está asociado a otra propiedad.'
      : 'La ficha o los canales cambiaron. Revisa los datos antes de continuar.');
  }
  return aceptarReintento(eventos, intencion, resultado.meta.changes === 0);
}

async function eventosDeSolicitud(db: D1Database, solicitud: string) {
  const { results } = await db.prepare(EVENTOS.replace('SELECT e.id', 'SELECT e.intencion, e.id') + ' WHERE e.solicitud = ? ORDER BY e.id')
    .bind(solicitud).all<EventoDifusion & { intencion: string }>();
  return results;
}

function aceptarReintento(eventos: Awaited<ReturnType<typeof eventosDeSolicitud>>, intencion: string, repetido = true): Resultado {
  if (eventos.some((evento) => evento.intencion !== intencion)) return conflicto('La solicitud anterior tenía datos distintos.');
  return { ok: true, eventos: eventos.map(({ intencion: _, ...evento }) => evento), repetido };
}

function conflicto(error: string): Resultado {
  return { ok: false, status: 409, error };
}
