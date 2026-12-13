/**
 * El diagnóstico del tablero de marketing: reglas que revisan los datos ya
 * guardados y dicen qué está mal, en orden de gravedad. Puro, sin base ni
 * Next, para probarlo con datos armados a mano.
 *
 * Ninguna regla propone gastar: cuando un anuncio rinde distinto a otro, lo
 * informa y deja la decisión de presupuesto al equipo, en Meta.
 */

export type Nivel = 'alerta' | 'aviso' | 'pendiente' | 'ok';

export type Hallazgo = { nivel: Nivel; titulo: string; detalle: string; enlace?: { href: string; texto: string } };

export type EstadoFicha = 'PUBLICADA' | 'BORRADOR' | 'BAJA' | 'NO_EXISTE';

export type AnuncioDiagnostico = {
  nombre: string;
  estado: string;
  llamadaAccion: string;
  texto: string;
  moneda: string;
  gasto: number;
  clicsEnlace: number;
  contactos: number;
  llamadas: number;
  conversaciones: number;
  /** La ficha a la que manda, si manda a una; null si no manda al sitio. */
  ficha: { titulo: string; estado: EstadoFicha } | null;
};

export type FormularioDiagnostico = {
  nombre: string;
  estado: string;
  preguntas: { clave: string; etiqueta: string }[];
  sinCrm: number;
  asignado: boolean;
};

export type PasoSincronizacion = { paso: string; ok: boolean; detalle: string };

export type EntradaDiagnostico = {
  configurada: boolean;
  sincronizacion: { ultimaEn: string | null; pasos: PasoSincronizacion[] } | null;
  anuncios: AnuncioDiagnostico[];
  formularios: FormularioDiagnostico[];
  /** Interesados del CRM en Nuevo, sin llamada, mensaje ni visita, con más de 24 horas. */
  crmSinContacto: number;
  /** Solicitudes del sitio sin responder, con más de 24 horas. */
  solicitudesSinResponder: number;
};

const ORDEN: Record<Nivel, number> = { alerta: 0, aviso: 1, pendiente: 2, ok: 3 };

export const activo = (estado: string) => estado === 'ACTIVE';

export function formatGasto(valor: number, moneda: string): string {
  const numero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: moneda === 'CLP' || !moneda ? 0 : 2 }).format(valor);
  return moneda === 'CLP' || !moneda ? `$${numero}` : `${moneda} ${numero}`;
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const lista = (nombres: string[]) => nombres.map((n) => `«${n}»`).join(', ');

/** Pide la acción por mensaje y el botón es otra cosa, o al revés. */
const PIDE_MENSAJE = /\bDM\b|escr[ií]be(nos)?|mensaje|whats ?app|inbox/i;
const PIDE_LLAMADA = /\bll[aá]ma(nos)?\b|\bllamada\b/i;
const BOTON_LLAMAR = new Set(['CALL_NOW', 'CALL']);
const BOTON_MENSAJE = new Set(['MESSAGE_PAGE', 'WHATSAPP_MESSAGE', 'SEND_MESSAGE', 'INSTAGRAM_MESSAGE']);

/** Preguntas personales que la gente responde solo si sabe para qué. */
const PREGUNTA_SENSIBLE = /renta|ingreso|sueldo|\brut\b|ahorro|pie disponible/i;

export function diagnosticar(e: EntradaDiagnostico): Hallazgo[] {
  const h: Hallazgo[] = [];

  // Conexión con Meta.
  if (!e.configurada) {
    h.push({
      nivel: 'pendiente',
      titulo: 'Meta no está conectado',
      detalle: 'Sin el token, el tablero muestra solo lo del sitio y el CRM. Más abajo están los pasos para conectarlo sin costo.',
    });
  } else if (!e.sincronizacion?.ultimaEn) {
    h.push({ nivel: 'pendiente', titulo: 'Meta todavía no se sincroniza', detalle: 'Usa «Sincronizar ahora» o espera el próximo cuarto de hora.' });
  } else {
    const fallidos = e.sincronizacion.pasos.filter((p) => !p.ok);
    if (fallidos.length) {
      h.push({
        nivel: 'alerta',
        titulo: `La sincronización con Meta falló en ${fallidos.map((p) => p.paso.toLowerCase()).join(', ')}`,
        detalle: fallidos.map((p) => `${p.paso}: ${p.detalle}`).join(' · '),
      });
    }
  }

  // Contactos que no llegan al CRM.
  const fuera = e.formularios.filter((f) => f.sinCrm > 0);
  if (fuera.length) {
    const total = fuera.reduce((n, f) => n + f.sinCrm, 0);
    h.push({
      nivel: 'alerta',
      titulo: `${plural(total, 'contacto de Meta no está', 'contactos de Meta no están')} en el CRM`,
      detalle: `Asígnale una ficha a ${lista(fuera.map((f) => f.nombre))} en la tabla de formularios y entran solos como tarjeta Nuevo.`,
    });
  }

  if (e.crmSinContacto > 0) {
    h.push({
      nivel: 'alerta',
      titulo: `${plural(e.crmSinContacto, 'interesado lleva', 'interesados llevan')} más de 24 horas sin contacto registrado`,
      detalle: 'En formularios de Meta, el que contesta primero se queda con el cliente. Si ya los llamaron o les escribieron, anótalo en su tarjeta: si no, el tablero no lo sabe.',
      enlace: { href: '/panel/crm', texto: 'Ir al CRM' },
    });
  }

  if (e.solicitudesSinResponder > 0) {
    h.push({
      nivel: 'alerta',
      titulo: `${plural(e.solicitudesSinResponder, 'solicitud del sitio lleva', 'solicitudes del sitio llevan')} más de 24 horas sin responder`,
      detalle: 'La confirmación les promete respuesta dentro del día hábil siguiente.',
      enlace: { href: '/panel/solicitudes', texto: 'Ir a Solicitudes' },
    });
  }

  const activos = e.anuncios.filter((a) => activo(a.estado));

  // Anuncios activos que mandan a una ficha que no se ve.
  for (const a of activos) {
    if (!a.ficha || a.ficha.estado === 'PUBLICADA') continue;
    const por = { BORRADOR: 'está en borrador', BAJA: 'está dada de baja', NO_EXISTE: 'no existe en el sitio' }[a.ficha.estado];
    h.push({
      nivel: 'alerta',
      titulo: `«${a.nombre}» manda a una ficha que no se ve`,
      detalle: `«${a.ficha.titulo}» ${por}: quien toque el anuncio llega a una página vacía (404).`,
    });
  }

  // Botón e instrucción que no calzan.
  for (const a of activos) {
    if (BOTON_LLAMAR.has(a.llamadaAccion) && PIDE_MENSAJE.test(a.texto)) {
      h.push({
        nivel: 'aviso',
        titulo: `«${a.nombre}» pide escribir, pero su botón es «Llamar»`,
        detalle: 'Dos instrucciones distintas restan respuestas. Deja una sola: que el texto diga lo mismo que el botón.',
      });
    } else if (BOTON_MENSAJE.has(a.llamadaAccion) && PIDE_LLAMADA.test(a.texto)) {
      h.push({
        nivel: 'aviso',
        titulo: `«${a.nombre}» pide llamar, pero su botón abre un mensaje`,
        detalle: 'Dos instrucciones distintas restan respuestas. Deja una sola: que el texto diga lo mismo que el botón.',
      });
    }
  }

  // Interés sin contactos medidos.
  for (const a of activos) {
    if (a.gasto > 0 && a.clicsEnlace > 0 && a.contactos + a.llamadas + a.conversaciones === 0) {
      h.push({
        nivel: 'aviso',
        titulo: `«${a.nombre}»: ${plural(a.clicsEnlace, 'clic', 'clics')} y ningún contacto medido`,
        detalle: 'Meta no sabe si alguien llamó o escribió después del clic. Anota en el CRM las llamadas y los mensajes que trajo para saber si sirve.',
      });
    }
  }

  // Preguntas personales en el formulario.
  for (const f of e.formularios) {
    if (f.estado && f.estado !== 'ACTIVE') continue;
    const sensibles = f.preguntas.filter((p) => PREGUNTA_SENSIBLE.test(`${p.etiqueta} ${p.clave}`));
    if (!sensibles.length) continue;
    h.push({
      nivel: 'aviso',
      titulo: `«${f.nombre}» pregunta ${lista(sensibles.map((p) => p.etiqueta || p.clave))}`,
      detalle:
        'La gente entrega su renta cuando sabe qué recibe a cambio («te decimos cuánto puedes comprar»). Si el anuncio promete solo precios, esa pregunta es un peaje: explícala en la introducción o quítala.',
    });
  }

  // El anuncio más barato por contacto, apagado. Solo informa.
  const conCosto = e.anuncios.filter((a) => a.contactos > 0 && a.gasto > 0).map((a) => ({ a, costo: a.gasto / a.contactos }));
  if (conCosto.length >= 2) {
    const mejor = conCosto.reduce((m, x) => (x.costo < m.costo ? x : m));
    const peorActivo = conCosto.filter((x) => activo(x.a.estado)).reduce<(typeof conCosto)[number] | null>((m, x) => (!m || x.costo > m.costo ? x : m), null);
    if (!activo(mejor.a.estado) && peorActivo && peorActivo.costo >= 2 * mejor.costo) {
      h.push({
        nivel: 'aviso',
        titulo: 'El anuncio más barato por contacto está apagado',
        detalle: `«${mejor.a.nombre}» consiguió contactos a ${formatGasto(mejor.costo, mejor.a.moneda)} cada uno; «${peorActivo.a.nombre}», que sigue activo, a ${formatGasto(peorActivo.costo, peorActivo.a.moneda)}. Es solo información: mover presupuesto se decide en Meta.`,
      });
    }
  }

  if (!h.some((x) => x.nivel === 'alerta' || x.nivel === 'aviso') && e.configurada && e.sincronizacion?.ultimaEn) {
    h.push({ nivel: 'ok', titulo: 'Sin problemas detectados', detalle: 'Los contactos están en el CRM, con respuesta, y los anuncios activos mandan a fichas publicadas.' });
  }

  return h.sort((a, b) => ORDEN[a.nivel] - ORDEN[b.nivel]);
}
