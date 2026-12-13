import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comoJson, pedir, sesionDePrueba } from './sesion';

vi.mock('@/lib/db', () => ({
  obtenerDB: async () => env.DB,
  obtenerFotos: async () => env.FOTOS,
}));

const meta = await import('@/lib/marketing-meta');
const { armarOrigen, fuenteDeOrigen, limpiarOrigen } = await import('@/lib/origen');
const { diagnosticar } = await import('@/lib/marketing-diagnostico');
const { datosMarketing } = await import('@/lib/marketing');
const { POST: sincronizar } = await import('../src/app/api/panel/marketing/sincronizar/route');
const { PUT: asignar } = await import('../src/app/api/panel/marketing/formularios/[id]/route');

// ── Meta simulado ────────────────────────────────────────────────────────
// Responde según la ruta pedida, como haría Graph con una página, un
// Instagram y una cuenta publicitaria asignados al usuario del sistema.

const PAGINA = '1411877478676751';
const IG = '17841477481904960';
const CUENTA = '555';

type Lead = { id: string; created_time: string; field_data: { name: string; values: string[] }[]; ad_name?: string; campaign_name?: string; platform?: string };

const mundo = {
  leads: [] as Lead[],
  pedidos: [] as string[],
  tokens: [] as Array<[string, string]>,
  fallaAnuncios: false,
};

function respuesta(url: URL): unknown {
  const ruta = url.pathname.replace(/^\/v\d+\.\d+\//, '');
  if (ruta === 'me/accounts') return { data: [{ id: PAGINA, access_token: 'token-pagina', instagram_business_account: { id: IG } }] };
  if (ruta === 'me/adaccounts') return { data: [{ id: `act_${CUENTA}`, currency: 'CLP' }] };
  if (ruta === `${PAGINA}/leadgen_forms`) {
    return {
      data: [
        {
          id: '900',
          name: 'Parque Mackenna · Registrarte',
          status: 'ACTIVE',
          leads_count: mundo.leads.length,
          created_time: '2026-12-09T12:00:00+0000',
          questions: [
            { key: 'full_name', label: 'Nombre completo', type: 'FULL_NAME' },
            { key: 'phone_number', label: 'Teléfono', type: 'PHONE' },
            { key: 'renta', label: '¿Cuál es su renta actual?', type: 'CUSTOM' },
          ],
          context_card: { title: 'Parque Mackenna', content: ['Te mandamos los valores'] },
        },
      ],
    };
  }
  if (ruta === '900/leads') return { data: mundo.leads };
  if (ruta === `act_${CUENTA}/ads`) {
    if (mundo.fallaAnuncios) return { error: { message: 'Permisos insuficientes', code: 200 } };
    return {
      data: [
        {
          id: 'a1',
          name: 'Mackenna v1',
          effective_status: 'ACTIVE',
          campaign: { id: 'c1', name: 'Proyectos', objective: 'OUTCOME_LEADS' },
          creative: { object_story_spec: { video_data: { message: 'Desde UF 3.200', call_to_action: { type: 'SIGN_UP', value: { lead_gen_form_id: '900' } } } } },
        },
        {
          id: 'a2',
          name: 'Quinta Normal',
          effective_status: 'ACTIVE',
          campaign: { id: 'c2', name: 'Venta', objective: 'OUTCOME_TRAFFIC' },
          creative: {
            object_story_spec: {
              video_data: {
                message: '📩 Escríbenos por DM y agenda tu visita.',
                call_to_action: { type: 'CALL_NOW', value: { link: 'https://www.cotaclara.cl/propiedades/depto-quinta-normal' } },
              },
            },
          },
        },
        {
          id: 'a3',
          name: 'Solier',
          effective_status: 'PAUSED',
          campaign: { id: 'c1', name: 'Proyectos', objective: 'OUTCOME_LEADS' },
          creative: { body: 'Desde UF 2.073', call_to_action_type: 'SIGN_UP' },
        },
      ],
    };
  }
  if (ruta === `act_${CUENTA}/insights`) {
    return {
      data: [
        { ad_id: 'a1', spend: '12994', impressions: '5000', reach: '3000', clicks: '90', inline_link_clicks: '40', actions: [{ action_type: 'lead', value: '1' }, { action_type: 'onsite_conversion.lead_grouped', value: '1' }] },
        { ad_id: 'a2', spend: '20649', impressions: '9000', reach: '7000', clicks: '120', inline_link_clicks: '66', actions: [{ action_type: 'link_click', value: '66' }] },
        { ad_id: 'a3', spend: '12410', impressions: '6000', reach: '4000', clicks: '80', inline_link_clicks: '30', actions: [{ action_type: 'lead', value: '4' }] },
      ],
    };
  }
  if (ruta === IG) return { followers_count: 310, follows_count: 435 };
  if (ruta === `${IG}/insights`) {
    return { data: [{ values: [{ value: 12, end_time: '2026-11-26T08:00:00+0000' }, { value: 3, end_time: '2026-11-27T08:00:00+0000' }] }] };
  }
  if (ruta === PAGINA) return { followers_count: 22, fan_count: 20 };
  return { error: { message: `Ruta no simulada: ${ruta}`, code: 100 } };
}

const lead = (id: string, nombre: string, extra: Partial<Lead> = {}): Lead => ({
  id,
  created_time: '2026-12-10T15:00:00+0000',
  ad_name: 'Mackenna v1',
  campaign_name: 'Proyectos',
  platform: 'ig',
  field_data: [
    { name: 'full_name', values: [nombre] },
    { name: 'phone_number', values: ['+56911112222'] },
    { name: 'renta', values: ['$1.500.000'] },
  ],
  ...extra,
});

beforeEach(() => {
  mundo.leads = [lead('L1', 'Ana Pérez'), lead('L2', 'Bruno Díaz')];
  mundo.pedidos = [];
  mundo.tokens = [];
  mundo.fallaAnuncios = false;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (entrada) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url);
    mundo.pedidos.push(url.pathname);
    mundo.tokens.push([url.pathname, url.searchParams.get('access_token') ?? '']);
    const cuerpo = respuesta(url);
    const error = (cuerpo as { error?: unknown }).error;
    return Response.json(cuerpo, { status: error ? 400 : 200 });
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.META_TOKEN;
});

async function propiedad(slug: string, estado = 'PUBLICADA', condicion = 'nuevo') {
  const fila = await env.DB.prepare(
    `INSERT INTO propiedades (slug, tipo, operacion, condicion, comuna, sector, precio_valor, precio_moneda, resumen, publicada, estado)
     VALUES (?, 'departamento', 'venta', ?, 'Macul', '', 3200, 'UF', 'Resumen', '2026-12-01', ?) RETURNING id`,
  )
    .bind(slug, condicion, estado)
    .first<{ id: number }>();
  return fila!.id;
}

const config = { token: 'token-de-prueba' };

// ── Funciones puras ──────────────────────────────────────────────────────

describe('lo que devuelve Meta', () => {
  it('separa nombre, teléfono y correo de las demás respuestas', () => {
    const d = meta.datosDelContacto(
      [
        { name: 'first_name', values: ['Ana'] },
        { name: 'last_name', values: ['Pérez'] },
        { name: 'email', values: ['ana@example.com'] },
        { name: 'phone_number', values: ['+56911112222'] },
        { name: 'plazo', values: ['Dentro de 3 meses'] },
      ],
      [{ clave: 'plazo', etiqueta: '¿En qué plazo?', tipo: 'CUSTOM' }],
    );
    expect(d).toEqual({
      nombre: 'Ana Pérez',
      email: 'ana@example.com',
      telefono: '+56911112222',
      respuestas: [{ pregunta: '¿En qué plazo?', respuesta: 'Dentro de 3 meses' }],
    });
  });

  it('encuentra el formulario, el enlace, el botón y el texto del creativo', () => {
    expect(
      meta.destinoDelCreativo({
        object_story_spec: {
          link_data: { message: 'Texto largo del anuncio', name: 'Titular', call_to_action: { type: 'SIGN_UP', value: { lead_gen_form_id: '42' } } },
        },
      }),
    ).toEqual({ formularioId: '42', url: '', llamadaAccion: 'SIGN_UP', texto: 'Texto largo del anuncio' });

    expect(
      meta.destinoDelCreativo({ asset_feed_spec: { bodies: [{ text: 'Hola' }], link_urls: [{ website_url: 'https://www.cotaclara.cl/propiedades/x' }], call_to_action_types: ['LEARN_MORE'] } }),
    ).toEqual({ formularioId: null, url: 'https://www.cotaclara.cl/propiedades/x', llamadaAccion: 'LEARN_MORE', texto: 'Hola' });
  });

  it('cuenta un lead una vez aunque Meta lo informe con varios nombres', () => {
    expect(
      meta.resultadosDeAcciones([
        { action_type: 'lead', value: '3' },
        { action_type: 'onsite_conversion.lead_grouped', value: '3' },
        { action_type: 'click_to_call_call_confirm', value: '2' },
        { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '5' },
      ]),
    ).toEqual({ contactos: 3, llamadas: 2, conversaciones: 5 });
  });

  it('pasa las fechas a UTC y reconoce las fichas del sitio', () => {
    expect(meta.fechaUtc('2026-12-09T15:04:05+0000')).toBe('2026-12-09 15:04:05');
    expect(meta.fechaUtc('2026-12-09T12:04:05-0300')).toBe('2026-12-09 15:04:05');
    expect(meta.fechaUtc('basura')).toBeNull();
    expect(meta.slugDeUrl('https://cotaclara.cl/propiedades/parque-mackenna?utm_source=meta')).toBe('parque-mackenna');
    expect(meta.slugDeUrl('https://otro.cl/propiedades/x')).toBeNull();
  });

  it('sin token no hay configuración', () => {
    expect(meta.configMarketing({})).toBeNull();
    expect(meta.configMarketing({ META_TOKEN: ' t ', META_AD_ACCOUNT_ID: 'act_9' })).toEqual({ token: 't', cuentaAnuncios: '9', pageId: undefined, igId: undefined });
  });
});

describe('origen de las solicitudes del sitio', () => {
  it('anota los utm, el clic de anuncio sin su valor y quién la mandó', () => {
    const origen = armarOrigen('https://www.cotaclara.cl/propiedades/x?utm_source=meta&utm_medium=paid&utm_campaign=mackenna&fbclid=ABC123', 'https://l.instagram.com/');
    const d = new URLSearchParams(origen);
    expect(d.get('utm_campaign')).toBe('mackenna');
    expect(d.get('fbclid')).toBe('1');
    expect(d.get('ref')).toBe('l.instagram.com');
    expect(d.get('entrada')).toBe('/propiedades/x');
    expect(fuenteDeOrigen(origen)).toBe('Anuncio de Meta');
  });

  it('no anota como origen la navegación dentro del mismo sitio', () => {
    expect(new URLSearchParams(armarOrigen('https://www.cotaclara.cl/', 'https://cotaclara.cl/retail')).has('ref')).toBe(false);
  });

  it('clasifica las fuentes', () => {
    expect(fuenteDeOrigen('')).toBe('Sin dato');
    expect(fuenteDeOrigen('entrada=%2F')).toBe('Directo');
    expect(fuenteDeOrigen('ref=l.instagram.com')).toBe('Instagram');
    expect(fuenteDeOrigen('ref=www.google.com')).toBe('Google');
    expect(fuenteDeOrigen('utm_source=whatsapp')).toBe('WhatsApp');
    expect(fuenteDeOrigen('utm_source=marketplace&utm_medium=organic&utm_campaign=francisco')).toBe('Marketplace');
    expect(fuenteDeOrigen('ref=portalinmobiliario.com')).toBe('Otro sitio');
  });

  it('descarta claves desconocidas y recorta los valores', () => {
    expect(limpiarOrigen(`utm_source=meta&malo=1&utm_campaign=${'x'.repeat(300)}`)).toBe(`utm_source=meta&utm_campaign=${'x'.repeat(100)}`);
    expect(limpiarOrigen(42)).toBe('');
  });
});

// ── Sincronización ───────────────────────────────────────────────────────

describe('sincronizar con Meta', () => {
  it('sin configuración no llama a Meta ni escribe', async () => {
    expect(await meta.sincronizarMarketing(env.DB, null)).toBeNull();
    expect(mundo.pedidos).toEqual([]);
    expect(await env.DB.prepare('SELECT count(*) AS n FROM marketing_sincronizacion').first('n')).toBe(0);
  });

  it('trae formularios, contactos, anuncios y seguidores', async () => {
    const r = await meta.sincronizarMarketing(env.DB, config, new Date('2026-12-13T15:00:00Z'));
    expect(r?.pasos.every((p) => p.ok)).toBe(true);
    expect(r?.contactosNuevos).toBe(2);

    const formulario = await env.DB.prepare('SELECT * FROM meta_formularios').first<Record<string, unknown>>();
    expect(formulario).toMatchObject({ id: '900', nombre: 'Parque Mackenna · Registrarte', estado: 'ACTIVE', contactos_meta: 2, introduccion: 'Parque Mackenna · Te mandamos los valores' });

    const contacto = await env.DB.prepare(`SELECT * FROM meta_contactos WHERE id = 'L1'`).first<Record<string, unknown>>();
    expect(contacto).toMatchObject({ nombre: 'Ana Pérez', telefono: '+56911112222', plataforma: 'ig', creado_en: '2026-12-10 15:00:00', interesado_id: null });
    expect(JSON.parse(String(contacto?.respuestas))).toEqual([{ pregunta: '¿Cuál es su renta actual?', respuesta: '$1.500.000' }]);

    const anuncio = await env.DB.prepare(`SELECT * FROM meta_anuncios WHERE id = 'a2'`).first<Record<string, unknown>>();
    expect(anuncio).toMatchObject({ llamada_accion: 'CALL_NOW', destino_url: 'https://www.cotaclara.cl/propiedades/depto-quinta-normal', gasto: 20649, clics_enlace: 66, contactos: 0, moneda: 'CLP' });
    expect(await env.DB.prepare(`SELECT formulario_id FROM meta_anuncios WHERE id = 'a1'`).first('formulario_id')).toBe('900');

    const { results: redes } = await env.DB.prepare('SELECT * FROM redes_seguidores ORDER BY red, dia').all();
    expect(redes).toEqual([
      { red: 'facebook', dia: '2026-12-13', seguidores: 22, seguidos: null, nuevos: null },
      { red: 'instagram', dia: '2026-11-25', seguidores: null, seguidos: null, nuevos: 12 },
      { red: 'instagram', dia: '2026-11-26', seguidores: null, seguidos: null, nuevos: 3 },
      { red: 'instagram', dia: '2026-12-13', seguidores: 310, seguidos: 435, nuevos: null },
    ]);

    const estado = await env.DB.prepare('SELECT * FROM marketing_sincronizacion').first<{ ultimo_ok_en: string | null }>();
    expect(estado?.ultimo_ok_en).not.toBeNull();
  });

  it('los formularios y sus contactos se leen con el token de la página', async () => {
    await meta.sincronizarMarketing(env.DB, config);
    const tokens = mundo.tokens.filter(([ruta]) => ruta.endsWith('/leadgen_forms') || ruta.endsWith('/leads')).map(([, t]) => t);
    expect(tokens.length).toBeGreaterThan(0);
    expect(new Set(tokens)).toEqual(new Set(['token-pagina']));
  });

  it('repetir no duplica y solo pide contactos cuando Meta cuenta más', async () => {
    await meta.sincronizarMarketing(env.DB, config);
    mundo.pedidos = [];
    await meta.sincronizarMarketing(env.DB, config);
    expect(mundo.pedidos.some((p) => p.endsWith('/900/leads'))).toBe(false);
    expect(await env.DB.prepare('SELECT count(*) AS n FROM meta_contactos').first('n')).toBe(2);

    mundo.leads.push(lead('L3', 'Carla Soto'));
    const r = await meta.sincronizarMarketing(env.DB, config);
    expect(r?.contactosNuevos).toBe(1);
    expect(await env.DB.prepare('SELECT count(*) AS n FROM meta_contactos').first('n')).toBe(3);
  });

  it('si Meta niega los anuncios, los contactos llegan igual y el paso queda fallido', async () => {
    mundo.fallaAnuncios = true;
    const r = await meta.sincronizarMarketing(env.DB, config);
    expect(r?.contactosNuevos).toBe(2);
    expect(r?.pasos.find((p) => p.paso === 'Anuncios')).toMatchObject({ ok: false, detalle: 'Permisos insuficientes (código 200)' });
    const estado = await env.DB.prepare('SELECT ultimo_ok_en FROM marketing_sincronizacion').first('ultimo_ok_en');
    expect(estado).toBeNull();
  });
});

describe('contactos de Meta al CRM', () => {
  it('entran solo cuando el formulario tiene ficha, una vez y con sus respuestas en una nota', async () => {
    const id = await propiedad('parque-mackenna');
    await meta.sincronizarMarketing(env.DB, config);
    expect(await env.DB.prepare('SELECT count(*) AS n FROM crm_interesados').first('n')).toBe(0);

    await env.DB.prepare(`UPDATE meta_formularios SET propiedad_id = ?`).bind(id).run();
    expect(await meta.pasarContactosAlCrm(env.DB)).toBe(2);
    expect(await meta.pasarContactosAlCrm(env.DB)).toBe(0);

    const { results } = await env.DB.prepare(
      `SELECT i.nombre, i.telefono, i.etapa, i.origen, i.creado_en, a.detalle
       FROM crm_interesados i JOIN crm_actividades a ON a.interesado_id = i.id ORDER BY i.nombre`,
    ).all<Record<string, string>>();
    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ nombre: 'Ana Pérez', telefono: '+56911112222', etapa: 'nuevo', origen: 'formulario', creado_en: '2026-12-10 15:00:00' });
    expect(results[0].detalle).toBe(
      'Llegó por el formulario de Meta «Parque Mackenna · Registrarte» en Instagram. Anuncio: Mackenna v1. Campaña: Proyectos. ¿Cuál es su renta actual?: $1.500.000.',
    );
    expect(await env.DB.prepare('SELECT count(*) AS n FROM meta_contactos WHERE interesado_id IS NULL').first('n')).toBe(0);
  });

  it('no los pasa a una ficha dada de baja', async () => {
    const id = await propiedad('parque-mackenna');
    await env.DB.prepare(`UPDATE propiedades SET baja_en = datetime('now') WHERE id = ?`).bind(id).run();
    await meta.sincronizarMarketing(env.DB, config);
    await env.DB.prepare(`UPDATE meta_formularios SET propiedad_id = ?`).bind(id).run();
    expect(await meta.pasarContactosAlCrm(env.DB)).toBe(0);
  });
});

// ── Diagnóstico ──────────────────────────────────────────────────────────

describe('diagnóstico', () => {
  const base = {
    configurada: true,
    sincronizacion: { ultimaEn: '2026-12-13 12:00:00', pasos: [] },
    anuncios: [],
    formularios: [],
    crmSinContacto: 0,
    solicitudesSinResponder: 0,
  };
  const anuncio = (p: Record<string, unknown>) => ({
    nombre: 'A',
    estado: 'ACTIVE',
    llamadaAccion: 'SIGN_UP',
    texto: '',
    moneda: 'CLP',
    gasto: 0,
    clicsEnlace: 0,
    contactos: 0,
    llamadas: 0,
    conversaciones: 0,
    ficha: null,
    ...p,
  });

  it('sin token pide conectar Meta y no da el visto bueno', () => {
    const h = diagnosticar({ ...base, configurada: false, sincronizacion: null });
    expect(h.map((x) => x.nivel)).toEqual(['pendiente']);
  });

  it('todo en orden da el visto bueno', () => {
    expect(diagnosticar(base).map((x) => x.nivel)).toEqual(['ok']);
  });

  it('marca lo que hoy está mal en las campañas, alertas primero', () => {
    const h = diagnosticar({
      ...base,
      crmSinContacto: 3,
      solicitudesSinResponder: 1,
      formularios: [{ nombre: 'Mackenna', estado: 'ACTIVE', preguntas: [{ clave: 'renta', etiqueta: '¿Cuál es su renta actual?' }], sinCrm: 2, asignado: false }],
      anuncios: [
        anuncio({ nombre: 'Mackenna', gasto: 13000, contactos: 1 }),
        anuncio({ nombre: 'Solier', estado: 'PAUSED', gasto: 12400, contactos: 4 }),
        anuncio({ nombre: 'Quinta Normal', llamadaAccion: 'CALL_NOW', texto: 'Escríbenos por DM', gasto: 20649, clicsEnlace: 66, ficha: { titulo: 'Depto Quinta Normal', estado: 'BORRADOR' } }),
      ],
    });
    const titulos = h.map((x) => `${x.nivel}: ${x.titulo}`);
    expect(titulos).toEqual([
      'alerta: 2 contactos de Meta no están en el CRM',
      'alerta: 3 interesados llevan más de 24 horas sin contacto registrado',
      'alerta: 1 solicitud del sitio lleva más de 24 horas sin responder',
      'alerta: «Quinta Normal» manda a una ficha que no se ve',
      'aviso: «Quinta Normal» pide escribir, pero su botón es «Llamar»',
      'aviso: «Quinta Normal»: 66 clics y ningún contacto medido',
      'aviso: «Mackenna» pregunta «¿Cuál es su renta actual?»',
      'aviso: El anuncio más barato por contacto está apagado',
    ]);
    expect(h.at(-1)?.detalle).toContain('$3.100');
  });

  it('informa los pasos fallidos de la sincronización', () => {
    const h = diagnosticar({ ...base, sincronizacion: { ultimaEn: '2026-12-13 12:00:00', pasos: [{ paso: 'Anuncios', ok: false, detalle: 'sin permiso' }] } });
    expect(h[0]).toMatchObject({ nivel: 'alerta', detalle: 'Anuncios: sin permiso' });
  });
});

// ── El tablero y sus endpoints ───────────────────────────────────────────

describe('tablero', () => {
  it('arma los datos con lo sincronizado y las fichas', async () => {
    process.env.META_TOKEN = 'token-de-prueba';
    await propiedad('parque-mackenna');
    await propiedad('depto-quinta-normal', 'BORRADOR', 'usado');
    await meta.sincronizarMarketing(env.DB, config, new Date('2026-12-13T15:00:00Z'));

    const d = await datosMarketing(new Date('2026-12-13T15:00:00Z'));
    expect(d.configurada).toBe(true);
    expect(d.totales).toMatchObject({ gasto: 46053, contactosAnuncios: 5, contactosMeta30: 2, seguidoresInstagram: 310, seguidoresFacebook: 22, seguidosInstagram: 435 });
    expect(d.anuncios.map((a) => a.nombre)).toEqual(['Quinta Normal', 'Mackenna v1', 'Solier']);
    expect(d.anuncios[0].fichaEnlazada).toMatchObject({ estado: 'BORRADOR' });
    expect(d.formularios[0]).toMatchObject({ guardados: 2, sinCrm: 2, asignado: false });
    expect(d.paginas.map((p) => p.slug)).toEqual(['depto-quinta-normal', 'parque-mackenna']);
    expect(d.hallazgos.some((h) => h.titulo === '«Quinta Normal» manda a una ficha que no se ve')).toBe(true);
  });

  it('sincronizar y asignar son solo del equipo', async () => {
    process.env.META_TOKEN = 'token-de-prueba';
    const broker = await sesionDePrueba({ rol: 'BROKER', codigoBroker: 'ABCD2345' });
    expect((await sincronizar(pedir('/api/panel/marketing/sincronizar', broker.cookie, { method: 'POST' }))).status).toBe(403);
    const r = await asignar(pedir('/api/panel/marketing/formularios/900', broker.cookie, { ...comoJson({ propiedadId: 1 }), method: 'PUT' }), {
      params: Promise.resolve({ id: '900' }),
    });
    expect(r.status).toBe(403);
  });

  it('sin token, sincronizar responde 409; con token sincroniza y frena el segundo seguido', async () => {
    const editor = await sesionDePrueba({ rol: 'EDITOR' });
    expect((await sincronizar(pedir('/api/panel/marketing/sincronizar', editor.cookie, { method: 'POST' }))).status).toBe(409);

    process.env.META_TOKEN = 'token-de-prueba';
    const r = await sincronizar(pedir('/api/panel/marketing/sincronizar', editor.cookie, { method: 'POST' }));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, contactosNuevos: 2 });
    expect((await sincronizar(pedir('/api/panel/marketing/sincronizar', editor.cookie, { method: 'POST' }))).status).toBe(429);
  });

  it('asignar una ficha pasa al CRM los contactos ya guardados', async () => {
    const editor = await sesionDePrueba({ rol: 'EDITOR' });
    const id = await propiedad('parque-mackenna');
    await meta.sincronizarMarketing(env.DB, config);

    const put = (propiedadId: unknown, formulario = '900') =>
      asignar(pedir(`/api/panel/marketing/formularios/${formulario}`, editor.cookie, { ...comoJson({ propiedadId }), method: 'PUT' }), {
        params: Promise.resolve({ id: formulario }),
      });

    expect((await put(99999)).status).toBe(422);
    expect((await put(id, '12345')).status).toBe(404);
    expect((await put(id, 'abc')).status).toBe(400);

    const r = await put(id);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, alCrm: 2 });
    expect(await env.DB.prepare('SELECT count(*) AS n FROM crm_interesados WHERE propiedad_id = ?').bind(id).first('n')).toBe(2);

    expect((await put(null)).status).toBe(200);
    expect(await env.DB.prepare('SELECT propiedad_id FROM meta_formularios').first('propiedad_id')).toBeNull();
  });
});
