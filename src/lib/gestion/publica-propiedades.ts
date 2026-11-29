import type { Operacion, Precio, TipoPropiedad } from '@/data/properties';

// https://publicapropiedades.cl/software-de-corretaje/api
export const versionContratoPublicaPropiedades = '2026-09-17';

const tipos = { casa: 'house', departamento: 'apartment', oficina: 'office' } as const;
const operaciones = { venta: 'sale', arriendo: 'rent' } as const;
const correo = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/u;
const telefono = /(?:^|[^\d])(?:\+56[\s.-]*)?\(?[2-9]\)?[\s.-]*\d{4}[\s.-]*\d{4}(?!\d)/u;

type FichaPublica = {
  titulo: string;
  descripcion: string;
  comuna: string;
  operacion: Operacion;
  tipo: TipoPropiedad;
  precio: Precio;
  gastosComunes: number | null;
  dormitorios?: number;
  banos?: number;
  fotos: readonly unknown[];
};

export function validarFichaPublicaPropiedades(ficha: FichaPublica) {
  const errores: string[] = [];
  const recomendaciones: string[] = [];
  const largoTitulo = Array.from(ficha.titulo.trim()).length;
  const largoDescripcion = Array.from(ficha.descripcion.trim()).length;

  if (!ficha.comuna.trim()) errores.push('Completa la comuna.');
  if (!Number.isFinite(ficha.precio.valor) || ficha.precio.valor <= 0) errores.push('Indica un precio mayor que cero.');
  if (largoTitulo < 10 || largoTitulo > 120) errores.push('El título debe tener entre 10 y 120 caracteres.');
  if (largoDescripcion < 30 || largoDescripcion > 8000) errores.push('La descripción debe tener entre 30 y 8.000 caracteres.');
  else if (largoDescripcion < 200) recomendaciones.push('El portal recomienda una descripción de al menos 200 caracteres.');
  if (ficha.fotos.length < 1 || ficha.fotos.length > 25) errores.push('Agrega entre 1 y 25 fotos.');
  else if (ficha.fotos.length < 12) recomendaciones.push('El portal recomienda al menos 12 fotos.');
  if (ficha.operacion === 'arriendo' && (ficha.tipo === 'departamento' || ficha.tipo === 'oficina') && ficha.gastosComunes === null) {
    errores.push('Informa los gastos comunes mensuales. Si no existen, ingresa $0.');
  }
  if (ficha.gastosComunes !== null && (!Number.isFinite(ficha.gastosComunes) || ficha.gastosComunes < 0)) {
    errores.push('Indica gastos comunes en CLP mayores o iguales a cero.');
  }
  if ([ficha.dormitorios, ficha.banos].some((cantidad) => cantidad !== undefined && (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > 50))) {
    errores.push('Indica entre 0 y 50 dormitorios y baños, o deja el dato sin informar.');
  }
  if (correo.test(ficha.descripcion) || telefono.test(ficha.descripcion)) {
    recomendaciones.push('Revisa y retira teléfonos o correos de la descripción.');
  }
  return { errores, recomendaciones };
}

type FichaSintetica = Omit<FichaPublica, 'fotos'> & {
  id: number;
  codigo: string;
  fotos: readonly string[];
  superficieConstruida?: number;
};

type ConfiguracionSintetica = {
  corredora: string;
  agente: string;
  region: string;
};

function esFotoSintetica(valor: string) {
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' && url.hostname.endsWith('.example')
      && !url.username && !url.password && !url.port && !url.search && !url.hash
      && /\.(?:jpe?g|png|webp)$/i.test(url.pathname);
  } catch {
    return false;
  }
}

/** Prepara una muestra de contrato con datos sintéticos para pruebas sin red. */
export function prepararMuestraPublicaPropiedades(ficha: FichaSintetica, config: ConfiguracionSintetica) {
  const { errores, recomendaciones } = validarFichaPublicaPropiedades(ficha);
  if (!Number.isSafeInteger(ficha.id) || ficha.id <= 0 || !ficha.codigo.trim()) {
    errores.push('Completa el identificador y el código comercial de la ficha de prueba.');
  }
  if (!config.corredora.trim() || !config.agente.trim() || !config.region.trim()) {
    errores.push('Indica la corredora, el agente y la región de prueba.');
  }
  if (ficha.superficieConstruida !== undefined && (!Number.isFinite(ficha.superficieConstruida) || ficha.superficieConstruida <= 0 || ficha.superficieConstruida >= 100_000)) {
    errores.push('La superficie construida debe ser mayor que cero y menor que 100.000 m².');
  }
  if (!ficha.fotos.every(esFotoSintetica)) errores.push('Usa fotos HTTPS de prueba en dominio .example, en JPEG, PNG o WebP.');
  if ([ficha.titulo, ficha.descripcion].some((texto) => correo.test(texto) || telefono.test(texto))) {
    errores.push('Retira los datos de contacto de la muestra de prueba.');
  }
  if (errores.length) return { ok: false as const, errores, recomendaciones };

  const datos = {
    publisher_external_id: config.corredora.trim(),
    agent_external_id: config.agente.trim(),
    code: ficha.codigo.trim(),
    operation: operaciones[ficha.operacion],
    property_type: tipos[ficha.tipo],
    title: ficha.titulo.trim(),
    description: ficha.descripcion.trim(),
    price: { amount: ficha.precio.valor, currency: ficha.precio.moneda },
    ...(ficha.gastosComunes === null ? {} : { common_expenses_clp: ficha.gastosComunes }),
    ...(ficha.dormitorios === undefined ? {} : { bedrooms: ficha.dormitorios }),
    ...(ficha.banos === undefined ? {} : { bathrooms: ficha.banos }),
    ...(ficha.superficieConstruida === undefined ? {} : { built_area_m2: ficha.superficieConstruida }),
    location: { region: config.region.trim(), commune: ficha.comuna.trim(), show_exact_address: false },
    photos: ficha.fotos.map((url) => ({ url })),
  };
  return {
    ok: true as const,
    metodo: 'PUT' as const,
    recurso: `/listings/cota-clara-${ficha.id}`,
    version: versionContratoPublicaPropiedades,
    datos,
    recomendaciones,
  };
}
