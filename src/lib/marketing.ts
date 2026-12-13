import { tituloPropiedad } from '@/data/properties';
import { obtenerDB } from './db';
import { type AnuncioDiagnostico, type EstadoFicha, type FormularioDiagnostico, type Hallazgo, diagnosticar } from './marketing-diagnostico';
import { configMarketing, diaChile, type Paso, type Pregunta, slugDeUrl } from './marketing-meta';
import { campanaDeOrigen, type Fuente, fuenteDeOrigen } from './origen';
import { type PropiedadAdmin, propiedadesDelPanel } from './propiedades';

/**
 * Lo que muestra /panel/marketing, leído de la base. Lo de Meta llega por la
 * sincronización (`marketing-meta.ts`); lo del sitio, de las solicitudes, el
 * CRM y las visitas que ya se guardan. Nada de esto llama a Meta.
 */

export type FichaEnlazada = { id: number; titulo: string; slug: string; estado: EstadoFicha };

export type AnuncioPanel = AnuncioDiagnostico & {
  id: string;
  campanaNombre: string;
  objetivo: string;
  formularioNombre: string | null;
  destinoUrl: string;
  alcance: number;
  impresiones: number;
  creadoEn: string | null;
  fichaEnlazada: FichaEnlazada | null;
};

export type FormularioPanel = FormularioDiagnostico & {
  id: string;
  introduccion: string;
  preguntas: Pregunta[];
  contactosMeta: number;
  guardados: number;
  ultimos30: number;
  ultimoEn: string | null;
  propiedadId: number | null;
  propiedadTitulo: string | null;
};

export type ContactoPanel = {
  id: string;
  nombre: string;
  telefono: string;
  email: string;
  plataforma: string;
  formularioNombre: string;
  anuncioNombre: string;
  creadoEn: string;
  interesadoId: number | null;
  propiedadId: number | null;
  etapa: string | null;
  contactado: boolean;
};

export type PaginaCampana = {
  id: number;
  titulo: string;
  slug: string;
  estado: EstadoFicha;
  visitas7: number;
  visitas30: number;
  solicitudes30: number;
  interesadosActivos: number;
  contactosMeta: number;
  anunciosActivos: number;
};

export type OrigenWeb = { fuente: Fuente; campana: string; solicitudes: number };

export type SerieRedes = { dia: string; instagram: number | null; facebook: number | null; nuevosInstagram: number | null };

export type DatosMarketing = {
  configurada: boolean;
  sincronizacion: { ultimaEn: string | null; ultimoOkEn: string | null; pasos: Paso[] } | null;
  totales: {
    gasto: number;
    moneda: string;
    contactosAnuncios: number;
    contactosMeta30: number;
    solicitudesWeb30: number;
    sinContacto: number;
    seguidoresInstagram: number | null;
    seguidoresFacebook: number | null;
    seguidosInstagram: number | null;
  };
  hallazgos: Hallazgo[];
  anuncios: AnuncioPanel[];
  formularios: FormularioPanel[];
  contactos: ContactoPanel[];
  paginas: PaginaCampana[];
  origenes: OrigenWeb[];
  redes: SerieRedes[];
  /** Las fichas que se pueden asignar a un formulario. */
  opcionesFicha: { id: number; titulo: string }[];
};

const leerJson = <T>(texto: string, porDefecto: T): T => {
  try {
    return JSON.parse(texto) as T;
  } catch {
    return porDefecto;
  }
};

const estadoDe = (p: PropiedadAdmin | undefined): EstadoFicha =>
  !p ? 'NO_EXISTE' : p.bajaEn ? 'BAJA' : p.estado === 'PUBLICADA' ? 'PUBLICADA' : 'BORRADOR';

/** Hace `dias` días, en hora de Chile, como lo guardan las visitas. */
const diaHace = (ahora: Date, dias: number) => diaChile(new Date(ahora.getTime() - dias * 86_400_000));

export async function datosMarketing(ahora = new Date()): Promise<DatosMarketing> {
  const db = await obtenerDB();
  const hace30 = diaHace(ahora, 29);
  const hace7 = diaHace(ahora, 6);

  const [
    propiedades,
    sincronizacion,
    anunciosFilas,
    formulariosFilas,
    contactosFilas,
    contactos30,
    crmSinContacto,
    solicitudesSinResponder,
    origenesFilas,
    visitasFilas,
    solicitudesPorFicha,
    crmPorFicha,
    redesFilas,
  ] = await Promise.all([
    propiedadesDelPanel({ incluirBajas: true }),
    db.prepare(`SELECT ultima_en, ultimo_ok_en, pasos FROM marketing_sincronizacion WHERE id = 1`).first<{ ultima_en: string | null; ultimo_ok_en: string | null; pasos: string }>(),
    db
      .prepare(
        `SELECT a.*, f.nombre AS formulario_nombre, f.propiedad_id AS formulario_propiedad
         FROM meta_anuncios a LEFT JOIN meta_formularios f ON f.id = a.formulario_id
         ORDER BY (a.estado = 'ACTIVE') DESC, a.gasto DESC, a.creado_en DESC`,
      )
      .all<Record<string, unknown>>(),
    db
      .prepare(
        `SELECT f.*,
           (SELECT count(*) FROM meta_contactos c WHERE c.formulario_id = f.id) AS guardados,
           (SELECT count(*) FROM meta_contactos c WHERE c.formulario_id = f.id AND c.creado_en >= datetime(?, '-30 days')) AS ultimos30,
           (SELECT count(*) FROM meta_contactos c WHERE c.formulario_id = f.id AND c.interesado_id IS NULL) AS sin_crm,
           (SELECT max(creado_en) FROM meta_contactos c WHERE c.formulario_id = f.id) AS ultimo_en
         FROM meta_formularios f
         ORDER BY (f.estado = 'ACTIVE') DESC, ultimo_en DESC, f.creado_en DESC`,
      )
      .bind(ahora.toISOString())
      .all<Record<string, unknown>>(),
    db
      .prepare(
        `SELECT c.id, c.nombre, c.telefono, c.email, c.plataforma, c.anuncio_nombre, c.creado_en, c.interesado_id,
                f.nombre AS formulario_nombre, i.propiedad_id, i.etapa,
                EXISTS (SELECT 1 FROM crm_actividades a WHERE a.interesado_id = c.interesado_id AND a.tipo IN ('llamada','mensaje','visita')) AS contactado
         FROM meta_contactos c
         LEFT JOIN meta_formularios f ON f.id = c.formulario_id
         LEFT JOIN crm_interesados i ON i.id = c.interesado_id
         ORDER BY c.creado_en DESC
         LIMIT 30`,
      )
      .all<Record<string, unknown>>(),
    db.prepare(`SELECT count(*) AS n FROM meta_contactos WHERE creado_en >= datetime(?, '-30 days')`).bind(ahora.toISOString()).first<{ n: number }>(),
    db
      .prepare(
        `SELECT count(*) AS n FROM crm_interesados i
         JOIN propiedades p ON p.id = i.propiedad_id AND p.baja_en IS NULL
         WHERE i.etapa = 'nuevo' AND i.creado_en < datetime(?, '-1 day')
           AND NOT EXISTS (SELECT 1 FROM crm_actividades a WHERE a.interesado_id = i.id AND a.tipo IN ('llamada','mensaje','visita'))`,
      )
      .bind(ahora.toISOString())
      .first<{ n: number }>(),
    db
      .prepare(`SELECT count(*) AS n FROM solicitudes WHERE estado IN ('pendiente','error') AND creada_en < datetime(?, '-1 day')`)
      .bind(ahora.toISOString())
      .first<{ n: number }>(),
    db
      .prepare(`SELECT origen, count(*) AS n FROM solicitudes WHERE creada_en >= datetime(?, '-30 days') GROUP BY origen`)
      .bind(ahora.toISOString())
      .all<{ origen: string; n: number }>(),
    db
      .prepare(
        `SELECT propiedad_id, sum(total) AS visitas30, sum(CASE WHEN dia >= ? THEN total ELSE 0 END) AS visitas7
         FROM propiedad_visitas WHERE dia >= ? GROUP BY propiedad_id`,
      )
      .bind(hace7, hace30)
      .all<{ propiedad_id: number; visitas30: number; visitas7: number }>(),
    db
      .prepare(`SELECT propiedad, count(*) AS n FROM solicitudes WHERE creada_en >= datetime(?, '-30 days') AND propiedad <> '' GROUP BY propiedad`)
      .bind(ahora.toISOString())
      .all<{ propiedad: string; n: number }>(),
    db
      .prepare(`SELECT propiedad_id, count(*) AS n FROM crm_interesados WHERE etapa NOT IN ('cerrado','descartado') GROUP BY propiedad_id`)
      .all<{ propiedad_id: number; n: number }>(),
    db
      .prepare(`SELECT red, dia, seguidores, seguidos, nuevos FROM redes_seguidores WHERE dia >= ? ORDER BY dia`)
      .bind(diaHace(ahora, 34))
      .all<{ red: string; dia: string; seguidores: number | null; seguidos: number | null; nuevos: number | null }>(),
  ]);

  const porId = new Map(propiedades.map((p) => [p.id, p]));
  const porSlug = new Map(propiedades.map((p) => [p.slug, p]));
  const enlazada = (p: PropiedadAdmin | undefined, slug = ''): FichaEnlazada | null =>
    p ? { id: p.id, titulo: tituloPropiedad(p), slug: p.slug, estado: estadoDe(p) } : slug ? { id: 0, titulo: slug, slug, estado: 'NO_EXISTE' } : null;

  const texto = (v: unknown) => (typeof v === 'string' ? v : '');
  const numero = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  const anuncios: AnuncioPanel[] = anunciosFilas.results.map((a) => {
    const destinoUrl = texto(a.destino_url);
    const slug = slugDeUrl(destinoUrl);
    // Manda al sitio si su enlace es una ficha; si es de formulario, la ficha
    // es la que el equipo le asignó a ese formulario.
    const ficha = slug ? enlazada(porSlug.get(slug), slug) : a.formulario_propiedad ? enlazada(porId.get(numero(a.formulario_propiedad))) : null;
    return {
      id: texto(a.id),
      nombre: texto(a.nombre) || texto(a.id),
      estado: texto(a.estado),
      campanaNombre: texto(a.campana_nombre),
      objetivo: texto(a.objetivo),
      llamadaAccion: texto(a.llamada_accion),
      texto: texto(a.texto),
      formularioNombre: a.formulario_nombre == null ? null : texto(a.formulario_nombre),
      destinoUrl,
      moneda: texto(a.moneda),
      gasto: numero(a.gasto),
      impresiones: numero(a.impresiones),
      alcance: numero(a.alcance),
      clicsEnlace: numero(a.clics_enlace),
      contactos: numero(a.contactos),
      llamadas: numero(a.llamadas),
      conversaciones: numero(a.conversaciones),
      creadoEn: a.creado_en == null ? null : texto(a.creado_en),
      fichaEnlazada: ficha,
      // Para el diagnóstico solo cuenta cuando el anuncio manda al sitio: un
      // formulario de Meta no depende de que la ficha esté publicada.
      ficha: slug && ficha ? { titulo: ficha.titulo, estado: ficha.estado } : null,
    };
  });

  const formularios: FormularioPanel[] = formulariosFilas.results.map((f) => {
    const propiedadId = f.propiedad_id == null ? null : numero(f.propiedad_id);
    const p = propiedadId ? porId.get(propiedadId) : undefined;
    return {
      id: texto(f.id),
      nombre: texto(f.nombre) || texto(f.id),
      estado: texto(f.estado),
      introduccion: texto(f.introduccion),
      preguntas: leerJson<Pregunta[]>(texto(f.preguntas), []),
      contactosMeta: numero(f.contactos_meta),
      guardados: numero(f.guardados),
      ultimos30: numero(f.ultimos30),
      sinCrm: numero(f.sin_crm),
      ultimoEn: f.ultimo_en == null ? null : texto(f.ultimo_en),
      propiedadId,
      propiedadTitulo: p ? tituloPropiedad(p) : null,
      asignado: propiedadId != null,
    };
  });

  const contactos: ContactoPanel[] = contactosFilas.results.map((c) => ({
    id: texto(c.id),
    nombre: texto(c.nombre),
    telefono: texto(c.telefono),
    email: texto(c.email),
    plataforma: texto(c.plataforma),
    formularioNombre: texto(c.formulario_nombre),
    anuncioNombre: texto(c.anuncio_nombre),
    creadoEn: texto(c.creado_en),
    interesadoId: c.interesado_id == null ? null : numero(c.interesado_id),
    propiedadId: c.propiedad_id == null ? null : numero(c.propiedad_id),
    etapa: c.etapa == null ? null : texto(c.etapa),
    contactado: numero(c.contactado) > 0,
  }));

  // Páginas de campaña: los proyectos vivos, las fichas a las que mandan los
  // anuncios y las asignadas a un formulario.
  const ids = new Set<number>();
  for (const p of propiedades) if (p.condicion === 'nuevo' && !p.bajaEn) ids.add(p.id);
  for (const a of anuncios) if (a.fichaEnlazada?.id) ids.add(a.fichaEnlazada.id);
  for (const f of formularios) if (f.propiedadId) ids.add(f.propiedadId);

  const visitas = new Map(visitasFilas.results.map((v) => [v.propiedad_id, v]));
  const solicitudesFicha = new Map(solicitudesPorFicha.results.map((s) => [s.propiedad, s.n]));
  const crmFicha = new Map(crmPorFicha.results.map((c) => [c.propiedad_id, c.n]));
  const paginas: PaginaCampana[] = [...ids]
    .map((id) => porId.get(id))
    .filter((p): p is PropiedadAdmin => Boolean(p))
    .map((p) => ({
      id: p.id,
      titulo: tituloPropiedad(p),
      slug: p.slug,
      estado: estadoDe(p),
      visitas7: numero(visitas.get(p.id)?.visitas7),
      visitas30: numero(visitas.get(p.id)?.visitas30),
      solicitudes30: solicitudesFicha.get(p.slug) ?? 0,
      interesadosActivos: crmFicha.get(p.id) ?? 0,
      contactosMeta: formularios.filter((f) => f.propiedadId === p.id).reduce((n, f) => n + f.guardados, 0),
      anunciosActivos: anuncios.filter((a) => a.estado === 'ACTIVE' && a.fichaEnlazada?.id === p.id).length,
    }))
    .sort((a, b) => b.anunciosActivos - a.anunciosActivos || b.visitas30 - a.visitas30);

  // Solicitudes del sitio por fuente y campaña.
  const agrupado = new Map<string, OrigenWeb>();
  for (const o of origenesFilas.results) {
    const fuente = fuenteDeOrigen(o.origen);
    const campana = campanaDeOrigen(o.origen);
    const clave = `${fuente}|${campana}`;
    const fila = agrupado.get(clave) ?? { fuente, campana, solicitudes: 0 };
    fila.solicitudes += o.n;
    agrupado.set(clave, fila);
  }
  const origenes = [...agrupado.values()].sort((a, b) => b.solicitudes - a.solicitudes);

  // Seguidores por día.
  const dias = new Map<string, SerieRedes>();
  for (const r of redesFilas.results) {
    const fila = dias.get(r.dia) ?? { dia: r.dia, instagram: null, facebook: null, nuevosInstagram: null };
    if (r.red === 'instagram') {
      fila.instagram = r.seguidores ?? fila.instagram;
      fila.nuevosInstagram = r.nuevos ?? fila.nuevosInstagram;
    } else {
      fila.facebook = r.seguidores ?? fila.facebook;
    }
    dias.set(r.dia, fila);
  }
  const redes = [...dias.values()].sort((a, b) => a.dia.localeCompare(b.dia));
  const ultimo = (red: 'instagram' | 'facebook') => {
    const filas = redesFilas.results.filter((r) => r.red === red && r.seguidores != null);
    return filas[filas.length - 1] ?? null;
  };

  const pasos = sincronizacion ? leerJson<Paso[]>(sincronizacion.pasos, []) : [];
  const configurada = configMarketing() !== null;
  const hallazgos = diagnosticar({
    configurada,
    sincronizacion: sincronizacion ? { ultimaEn: sincronizacion.ultima_en, pasos } : null,
    anuncios,
    formularios,
    crmSinContacto: crmSinContacto?.n ?? 0,
    solicitudesSinResponder: solicitudesSinResponder?.n ?? 0,
  });

  const conGasto = anuncios.filter((a) => a.gasto > 0);
  return {
    configurada,
    sincronizacion: sincronizacion ? { ultimaEn: sincronizacion.ultima_en, ultimoOkEn: sincronizacion.ultimo_ok_en, pasos } : null,
    totales: {
      gasto: conGasto.reduce((n, a) => n + a.gasto, 0),
      moneda: conGasto[0]?.moneda ?? 'CLP',
      contactosAnuncios: anuncios.reduce((n, a) => n + a.contactos, 0),
      contactosMeta30: contactos30?.n ?? 0,
      solicitudesWeb30: origenesFilas.results.reduce((n, o) => n + o.n, 0),
      sinContacto: (crmSinContacto?.n ?? 0) + (solicitudesSinResponder?.n ?? 0),
      seguidoresInstagram: ultimo('instagram')?.seguidores ?? null,
      seguidoresFacebook: ultimo('facebook')?.seguidores ?? null,
      seguidosInstagram: ultimo('instagram')?.seguidos ?? null,
    },
    hallazgos,
    anuncios,
    formularios,
    contactos,
    paginas,
    origenes,
    redes,
    opcionesFicha: propiedades
      .filter((p) => !p.bajaEn)
      .sort((a, b) => Number(b.condicion === 'nuevo') - Number(a.condicion === 'nuevo') || tituloPropiedad(a).localeCompare(tituloPropiedad(b), 'es'))
      .map((p) => ({ id: p.id, titulo: `${tituloPropiedad(p)} · CC-${p.id}` })),
  };
}

/** Asigna la ficha a cuyo CRM van los contactos de un formulario. */
export async function asignarFormulario(formularioId: string, propiedadId: number | null): Promise<'ok' | 'no-existe' | 'ficha-invalida'> {
  const db = await obtenerDB();
  if (propiedadId !== null) {
    const p = await db.prepare(`SELECT id FROM propiedades WHERE id = ? AND baja_en IS NULL`).bind(propiedadId).first();
    if (!p) return 'ficha-invalida';
  }
  const r = await db
    .prepare(`UPDATE meta_formularios SET propiedad_id = ?, actualizado_en = datetime('now') WHERE id = ?`)
    .bind(propiedadId, formularioId)
    .run();
  return r.meta.changes ? 'ok' : 'no-existe';
}
