import { VERSION_GRAPH } from './meta';

/**
 * Lo que el tablero de marketing trae de Meta: los formularios instantáneos y
 * sus contactos, los anuncios con sus números y los seguidores de Instagram y
 * Facebook. Solo lee: no crea, no pausa ni activa nada, y la API de Graph no
 * cobra por leer.
 *
 * Corre en dos lugares: en el cron de `worker.ts`, fuera de Next, y en el botón
 * «Sincronizar ahora» del panel. Por eso recibe la base y la configuración
 * como parámetros y no importa nada de Next ni de `db.ts`.
 *
 * Cada paso va por su cuenta: si Meta niega los anuncios, los contactos de los
 * formularios igual llegan. Lo que falló queda escrito en
 * `marketing_sincronizacion` para que el tablero lo muestre.
 */

const GRAPH = `https://graph.facebook.com/${VERSION_GRAPH}`;

export type ConfigMarketing = {
  token: string;
  pageId?: string;
  igId?: string;
  cuentaAnuncios?: string;
};

/**
 * Basta el token. La página, Instagram y la cuenta publicitaria se descubren
 * con él si no vienen; los secretos sirven para fijarlos cuando hay más de una.
 */
export function configMarketing(fuente: Record<string, unknown> = process.env): ConfigMarketing | null {
  const leer = (clave: string) => (typeof fuente[clave] === 'string' ? (fuente[clave] as string).trim() : '');
  const token = leer('META_TOKEN');
  if (!token) return null;
  const cuenta = leer('META_AD_ACCOUNT_ID').replace(/^act_/, '');
  return {
    token,
    pageId: leer('META_PAGE_ID') || undefined,
    igId: leer('META_IG_ID') || undefined,
    cuentaAnuncios: cuenta || undefined,
  };
}

// ── Lecturas de Graph ────────────────────────────────────────────────────

type Lectura<T> = { ok: true; datos: T } | { ok: false; error: string };
type Pagina<T> = { data?: T[]; paging?: { next?: string } };

async function leer<T>(ruta: string, token: string): Promise<Lectura<T>> {
  // Las páginas siguientes llegan como URL completa con su propio token.
  const url = ruta.startsWith('https://')
    ? ruta
    : `${GRAPH}/${ruta}${ruta.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`;
  if (!url.startsWith('https://graph.facebook.com/')) return { ok: false, error: 'Meta devolvió una dirección inesperada.' };

  let res: Response;
  try {
    res = await fetch(url);
  } catch (e) {
    return { ok: false, error: `No se pudo contactar a Meta: ${e instanceof Error ? e.message : 'error de red'}` };
  }
  let datos: Record<string, unknown>;
  try {
    datos = (await res.json()) as Record<string, unknown>;
  } catch {
    return { ok: false, error: `Meta respondió ${res.status} sin JSON.` };
  }
  if (!res.ok || datos.error) {
    const err = (datos.error ?? {}) as { message?: string; code?: number };
    const codigo = err.code != null ? ` (código ${err.code})` : '';
    return { ok: false, error: `${(err.message ?? `Meta respondió ${res.status}.`).slice(0, 300)}${codigo}` };
  }
  return { ok: true, datos: datos as T };
}

/** Recorre la paginación de Graph hasta `maxPaginas`. */
async function leerTodo<T>(ruta: string, token: string, maxPaginas = 5): Promise<Lectura<T[]>> {
  const filas: T[] = [];
  let siguiente: string | undefined = ruta;
  for (let i = 0; siguiente && i < maxPaginas; i += 1) {
    const pagina: Lectura<Pagina<T>> = await leer<Pagina<T>>(siguiente, token);
    if (!pagina.ok) return pagina;
    filas.push(...(pagina.datos.data ?? []));
    siguiente = pagina.datos.paging?.next;
  }
  return { ok: true, datos: filas };
}

// ── Funciones puras: de lo que devuelve Meta a lo que se guarda ──────────

/** '2026-12-09T15:04:05+0000' → '2026-12-09 15:04:05', en UTC como el resto de la base. */
export function fechaUtc(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const fecha = new Date(valor.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
  if (Number.isNaN(fecha.getTime())) return null;
  return fecha.toISOString().slice(0, 19).replace('T', ' ');
}

const DIA_CHILE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' });
export const diaChile = (fecha: Date) => DIA_CHILE.format(fecha);

export type Pregunta = { clave: string; etiqueta: string; tipo: string };
export type Respuesta = { pregunta: string; respuesta: string };
export type DatosContacto = { nombre: string; telefono: string; email: string; respuestas: Respuesta[] };

/** Las etiquetas que Meta usa para sus campos de contacto prellenados. */
const ETIQUETAS_META: Record<string, string> = {
  full_name: 'Nombre',
  first_name: 'Nombre',
  last_name: 'Apellido',
  email: 'Correo',
  phone_number: 'Teléfono',
  city: 'Ciudad',
};

/** Separa los datos de contacto del resto de las respuestas del formulario. */
export function datosDelContacto(campos: unknown, preguntas: Pregunta[] = []): DatosContacto {
  const etiquetas = new Map(preguntas.map((p) => [p.clave, p.etiqueta]));
  const valores = new Map<string, string>();
  for (const campo of Array.isArray(campos) ? campos : []) {
    const c = campo as { name?: unknown; values?: unknown };
    if (typeof c.name !== 'string') continue;
    const v = Array.isArray(c.values) ? c.values.filter((x) => typeof x === 'string').join(', ') : '';
    valores.set(c.name, v.trim().slice(0, 500));
  }

  const nombre = valores.get('full_name') || [valores.get('first_name'), valores.get('last_name')].filter(Boolean).join(' ');
  const respuestas: Respuesta[] = [];
  for (const [clave, respuesta] of valores) {
    if (['full_name', 'first_name', 'last_name', 'email', 'phone_number'].includes(clave)) continue;
    respuestas.push({ pregunta: etiquetas.get(clave) || ETIQUETAS_META[clave] || clave.replace(/_/g, ' '), respuesta });
  }
  return {
    nombre: (nombre || 'Sin nombre').slice(0, 120),
    telefono: (valores.get('phone_number') ?? '').slice(0, 40),
    email: (valores.get('email') ?? '').slice(0, 160),
    respuestas,
  };
}

export type Destino = { formularioId: string | null; url: string; llamadaAccion: string; texto: string };

/**
 * A dónde manda un anuncio y qué dice. Meta lo guarda en sitios distintos según
 * el formato (link_data, video_data, asset_feed_spec), así que se recorre el
 * creativo entero buscando cada cosa.
 */
export function destinoDelCreativo(creativo: unknown): Destino {
  let formularioId: string | null = null;
  let url = '';
  let llamadaAccion = '';
  const textos: string[] = [];

  const visitar = (nodo: unknown, clave = ''): void => {
    if (Array.isArray(nodo)) {
      nodo.forEach((n) => visitar(n, clave));
      return;
    }
    if (nodo && typeof nodo === 'object') {
      for (const [k, v] of Object.entries(nodo as Record<string, unknown>)) visitar(v, k);
      return;
    }
    if (typeof nodo !== 'string' && typeof nodo !== 'number') return;
    const valor = String(nodo);
    if (clave === 'lead_gen_form_id' && !formularioId) formularioId = valor;
    else if (['link', 'website_url', 'link_url'].includes(clave) && /^https?:\/\//.test(valor) && !url) url = valor;
    else if (['call_to_action_type', 'call_to_action_types', 'type'].includes(clave) && /^[A-Z_]{3,}$/.test(valor) && !llamadaAccion) llamadaAccion = valor;
    else if (['message', 'body', 'text'].includes(clave) && valor.trim()) textos.push(valor.trim());
  };
  visitar(creativo);

  // El texto más largo suele ser el cuerpo del anuncio; el resto son titulares.
  const texto = textos.sort((a, b) => b.length - a.length)[0] ?? '';
  return { formularioId, url: url.slice(0, 500), llamadaAccion, texto: texto.slice(0, 2000) };
}

export type Resultados = { contactos: number; llamadas: number; conversaciones: number };

/**
 * Los resultados que importan, sacados de `actions`. Meta informa el mismo lead
 * con varios nombres, así que se toma el mayor y no la suma.
 */
export function resultadosDeAcciones(acciones: unknown): Resultados {
  let contactos = 0;
  let llamadas = 0;
  let conversaciones = 0;
  for (const a of Array.isArray(acciones) ? acciones : []) {
    const { action_type: tipo, value } = a as { action_type?: unknown; value?: unknown };
    const n = Number(value);
    if (typeof tipo !== 'string' || !Number.isFinite(n)) continue;
    if (['lead', 'onsite_conversion.lead_grouped', 'leadgen_grouped', 'offsite_conversion.fb_pixel_lead'].includes(tipo)) contactos = Math.max(contactos, n);
    else if (tipo.startsWith('click_to_call')) llamadas = Math.max(llamadas, n);
    else if (tipo.startsWith('onsite_conversion.messaging_conversation_started')) conversaciones = Math.max(conversaciones, n);
  }
  return { contactos, llamadas, conversaciones };
}

/** El slug de una ficha del sitio, si la URL apunta a una. */
export function slugDeUrl(url: string): string | null {
  const m = /^https?:\/\/(?:www\.)?cotaclara\.cl\/propiedades\/([a-z0-9-]+)/i.exec(url);
  return m ? m[1].toLowerCase() : null;
}

// ── Sincronización ───────────────────────────────────────────────────────

export type Paso = { paso: string; ok: boolean; detalle: string };
export type ResumenSincronizacion = { pasos: Paso[]; contactosNuevos: number; alCrm: number };

type Cuentas = { token: string; tokenPagina: string; pageId: string | null; igId: string | null; cuentaAnuncios: string | null; moneda: string };

async function descubrir(config: ConfigMarketing, pasos: Paso[]): Promise<Cuentas> {
  const c: Cuentas = {
    token: config.token,
    tokenPagina: config.token,
    pageId: config.pageId ?? null,
    igId: config.igId ?? null,
    cuentaAnuncios: config.cuentaAnuncios ?? null,
    moneda: '',
  };

  // Un token de usuario o de usuario del sistema lista sus páginas; uno de
  // página es la página misma.
  if (!c.pageId) {
    const paginas = await leer<Pagina<{ id: string; access_token?: string; instagram_business_account?: { id: string } }>>(
      'me/accounts?fields=id,name,access_token,instagram_business_account&limit=10',
      c.token,
    );
    const primera = paginas.ok ? paginas.datos.data?.[0] : undefined;
    if (primera) {
      c.pageId = primera.id;
      if (primera.access_token) c.tokenPagina = primera.access_token;
      c.igId ??= primera.instagram_business_account?.id ?? null;
    } else {
      const yo = await leer<{ id?: string; instagram_business_account?: { id: string } }>('me?fields=id,instagram_business_account', c.token);
      if (yo.ok && yo.datos.id) {
        c.pageId = yo.datos.id;
        c.igId ??= yo.datos.instagram_business_account?.id ?? null;
      }
    }
  }

  // Los formularios y sus contactos se leen con el token de la página.
  if (c.pageId && c.tokenPagina === c.token) {
    const pagina = await leer<{ access_token?: string; instagram_business_account?: { id: string } }>(
      `${c.pageId}?fields=access_token,instagram_business_account`,
      c.token,
    );
    if (pagina.ok) {
      if (pagina.datos.access_token) c.tokenPagina = pagina.datos.access_token;
      c.igId ??= pagina.datos.instagram_business_account?.id ?? null;
    }
  }

  if (!c.cuentaAnuncios) {
    const cuentas = await leer<Pagina<{ id: string; currency?: string }>>('me/adaccounts?fields=id,currency&limit=10', c.token);
    const primera = cuentas.ok ? cuentas.datos.data?.[0] : undefined;
    if (primera) {
      c.cuentaAnuncios = primera.id.replace(/^act_/, '');
      c.moneda = primera.currency ?? '';
    }
  }
  if (c.cuentaAnuncios && !c.moneda) {
    const cuenta = await leer<{ currency?: string }>(`act_${c.cuentaAnuncios}?fields=currency`, c.token);
    if (cuenta.ok) c.moneda = cuenta.datos.currency ?? '';
  }

  pasos.push({
    paso: 'Cuentas',
    ok: Boolean(c.pageId),
    detalle: c.pageId
      ? `Página ${c.pageId}${c.igId ? ` · Instagram ${c.igId}` : ' · sin Instagram'}${c.cuentaAnuncios ? ` · cuenta publicitaria ${c.cuentaAnuncios}` : ' · sin cuenta publicitaria'}`
      : 'El token no da acceso a ninguna página. Revisa que el usuario del sistema tenga asignada la página de Cota Clara.',
  });
  return c;
}

type FormularioMeta = {
  id: string;
  name?: string;
  status?: string;
  leads_count?: number;
  created_time?: string;
  questions?: { key?: string; label?: string; type?: string }[];
  context_card?: { title?: string; content?: string[] };
};

type LeadMeta = {
  id: string;
  created_time?: string;
  ad_id?: string;
  ad_name?: string;
  campaign_name?: string;
  form_id?: string;
  platform?: string;
  is_organic?: boolean;
  field_data?: unknown;
};

async function sincronizarFormularios(db: D1Database, c: Cuentas, pasos: Paso[]): Promise<number> {
  if (!c.pageId) return 0;
  const formularios = await leerTodo<FormularioMeta>(
    `${c.pageId}/leadgen_forms?fields=id,name,status,leads_count,created_time,questions,context_card&limit=50`,
    c.tokenPagina,
    3,
  );
  if (!formularios.ok) {
    pasos.push({ paso: 'Formularios', ok: false, detalle: formularios.error });
    return 0;
  }

  const preguntasDe = new Map<string, Pregunta[]>();
  if (formularios.datos.length) await db.batch(
    formularios.datos.map((f) => {
      const preguntas: Pregunta[] = (f.questions ?? []).map((q) => ({
        clave: q.key ?? '',
        etiqueta: q.label ?? ETIQUETAS_META[q.key ?? ''] ?? q.key ?? '',
        tipo: q.type ?? '',
      }));
      preguntasDe.set(f.id, preguntas);
      const introduccion = [f.context_card?.title, ...(f.context_card?.content ?? [])].filter(Boolean).join(' · ').slice(0, 1000);
      return db
        .prepare(
          `INSERT INTO meta_formularios (id, nombre, estado, preguntas, introduccion, contactos_meta, creado_en, actualizado_en)
           VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, estado = excluded.estado, preguntas = excluded.preguntas,
             introduccion = excluded.introduccion, contactos_meta = excluded.contactos_meta, actualizado_en = datetime('now')`,
        )
        .bind(f.id, (f.name ?? '').slice(0, 200), f.status ?? '', JSON.stringify(preguntas), introduccion, Number(f.leads_count ?? 0), fechaUtc(f.created_time));
    }),
  );

  // Solo se piden los contactos de los formularios donde Meta cuenta más de
  // los que ya hay guardados.
  const { results: guardados } = await db
    .prepare(`SELECT formulario_id, count(*) AS n, max(creado_en) AS ultimo FROM meta_contactos GROUP BY formulario_id`)
    .all<{ formulario_id: string; n: number; ultimo: string }>();
  const porFormulario = new Map(guardados.map((g) => [g.formulario_id, g]));

  let nuevos = 0;
  const errores: string[] = [];
  for (const f of formularios.datos) {
    const ya = porFormulario.get(f.id);
    if (Number(f.leads_count ?? 0) <= (ya?.n ?? 0)) continue;

    let ruta = `${f.id}/leads?fields=id,created_time,ad_id,ad_name,campaign_name,form_id,platform,is_organic,field_data&limit=100`;
    if (ya?.ultimo) {
      // Una hora de margen: Meta filtra por segundos y la base guarda sin zona.
      const desde = Math.floor(new Date(`${ya.ultimo.replace(' ', 'T')}Z`).getTime() / 1000) - 3600;
      ruta += `&filtering=${encodeURIComponent(JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: desde }]))}`;
    }
    const leads = await leerTodo<LeadMeta>(ruta, c.tokenPagina);
    if (!leads.ok) {
      errores.push(`${f.name ?? f.id}: ${leads.error}`);
      continue;
    }
    if (!leads.datos.length) continue;

    const resultados = await db.batch(
      leads.datos.map((l) => {
        const d = datosDelContacto(l.field_data, preguntasDe.get(f.id));
        return db
          .prepare(
            `INSERT INTO meta_contactos (id, formulario_id, anuncio_id, anuncio_nombre, campana_nombre, plataforma, organico,
               nombre, telefono, email, respuestas, creado_en)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO NOTHING`,
          )
          .bind(
            l.id,
            l.form_id ?? f.id,
            l.ad_id ?? null,
            (l.ad_name ?? '').slice(0, 200),
            (l.campaign_name ?? '').slice(0, 200),
            (l.platform ?? '').slice(0, 20),
            l.is_organic ? 1 : 0,
            d.nombre,
            d.telefono,
            d.email,
            JSON.stringify(d.respuestas),
            fechaUtc(l.created_time) ?? new Date().toISOString().slice(0, 19).replace('T', ' '),
          );
      }),
    );
    nuevos += resultados.reduce((n, r) => n + (r.meta.changes ?? 0), 0);
  }

  pasos.push({
    paso: 'Formularios',
    ok: errores.length === 0,
    detalle: [`${formularios.datos.length} formularios · ${nuevos} contactos nuevos`, ...errores].join(' · '),
  });
  return nuevos;
}

type AnuncioMeta = {
  id: string;
  name?: string;
  effective_status?: string;
  created_time?: string;
  campaign?: { id?: string; name?: string; objective?: string };
  adset?: { name?: string };
  creative?: unknown;
};

type InsightMeta = {
  ad_id: string;
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  inline_link_clicks?: string;
  actions?: unknown;
};

async function sincronizarAnuncios(db: D1Database, c: Cuentas, pasos: Paso[]): Promise<void> {
  if (!c.cuentaAnuncios) {
    pasos.push({
      paso: 'Anuncios',
      ok: false,
      detalle: 'El token no ve ninguna cuenta publicitaria. Asígnala al usuario del sistema o define META_AD_ACCOUNT_ID.',
    });
    return;
  }
  const cuenta = `act_${c.cuentaAnuncios}`;
  const [anuncios, numeros] = await Promise.all([
    leerTodo<AnuncioMeta>(
      `${cuenta}/ads?fields=id,name,effective_status,created_time,campaign{id,name,objective},adset{name},creative{body,title,call_to_action_type,link_url,object_story_spec,asset_feed_spec}&limit=100`,
      c.token,
      3,
    ),
    leerTodo<InsightMeta>(
      `${cuenta}/insights?level=ad&date_preset=maximum&fields=ad_id,spend,impressions,reach,clicks,inline_link_clicks,actions&limit=200`,
      c.token,
      3,
    ),
  ]);
  if (!anuncios.ok) {
    pasos.push({ paso: 'Anuncios', ok: false, detalle: anuncios.error });
    return;
  }

  const porAnuncio = new Map((numeros.ok ? numeros.datos : []).map((n) => [n.ad_id, n]));
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  if (anuncios.datos.length) {
    await db.batch(
      anuncios.datos.map((a) => {
        const destino = destinoDelCreativo(a.creative);
        const n = porAnuncio.get(a.id);
        const r = resultadosDeAcciones(n?.actions);
        return db
          .prepare(
            `INSERT INTO meta_anuncios (id, nombre, estado, campana_id, campana_nombre, objetivo, conjunto_nombre, llamada_accion, texto,
               formulario_id, destino_url, moneda, gasto, impresiones, alcance, clics, clics_enlace, contactos, llamadas, conversaciones,
               creado_en, actualizado_en)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
             ON CONFLICT(id) DO UPDATE SET nombre = excluded.nombre, estado = excluded.estado, campana_id = excluded.campana_id,
               campana_nombre = excluded.campana_nombre, objetivo = excluded.objetivo, conjunto_nombre = excluded.conjunto_nombre,
               llamada_accion = excluded.llamada_accion, texto = excluded.texto, formulario_id = excluded.formulario_id,
               destino_url = excluded.destino_url, moneda = excluded.moneda, gasto = excluded.gasto, impresiones = excluded.impresiones,
               alcance = excluded.alcance, clics = excluded.clics, clics_enlace = excluded.clics_enlace, contactos = excluded.contactos,
               llamadas = excluded.llamadas, conversaciones = excluded.conversaciones, actualizado_en = datetime('now')`,
          )
          .bind(
            a.id,
            (a.name ?? '').slice(0, 200),
            a.effective_status ?? '',
            a.campaign?.id ?? '',
            (a.campaign?.name ?? '').slice(0, 200),
            a.campaign?.objective ?? '',
            (a.adset?.name ?? '').slice(0, 200),
            destino.llamadaAccion,
            destino.texto,
            destino.formularioId,
            destino.url,
            c.moneda,
            num(n?.spend),
            num(n?.impressions),
            num(n?.reach),
            num(n?.clicks),
            num(n?.inline_link_clicks),
            r.contactos,
            r.llamadas,
            r.conversaciones,
            fechaUtc(a.created_time),
          );
      }),
    );
  }

  pasos.push({
    paso: 'Anuncios',
    ok: numeros.ok,
    detalle: numeros.ok
      ? `${anuncios.datos.length} anuncios`
      : `${anuncios.datos.length} anuncios, sin sus números: ${numeros.error}`,
  });
}

async function sincronizarSeguidores(db: D1Database, c: Cuentas, pasos: Paso[], ahora: Date): Promise<void> {
  const hoy = diaChile(ahora);
  const sentencias: D1PreparedStatement[] = [];
  const errores: string[] = [];
  const fila = (red: string, dia: string, seguidores: number | null, seguidos: number | null, nuevos: number | null) =>
    db
      .prepare(
        `INSERT INTO redes_seguidores (red, dia, seguidores, seguidos, nuevos) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(red, dia) DO UPDATE SET seguidores = COALESCE(excluded.seguidores, seguidores),
           seguidos = COALESCE(excluded.seguidos, seguidos), nuevos = COALESCE(excluded.nuevos, nuevos)`,
      )
      .bind(red, dia, seguidores, seguidos, nuevos);

  if (c.igId) {
    const perfil = await leer<{ followers_count?: number; follows_count?: number }>(`${c.igId}?fields=followers_count,follows_count`, c.token);
    if (perfil.ok) sentencias.push(fila('instagram', hoy, perfil.datos.followers_count ?? null, perfil.datos.follows_count ?? null, null));
    else errores.push(`Instagram: ${perfil.error}`);

    // Instagram informa los seguidores nuevos de cada uno de los últimos 30 días.
    const hasta = Math.floor(ahora.getTime() / 1000);
    const desde = hasta - 29 * 86_400;
    const serie = await leer<{ data?: { values?: { value?: number; end_time?: string }[] }[] }>(
      `${c.igId}/insights?metric=follower_count&period=day&since=${desde}&until=${hasta}`,
      c.token,
    );
    if (serie.ok) {
      for (const v of serie.datos.data?.[0]?.values ?? []) {
        if (typeof v.value !== 'number' || !v.end_time) continue;
        // end_time es el cierre del día: medio día antes cae dentro de él.
        const dia = new Date(new Date(v.end_time.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')).getTime() - 12 * 3_600_000).toISOString().slice(0, 10);
        sentencias.push(fila('instagram', dia, null, null, v.value));
      }
    } else {
      errores.push(`Seguidores nuevos de Instagram: ${serie.error}`);
    }
  }

  if (c.pageId) {
    const pagina = await leer<{ followers_count?: number; fan_count?: number }>(`${c.pageId}?fields=followers_count,fan_count`, c.tokenPagina);
    if (pagina.ok) sentencias.push(fila('facebook', hoy, pagina.datos.followers_count ?? pagina.datos.fan_count ?? null, null, null));
    else errores.push(`Facebook: ${pagina.error}`);
  }

  if (sentencias.length) await db.batch(sentencias);
  pasos.push({ paso: 'Seguidores', ok: errores.length === 0, detalle: errores.length ? errores.join(' · ') : 'Instagram y Facebook al día' });
}

/** El tope de la nota que deja en el CRM, el mismo de las notas del equipo. */
const MAX_NOTA = 2000;

const RED: Record<string, string> = { ig: 'Instagram', fb: 'Facebook', instagram: 'Instagram', facebook: 'Facebook' };

/**
 * Pasa al CRM los contactos de los formularios que ya tienen ficha asignada.
 * Entran como tarjeta Nuevo con una nota que cuenta de dónde vinieron y qué
 * respondieron. No necesita a Meta: corre también al asignar un formulario.
 */
export async function pasarContactosAlCrm(db: D1Database): Promise<number> {
  const { results } = await db
    .prepare(
      `SELECT c.id, c.nombre, c.telefono, c.email, c.respuestas, c.anuncio_nombre, c.campana_nombre, c.plataforma, c.creado_en,
              f.nombre AS formulario, f.propiedad_id
       FROM meta_contactos c
       JOIN meta_formularios f ON f.id = c.formulario_id
       JOIN propiedades p ON p.id = f.propiedad_id AND p.baja_en IS NULL
       WHERE c.interesado_id IS NULL
       ORDER BY c.creado_en
       LIMIT 50`,
    )
    .all<{
      id: string;
      nombre: string;
      telefono: string;
      email: string;
      respuestas: string;
      anuncio_nombre: string;
      campana_nombre: string;
      plataforma: string;
      creado_en: string;
      formulario: string;
      propiedad_id: number;
    }>();

  let pasados = 0;
  for (const c of results) {
    const interesado = await db
      .prepare(
        `INSERT INTO crm_interesados (propiedad_id, nombre, telefono, email, origen, creado_en, actualizado_en)
         VALUES (?, ?, ?, ?, 'formulario', ?, ?) RETURNING id`,
      )
      .bind(c.propiedad_id, c.nombre, c.telefono, c.email, c.creado_en, c.creado_en)
      .first<{ id: number }>();
    if (!interesado) continue;

    // Si otra sincronización lo tomó primero, esta tarjeta sobra.
    const tomado = await db
      .prepare(`UPDATE meta_contactos SET interesado_id = ? WHERE id = ? AND interesado_id IS NULL`)
      .bind(interesado.id, c.id)
      .run();
    if (!tomado.meta.changes) {
      await db.prepare(`DELETE FROM crm_interesados WHERE id = ?`).bind(interesado.id).run();
      continue;
    }

    let respuestas: Respuesta[] = [];
    try {
      respuestas = JSON.parse(c.respuestas) as Respuesta[];
    } catch {
      // Sin respuestas legibles la nota sale igual.
    }
    const partes = [
      `Llegó por el formulario de Meta «${c.formulario || 'sin nombre'}»${RED[c.plataforma] ? ` en ${RED[c.plataforma]}` : ''}.`,
      c.anuncio_nombre ? `Anuncio: ${c.anuncio_nombre}.` : '',
      c.campana_nombre ? `Campaña: ${c.campana_nombre}.` : '',
      ...respuestas.map((r) => `${r.pregunta}: ${r.respuesta}.`),
    ].filter(Boolean);
    await db
      .prepare(`INSERT INTO crm_actividades (interesado_id, tipo, detalle, fecha) VALUES (?, 'nota', ?, ?)`)
      .bind(interesado.id, partes.join(' ').slice(0, MAX_NOTA), c.creado_en)
      .run();
    pasados += 1;
  }
  return pasados;
}

async function guardarEstado(db: D1Database, pasos: Paso[]): Promise<void> {
  const ok = pasos.every((p) => p.ok);
  await db
    .prepare(
      `INSERT INTO marketing_sincronizacion (id, ultima_en, ultimo_ok_en, pasos) VALUES (1, datetime('now'), CASE WHEN ? THEN datetime('now') END, ?)
       ON CONFLICT(id) DO UPDATE SET ultima_en = excluded.ultima_en,
         ultimo_ok_en = COALESCE(excluded.ultimo_ok_en, marketing_sincronizacion.ultimo_ok_en), pasos = excluded.pasos`,
    )
    .bind(ok ? 1 : 0, JSON.stringify(pasos))
    .run();
}

/**
 * Trae todo lo de Meta y lo deja en la base. Sin configuración no hace nada:
 * el tablero muestra entonces cómo conectarlo.
 */
export async function sincronizarMarketing(db: D1Database, config: ConfigMarketing | null, ahora = new Date()): Promise<ResumenSincronizacion | null> {
  if (!config) return null;
  const pasos: Paso[] = [];
  const cuentas = await descubrir(config, pasos);

  const contactosNuevos = await sincronizarFormularios(db, cuentas, pasos).catch((e) => {
    pasos.push({ paso: 'Formularios', ok: false, detalle: e instanceof Error ? e.message : 'error desconocido' });
    return 0;
  });
  await sincronizarAnuncios(db, cuentas, pasos).catch((e) => {
    pasos.push({ paso: 'Anuncios', ok: false, detalle: e instanceof Error ? e.message : 'error desconocido' });
  });
  await sincronizarSeguidores(db, cuentas, pasos, ahora).catch((e) => {
    pasos.push({ paso: 'Seguidores', ok: false, detalle: e instanceof Error ? e.message : 'error desconocido' });
  });
  const alCrm = await pasarContactosAlCrm(db).catch((e) => {
    pasos.push({ paso: 'CRM', ok: false, detalle: e instanceof Error ? e.message : 'error desconocido' });
    return 0;
  });

  await guardarEstado(db, pasos).catch(() => {});
  return { pasos, contactosNuevos, alCrm };
}
