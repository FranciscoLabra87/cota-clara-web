import { nombreTipo, tituloPropiedad, type Precio, type Operacion, type TipoPropiedad } from '@/data/properties';
import { claveValida } from '@/lib/imagenes';
import { validarFichaPublicaPropiedades } from './publica-propiedades';

export const canalesSimulados = [
  { id: 'publica-propiedades', nombre: 'Publica Propiedades', modalidad: 'API', requisito: 'Faltan credenciales de prueba y homologación de la corredora.' },
  { id: 'chilepropiedades', nombre: 'ChilePropiedades', modalidad: 'Feed', requisito: 'Falta autorizar el feed y su consulta de estado.' },
  { id: 'mercado-libre', nombre: 'Mercado Libre / Portal Inmobiliario', modalidad: 'API', requisito: 'Faltan autorización de cuenta, categorías vigentes y verificación de cupos.' },
] as const;

export const canalManual = 'facebook-marketplace';
export const nombreCanal = (canal: CanalDifusion) => canalesSimulados.find(({ id }) => id === canal)?.nombre ?? 'Facebook Marketplace';

export type CanalSimulado = (typeof canalesSimulados)[number]['id'];
export type CanalDifusion = CanalSimulado | typeof canalManual;

export const accionesSimuladas = {
  publicar: 'Publicar',
  actualizar: 'Actualizar',
  pausar: 'Pausar',
  reactivar: 'Reactivar',
  retirar: 'Retirar',
} as const;
export type AccionSimulada = keyof typeof accionesSimuladas;

export const estadosDifusion = {
  ACTIVO: 'Activo',
  PAUSADO: 'Pausado',
  RETIRADO: 'Retirado',
} as const;
export type EstadoDifusion = keyof typeof estadosDifusion;

export const transiciones: Record<AccionSimulada, { desde: (EstadoDifusion | null)[]; hasta: EstadoDifusion }> = {
  publicar: { desde: [null, 'RETIRADO'], hasta: 'ACTIVO' },
  actualizar: { desde: ['ACTIVO'], hasta: 'ACTIVO' },
  pausar: { desde: ['ACTIVO'], hasta: 'PAUSADO' },
  reactivar: { desde: ['PAUSADO'], hasta: 'ACTIVO' },
  retirar: { desde: ['ACTIVO', 'PAUSADO'], hasta: 'RETIRADO' },
};

export type FotoDifusion = { clave: string; alt: string };
export type FichaDifusion = {
  id: number;
  slug: string;
  titulo: string;
  tipo: TipoPropiedad;
  operacion: Operacion;
  comuna: string;
  precio: Precio;
  gastosComunes: number | null;
  estado: 'PUBLICADA' | 'BORRADOR';
  resumen: string;
  descripcion: string;
  superficieUtil: number;
  superficieTotal: number;
  dormitorios: number;
  banos: number;
  fotos: FotoDifusion[];
};

export type VistaDifusion = Omit<FichaDifusion, 'descripcion' | 'resumen'> & {
  descripcion: string;
  huella: string;
  revision: number | null;
};
export type EventoDifusion = {
  id: number;
  canal: CanalDifusion;
  accion: AccionSimulada | 'registrar';
  modo: 'SIMULADO' | 'MANUAL';
  estado: EstadoDifusion;
  revision: number;
  url: string | null;
  creadoEn: string;
};

export type CambioDifusion = (
  | { modo: 'SIMULADO'; accion: AccionSimulada; canales: CanalSimulado[] }
  | { modo: 'MANUAL'; estado: EstadoDifusion; url: string | null }
) & { solicitud: string; huella: string; previos: Partial<Record<CanalDifusion, number | null>> };

type ValidacionDifusion = { errores: string[]; recomendaciones: string[] };

export function datosParaVista(ficha: FichaDifusion) {
  const { resumen, descripcion, precio, ...datos } = ficha;
  let parrafos: unknown = [];
  try {
    parrafos = JSON.parse(descripcion);
  } catch {
    // Algunas fichas históricas solo tienen resumen.
  }
  const detalle = Array.isArray(parrafos)
    ? parrafos.filter((p): p is string => typeof p === 'string').map((p) => p.trim()).filter(Boolean).join('\n\n')
    : '';
  return {
    ...datos,
    fotos: datos.fotos.filter(({ clave }) => claveValida(clave)),
    precio: {
      valor: precio.valor,
      moneda: precio.moneda,
      ...(precio.periodo === 'mes' ? { periodo: 'mes' as const } : {}),
    },
    titulo: tituloPropiedad(ficha),
    descripcion: detalle || resumen.trim(),
  };
}

export function validarCanal(ficha: VistaDifusion, canal: CanalDifusion): ValidacionDifusion {
  if (canal === 'publica-propiedades') return validarFichaPublicaPropiedades(ficha);
  const errores: string[] = [];
  const recomendaciones: string[] = [];
  if (!ficha.comuna.trim()) errores.push('Completa la comuna.');
  if (!Number.isFinite(ficha.precio.valor) || ficha.precio.valor <= 0) errores.push('Indica un precio mayor que cero.');
  if (canal === 'chilepropiedades') {
    if (Array.from(ficha.titulo).length > 65) recomendaciones.push('El portal recorta el título a partir de 65 caracteres.');
    if (!ficha.fotos.length) recomendaciones.push('Incluye fotos para completar el aviso.');
  }
  if (canal === 'mercado-libre') {
    if (!ficha.fotos.length) errores.push('Agrega al menos una foto para el flujo de publicación de referencia.');
    recomendaciones.push('La cuenta y la categoría determinan los requisitos definitivos.');
  }
  if (canal === canalManual) {
    if (!ficha.descripcion) errores.push('Completa la descripción del aviso.');
    if (!ficha.fotos.length) errores.push('Agrega al menos una foto para preparar el aviso.');
  }
  return { errores, recomendaciones };
}

export function tituloParaCanal(titulo: string, canal: CanalDifusion) {
  const caracteres = Array.from(titulo);
  return canal === 'chilepropiedades' && caracteres.length > 65 ? caracteres.slice(0, 65).join('') + '...' : titulo;
}

export function textoParaCopiar(ficha: VistaDifusion) {
  return [ficha.titulo, `${nombreTipo(ficha.tipo)} · ${ficha.comuna}`, ficha.descripcion].filter(Boolean).join('\n\n');
}

export function urlMarketplace(valor: unknown): string | null {
  if (typeof valor !== 'string' || valor.length > 400) return null;
  try {
    const url = new URL(valor.trim());
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
    if (!['facebook.com', 'www.facebook.com', 'm.facebook.com'].includes(url.hostname)) return null;
    const anuncio = /^\/marketplace\/item\/(\d{1,30})\/?$/.exec(url.pathname);
    return anuncio ? `https://www.facebook.com/marketplace/item/${anuncio[1]}/` : null;
  } catch {
    return null;
  }
}
