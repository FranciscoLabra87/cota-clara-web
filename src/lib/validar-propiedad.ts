import type { DatosPropiedad, Estado } from './propiedades';
import { slugificar } from './propiedades';
import { fechaCalendario, hoyEnChile } from './fecha';
import { parrafos } from './texto';

const MAX_PARRAFOS = 40;
const MAX_LARGO_PARRAFO = 2000;

// Validación de lo que manda el formulario del panel. Vive aparte de las
// rutas porque la usan tanto crear como actualizar, y así las dos aplican
// exactamente los mismos límites.

const TIPOS = ['departamento', 'casa', 'oficina'] as const;
const OPERACIONES = ['venta', 'arriendo'] as const;
const CONDICIONES = ['nuevo', 'usado'] as const;
const MONEDAS = ['UF', 'CLP'] as const;
const ESTADOS = ['BORRADOR', 'PUBLICADA'] as const;
const TONOS = ['dia', 'atardecer'] as const;

export type Resultado = { ok: true; datos: DatosPropiedad } | { ok: false; error: string };

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Entero no negativo; devuelve NaN si lo que llega no sirve. */
function entero(v: unknown, max: number): number {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').trim());
  if (!Number.isFinite(n) || n < 0 || n > max) return Number.NaN;
  return Math.trunc(n);
}

/** Precio positivo: UF admite centésimas; los pesos siguen siendo enteros. */
function precio(v: unknown, moneda: 'UF' | 'CLP', max: number): number {
  if (typeof v !== 'string' && typeof v !== 'number') return Number.NaN;
  const crudo = typeof v === 'string' ? v.trim().replace(',', '.') : v;
  if (crudo === '') return Number.NaN;

  const n = Number(crudo);
  const decimales = moneda === 'UF' ? 2 : 0;
  if (!Number.isFinite(n) || n < 1 || n > max || Number(n.toFixed(decimales)) !== n) {
    return Number.NaN;
  }
  return n;
}

/** Igual que entero, pero vacío significa "sin dato" en vez de error. */
function opcional(v: unknown, max: number): number | null | undefined {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = entero(v, max);
  return Number.isNaN(n) ? undefined : n;
}

/** Coordenada decimal opcional; no redondeamos la precisión del mapa. */
function coordenada(v: unknown, minimo: number, maximo: number): number | null | undefined {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'string' && typeof v !== 'number') return undefined;
  if (typeof v === 'string' && !v.trim()) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= minimo && n <= maximo ? n : undefined;
}

/**
 * Medida en metros, opcional y con decimales. Acepta la coma decimal, que es
 * como se escribe acá, y guarda dos decimales: el centímetro.
 */
function medida(v: unknown, max: number): number | null | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string' && typeof v !== 'number') return undefined;
  const crudo = typeof v === 'string' ? v.trim().replace(',', '.') : v;
  if (crudo === '') return null;
  const n = Number(crudo);
  if (!Number.isFinite(n) || n <= 0 || n > max) return undefined;
  return Math.round(n * 100) / 100;
}

function listaTexto(v: unknown, maxItems: number, maxLargo: number): string[] {
  const bruto = Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : [];
  return bruto
    .map((x) => texto(x, maxLargo))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function validarPropiedad(body: Record<string, unknown>): Resultado {
  const tipo = texto(body.tipo, 20);
  if (!TIPOS.includes(tipo as (typeof TIPOS)[number])) return { ok: false, error: 'Elige el tipo de propiedad' };

  const operacion = texto(body.operacion, 20);
  if (!OPERACIONES.includes(operacion as (typeof OPERACIONES)[number])) return { ok: false, error: 'Elige si es venta o arriendo' };

  const condicion = texto(body.condicion, 10) || 'usado';
  if (!CONDICIONES.includes(condicion as (typeof CONDICIONES)[number])) {
    return { ok: false, error: 'Elige si es un proyecto de inversión (nuevo) o retail (usado)' };
  }

  const comuna = texto(body.comuna, 60);
  if (!comuna) return { ok: false, error: 'Escribe la comuna' };

  const precioMoneda = texto(body.precioMoneda, 5);
  if (!MONEDAS.includes(precioMoneda as (typeof MONEDAS)[number])) return { ok: false, error: 'Elige la moneda del precio' };

  const precioValor = precio(body.precioValor, precioMoneda as 'UF' | 'CLP', 1_000_000_000);
  if (Number.isNaN(precioValor) || precioValor < 1) return { ok: false, error: 'Escribe un precio válido' };

  const estado = texto(body.estado, 20) || 'BORRADOR';
  if (!ESTADOS.includes(estado as (typeof ESTADOS)[number])) return { ok: false, error: 'El estado no es válido' };

  const latitud = coordenada(body.latitud, -90, 90);
  const longitud = coordenada(body.longitud, -180, 180);
  if (latitud === undefined || longitud === undefined || (latitud === null) !== (longitud === null)) {
    return { ok: false, error: 'Escribe una latitud y longitud válidas, o deja ambas vacías' };
  }
  if (estado === 'PUBLICADA' && latitud === null) {
    return { ok: false, error: 'Indica latitud y longitud antes de publicar la propiedad' };
  }

  const ilustracionTono = texto(body.ilustracionTono, 20) || 'dia';
  if (!TONOS.includes(ilustracionTono as (typeof TONOS)[number])) return { ok: false, error: 'El tono de la ilustración no es válido' };

  const publicada = texto(body.publicada, 10);
  if (!fechaCalendario(publicada)) return { ok: false, error: 'Escribe la fecha de publicación como AAAA-MM-DD' };

  const disponibilidadConfirmadaEn = body.disponibilidadConfirmadaEn;
  if (disponibilidadConfirmadaEn != null && disponibilidadConfirmadaEn !== '' && (
    typeof disponibilidadConfirmadaEn !== 'string' || !fechaCalendario(disponibilidadConfirmadaEn) || disponibilidadConfirmadaEn > hoyEnChile()
  )) {
    return { ok: false, error: 'La fecha de revisión de disponibilidad debe ser válida y no puede ser futura' };
  }

  // El slug es la URL pública: si no viene, se arma del tipo, la comuna y el sector.
  const slug = slugificar(texto(body.slug, 120) || `${tipo}-${comuna}-${texto(body.sector, 60)}`);
  if (slug.length < 3) return { ok: false, error: 'El enlace de la propiedad quedó vacío' };

  const numeros = {
    dormitorios: entero(body.dormitorios, 50),
    banos: entero(body.banos, 50),
    estacionamientos: entero(body.estacionamientos, 50),
    bodegas: entero(body.bodegas, 50),
    superficieUtil: entero(body.superficieUtil, 100_000),
    superficieTotal: entero(body.superficieTotal, 100_000),
    anio: entero(body.anio, 2200),
  };
  for (const [campo, valor] of Object.entries(numeros)) {
    if (Number.isNaN(valor)) return { ok: false, error: `Revisa el campo ${campo}: tiene que ser un número` };
  }

  const terreno = opcional(body.terreno, 1_000_000);
  const piso = opcional(body.piso, 300);
  const gastosComunes = opcional(body.gastosComunes, 100_000_000);
  if (terreno === undefined || piso === undefined || gastosComunes === undefined) {
    return { ok: false, error: 'Revisa terreno, piso o gastos comunes: tienen que ser números o quedar vacíos' };
  }

  const frente = medida(body.frente, 10_000);
  const fondo = medida(body.fondo, 10_000);
  if (frente === undefined || fondo === undefined) {
    return { ok: false, error: 'Revisa el frente y el fondo del terreno: van en metros, mayores que cero, o vacíos' };
  }

  const resumen = texto(body.resumen, 300);
  if (!resumen) return { ok: false, error: 'Escribe el resumen que se ve en la tarjeta' };

  // La descripción se rechaza en vez de cortarse: es el texto largo y libre de
  // la ficha, y recortarlo en silencio haría perder lo que se escribió. Las
  // listas cortas (etiquetas, características) sí se recortan a su máximo.
  const brutos = Array.isArray(body.descripcion) ? body.descripcion : typeof body.descripcion === 'string' ? parrafos(body.descripcion) : [];
  const descripcion = brutos.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean);
  if (descripcion.length > MAX_PARRAFOS) {
    return { ok: false, error: `La descripción tiene más de ${MAX_PARRAFOS} párrafos. Junta algunos.` };
  }
  if (descripcion.some((p) => p.length > MAX_LARGO_PARRAFO)) {
    return { ok: false, error: 'Un párrafo de la descripción pasa de 2.000 caracteres. Pártelo con una línea en blanco.' };
  }

  return {
    ok: true,
    datos: {
      slug,
      titulo: texto(body.titulo, 160),
      tipo: tipo as DatosPropiedad['tipo'],
      operacion: operacion as DatosPropiedad['operacion'],
      condicion: condicion as (typeof CONDICIONES)[number],
      comuna,
      sector: texto(body.sector, 80),
      latitud,
      longitud,
      precioValor,
      precioMoneda: precioMoneda as 'UF' | 'CLP',
      ...numeros,
      terreno,
      frente,
      fondo,
      piso,
      gastosComunes,
      orientacion: texto(body.orientacion, 40),
      etiquetas: listaTexto(body.etiquetas, 8, 60),
      resumen,
      descripcion,
      caracteristicas: listaTexto(body.caracteristicas, 40, 120),
      destacada: body.destacada === true || body.destacada === 'true' || body.destacada === 'on',
      publicada,
      ...(disponibilidadConfirmadaEn !== undefined && { disponibilidadConfirmadaEn: disponibilidadConfirmadaEn || null }),
      ...(body.entregaEstimada !== undefined && { entregaEstimada: texto(body.entregaEstimada, 100) || null }),
      estado: estado as Estado,
      ilustracionSeed: Number.isNaN(entero(body.ilustracionSeed, 999)) ? 1 : entero(body.ilustracionSeed, 999),
      ilustracionTono: ilustracionTono as 'dia' | 'atardecer',
    },
  };
}
