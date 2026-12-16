import { site } from '@/data/site';
import { formatearRut, validarRut } from './crypto';

/**
 * El formulario de requisitos para visitar una propiedad (`/requisitos`).
 * Son las seis preguntas del formulario base que se manda a los interesados
 * antes de coordinar una visita, más una séptima que aparece solo si la
 * persona complementa renta.
 *
 * Puro, sin Next ni base: el formulario valida en el navegador con las mismas
 * reglas que el servidor, así nunca se separan.
 *
 * Entra por `/api/contacto` como una solicitud más (variante `visita`, con
 * este motivo), así que se guarda, avisa al equipo, confirma a la persona y
 * pasa al CRM igual que el resto.
 */
export const MOTIVO_REQUISITOS = 'Requisitos para visita';

/**
 * Qué propiedades llaman a este formulario: los arriendos de vivienda. Una
 * venta no, porque pregunta por el arriendo; una oficina, un local o un kiosko
 * tampoco, porque pregunta por la renta de una persona y no de una empresa.
 */
export const llevaRequisitos = (p: { operacion: string; tipo: string }) =>
  p.operacion === 'arriendo' && (p.tipo === 'departamento' || p.tipo === 'casa');

/**
 * Toda ficha lleva su botón para visitar, y todas usan este mismo formulario:
 * lo que cambia según el aviso son las preguntas del medio.
 *
 * - `arriendo`: los arriendos de vivienda, con los requisitos de siempre
 *   (RUT y renta).
 * - `venta`: las ventas de vivienda, proyectos incluidos: para qué la quiere,
 *   cómo la financia y cuándo puede visitarla.
 * - `comercial`: oficinas, locales, kioscos y lo demás que no es vivienda,
 *   en venta o en arriendo: para qué la usaría y cuándo puede visitarla.
 */
export type Perfil = 'arriendo' | 'venta' | 'comercial';

const VIVIENDA = ['departamento', 'casa', 'terreno'];

export function perfilVisita(p: { operacion: string; tipo: string }): Perfil {
  if (llevaRequisitos(p)) return 'arriendo';
  return p.operacion === 'venta' && VIVIENDA.includes(p.tipo) ? 'venta' : 'comercial';
}

/** El motivo de las visitas que no son arriendos de vivienda. */
export const MOTIVO_VISITA = 'Solicitud de visita';

export type OrigenEnlace = { fuente: string; medio: string; campana: string };

/** Dónde se publica el enlace, con los `utm_*` que el tablero de marketing reconoce. */
export const CANALES = [
  { value: 'marketplace', label: 'Marketplace', fuente: 'marketplace', medio: 'organic' },
  { value: 'facebook', label: 'Facebook (publicación)', fuente: 'facebook', medio: 'organic' },
  { value: 'instagram', label: 'Instagram', fuente: 'instagram', medio: 'organic' },
  { value: 'whatsapp', label: 'WhatsApp', fuente: 'whatsapp', medio: 'organic' },
  { value: 'meta', label: 'Anuncio de Meta', fuente: 'meta', medio: 'paid' },
] as const;

export type Canal = (typeof CANALES)[number]['value'];

/** La campaña como palabra de enlace: minúsculas, sin tildes ni espacios. */
export function campanaLimpia(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/** El enlace de una propiedad para un canal y una campaña, tal como se pega. */
export function enlaceParaCanal(slug: string, canal: Canal, campana: string): string {
  const c = CANALES.find((x) => x.value === canal) ?? CANALES[0];
  return enlaceRequisitos(slug, { fuente: c.fuente, medio: c.medio, campana: campanaLimpia(campana) });
}

/**
 * El enlace al formulario de una propiedad. Toda publicación de un arriendo
 * cierra con él: la propiedad va en la dirección (el formulario la muestra y
 * la respuesta cae en el CRM de esa ficha), y los `utm_*` le dicen al tablero
 * de marketing de dónde vino.
 */
export function enlaceRequisitos(slug: string, origen?: OrigenEnlace): string {
  const query = new URLSearchParams();
  if (origen?.fuente) query.set('utm_source', origen.fuente);
  if (origen?.medio) query.set('utm_medium', origen.medio);
  if (origen?.campana) query.set('utm_campaign', origen.campana);
  const resto = query.toString();
  return `${site.url}/requisitos/${slug}${resto ? `?${resto}` : ''}`;
}

export const MODALIDADES = {
  solo: 'Arrendaría solo/a',
  complementa: 'Complementaría renta con otra persona',
} as const;

export type Modalidad = keyof typeof MODALIDADES;

export const PROPOSITOS = {
  vivir: 'Para vivir',
  invertir: 'Para invertir',
} as const;

export const FINANCIAMIENTOS = {
  credito: 'Con crédito hipotecario',
  contado: 'Al contado o con recursos propios',
  'por-ver': 'Aún no lo sé',
} as const;

export const HORARIOS = {
  manana: 'Días hábiles, en la mañana',
  tarde: 'Días hábiles, en la tarde',
  sabado: 'Sábado',
} as const;

export type Paso = {
  campo: 'nombre' | 'email' | 'rut' | 'telefono' | 'renta' | 'modalidad' | 'renta2' | 'proposito' | 'financiamiento' | 'uso' | 'horario';
  pregunta: string;
  /** Si viene, la pregunta se contesta eligiendo una de estas opciones. */
  opciones?: Readonly<Record<string, string>>;
  ayuda?: string;
  placeholder?: string;
  tipo?: 'text' | 'email' | 'tel';
  inputMode?: 'text' | 'email' | 'tel' | 'numeric';
  autoComplete?: string;
  max?: number;
};

export const PASOS: readonly Paso[] = [
  { campo: 'nombre', pregunta: '¿Cuál es tu nombre completo?', placeholder: 'Escribe tu nombre y apellidos', autoComplete: 'name', max: 120 },
  { campo: 'email', pregunta: '¿Cuál es tu email?', placeholder: 'Ej: nombre@correo.cl', tipo: 'email', inputMode: 'email', autoComplete: 'email', max: 160 },
  { campo: 'rut', pregunta: '¿Cuál es tu RUT?', placeholder: 'Ej: 12.345.678-9', autoComplete: 'off', max: 14 },
  { campo: 'telefono', pregunta: '¿Cuál es tu WhatsApp?', placeholder: '+56 9 1234 5678', tipo: 'tel', inputMode: 'tel', autoComplete: 'tel', max: 20 },
  { campo: 'renta', pregunta: '¿Cuál es tu renta mensual líquida?', ayuda: 'Lo que recibes al mes, después de descuentos.', placeholder: 'Ej: $1.500.000', inputMode: 'numeric', autoComplete: 'off', max: 16 },
  { campo: 'modalidad', pregunta: '¿Arrendarías solo/a o complementando renta con otra persona?', opciones: MODALIDADES },
  { campo: 'renta2', pregunta: '¿Cuál es la renta mensual líquida de quien complementa?', ayuda: 'Solo porque elegiste complementar renta.', placeholder: 'Ej: $1.200.000', inputMode: 'numeric', autoComplete: 'off', max: 16 },
];

const paso = (campo: Paso['campo']) => PASOS.find((p) => p.campo === campo)!;

const HORARIO: Paso = { campo: 'horario', pregunta: '¿Cuándo te acomoda visitarla?', ayuda: 'Te confirmamos el día y la hora por WhatsApp.', opciones: HORARIOS };

/** Las preguntas de una visita que no es un arriendo de vivienda. */
export const PASOS_VISITA: Record<Exclude<Perfil, 'arriendo'>, readonly Paso[]> = {
  venta: [
    paso('nombre'),
    paso('email'),
    paso('telefono'),
    { campo: 'proposito', pregunta: '¿La buscas para vivir o para invertir?', opciones: PROPOSITOS },
    { campo: 'financiamiento', pregunta: '¿Cómo piensas financiarla?', opciones: FINANCIAMIENTOS },
    HORARIO,
  ],
  comercial: [
    paso('nombre'),
    paso('email'),
    paso('telefono'),
    {
      campo: 'uso',
      pregunta: '¿Para qué la usarías?',
      ayuda: 'Tu rubro o el tipo de negocio, por ejemplo consulta médica, oficina contable o cafetería.',
      placeholder: 'Ej: oficina contable',
      max: 120,
    },
    HORARIO,
  ],
};

/**
 * Los pasos que le tocan a esta persona. En un arriendo de vivienda, el último
 * solo si complementa renta.
 */
export function pasosPara(modalidad: Modalidad, perfil: Perfil = 'arriendo'): readonly Paso[] {
  if (perfil !== 'arriendo') return PASOS_VISITA[perfil];
  return modalidad === 'complementa' ? PASOS : PASOS.slice(0, -1);
}

export type Respuestas = Record<Paso['campo'], string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const digitos = (v: string) => v.replace(/\D/g, '');

/** Un monto en pesos escrito como venga («$1.500.000», «1500000»), o null si no sirve. */
export function leerMonto(valor: string): number | null {
  const d = digitos(valor);
  if (d.length < 5 || d.length > 9) return null;
  return Number(d);
}

export const formatearMonto = (monto: number) => `$${new Intl.NumberFormat('es-CL').format(monto)}`;

/** El error de una respuesta, o '' si está bien. El mismo texto en el navegador y en el servidor. */
export function errorDe(campo: Paso['campo'], valor: string, modalidad: Modalidad = 'solo'): string {
  const v = valor.trim();
  switch (campo) {
    case 'nombre':
      return v.length < 2 ? 'Escribe tu nombre.' : '';
    case 'email':
      return EMAIL.test(v) ? '' : 'Escribe un email válido, por ejemplo nombre@correo.cl.';
    case 'rut':
      return validarRut(v) ? '' : 'Revisa el RUT: el dígito verificador no calza.';
    case 'telefono': {
      const n = digitos(v).length;
      return n >= 8 && n <= 15 ? '' : 'Escribe un WhatsApp válido, por ejemplo +56 9 1234 5678.';
    }
    case 'renta':
      return leerMonto(v) === null ? 'Escribe el monto en pesos, por ejemplo 1.500.000.' : '';
    case 'modalidad':
      return v in MODALIDADES ? '' : 'Elige una opción.';
    case 'renta2':
      if (modalidad !== 'complementa') return '';
      return leerMonto(v) === null ? 'Escribe el monto en pesos, por ejemplo 1.200.000.' : '';
    case 'proposito':
      return v in PROPOSITOS ? '' : 'Elige una opción.';
    case 'financiamiento':
      return v in FINANCIAMIENTOS ? '' : 'Elige una opción.';
    case 'horario':
      return v in HORARIOS ? '' : 'Elige una opción.';
    case 'uso':
      return v.length < 3 ? 'Cuéntanos en pocas palabras para qué la usarías.' : '';
  }
}

export type DatosRequisitos = {
  rut: string;
  renta: number;
  modalidad: Modalidad;
  renta2: number | null;
};

/**
 * Lo que el servidor acepta de `requisitos` en el cuerpo de `/api/contacto`.
 * Nombre, email y WhatsApp viajan en los campos de siempre y se validan allá.
 */
export function validarRequisitos(entrada: unknown, telefono: string): { ok: true; datos: DatosRequisitos } | { ok: false; error: string } {
  const r = (entrada && typeof entrada === 'object' ? entrada : {}) as Record<string, unknown>;
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 40) : '');
  const modalidad = texto(r.modalidad) as Modalidad;
  const valores = { rut: texto(r.rut), telefono: texto(telefono), renta: texto(r.renta), modalidad, renta2: texto(r.renta2) };
  for (const campo of ['rut', 'telefono', 'renta', 'modalidad', 'renta2'] as const) {
    const error = errorDe(campo, valores[campo], modalidad);
    if (error) return { ok: false, error };
  }
  return {
    ok: true,
    datos: {
      rut: formatearRut(valores.rut),
      renta: leerMonto(valores.renta)!,
      modalidad,
      renta2: modalidad === 'complementa' ? leerMonto(valores.renta2) : null,
    },
  };
}

/**
 * Las respuestas como quedan en la solicitud, en el aviso al equipo y en la
 * nota del CRM. Suma la renta y deja calculado el arriendo que alcanza, con la
 * regla de que la renta sea al menos tres veces el arriendo.
 */
export function mensajeRequisitos(d: DatosRequisitos): string {
  const total = d.renta + (d.renta2 ?? 0);
  const lineas = [`RUT: ${d.rut}`, `Renta líquida: ${formatearMonto(d.renta)}`, `Modalidad: ${MODALIDADES[d.modalidad]}`];
  if (d.renta2 !== null) {
    lineas.push(`Renta de quien complementa: ${formatearMonto(d.renta2)}`, `Renta total: ${formatearMonto(total)}`);
  }
  lineas.push(`Arriendo que alcanza (renta ÷ 3): hasta ${formatearMonto(Math.floor(total / 3))}`);
  return lineas.join('\n');
}

/**
 * Lo que el servidor acepta de `visita` en el cuerpo de `/api/contacto`, y el
 * mensaje que arma con eso. Como en los requisitos, el mensaje lo escribe el
 * servidor con las opciones de las listas cerradas, nunca como vino.
 */
export function validarVisita(entrada: unknown, telefono: string): { ok: true; mensaje: string } | { ok: false; error: string } {
  const r = (entrada && typeof entrada === 'object' ? entrada : {}) as Record<string, unknown>;
  const texto = (v: unknown, max = 40) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const perfil = texto(r.perfil);
  if (perfil !== 'venta' && perfil !== 'comercial') return { ok: false, error: 'Faltan datos obligatorios' };

  const valores: Partial<Record<Paso['campo'], string>> = {
    telefono: texto(telefono),
    proposito: texto(r.proposito),
    financiamiento: texto(r.financiamiento),
    uso: texto(r.uso, 120).replace(/\s+/g, ' '),
    horario: texto(r.horario),
  };
  const campos = PASOS_VISITA[perfil].map((p) => p.campo).filter((c) => c in valores);
  for (const campo of campos) {
    const error = errorDe(campo, valores[campo] ?? '');
    if (error) return { ok: false, error };
  }

  const lineas =
    perfil === 'venta'
      ? [
          `Para qué: ${PROPOSITOS[valores.proposito as keyof typeof PROPOSITOS]}`,
          `Financiamiento: ${FINANCIAMIENTOS[valores.financiamiento as keyof typeof FINANCIAMIENTOS]}`,
        ]
      : [`Uso: ${valores.uso}`];
  lineas.push(`Horario para visitar: ${HORARIOS[valores.horario as keyof typeof HORARIOS]}`);
  return { ok: true, mensaje: lineas.join('\n') };
}
