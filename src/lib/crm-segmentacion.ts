import type { Operacion } from '@/data/properties';

export type ParametrosCrm = {
  operacion?: string | string[];
  sector?: string | string[];
};

type PropiedadSegmentable = { operacion: Operacion; sector: string };

const sinSector = 'sin-sector';
const limpiarSector = (sector: string) => sector.trim().replace(/\s+/g, ' ');

function valorSector(etiqueta: string) {
  if (!etiqueta) return sinSector;
  // El acento y la diéresis no crean otro sector. La ñ conserva su identidad.
  const nombre = etiqueta.toLocaleLowerCase('es-CL').normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC');
  return `sector:${nombre}`;
}

export function segmentarCrm<T extends PropiedadSegmentable>(propiedades: readonly T[], parametros: ParametrosCrm) {
  const operacionSolicitada = typeof parametros.operacion === 'string' ? parametros.operacion.trim().toLowerCase() : '';
  const operacion = operacionSolicitada === 'venta' || operacionSolicitada === 'arriendo' ? operacionSolicitada : '';
  const opciones = new Map<string, string>();
  const filas = propiedades.map((propiedad) => {
    const etiqueta = limpiarSector(propiedad.sector);
    const valor = valorSector(etiqueta);
    if (!opciones.has(valor)) opciones.set(valor, etiqueta || 'Sin sector');
    return { propiedad, valor };
  });

  const sectorSolicitado = typeof parametros.sector === 'string' ? limpiarSector(parametros.sector) : '';
  const candidato = opciones.has(sectorSolicitado) ? sectorSolicitado : sectorSolicitado ? valorSector(sectorSolicitado) : '';
  const sector = opciones.has(candidato) ? candidato : '';
  const sectores = Array.from(opciones, ([valor, etiqueta]) => ({ valor, etiqueta })).sort((a, b) => {
    if (a.valor === sinSector) return 1;
    if (b.valor === sinSector) return -1;
    return a.etiqueta.localeCompare(b.etiqueta, 'es-CL');
  });

  return {
    operacion,
    sector,
    sectores,
    propiedades: filas
      .filter(({ propiedad, valor }) => (!operacion || propiedad.operacion === operacion) && (!sector || valor === sector))
      .map(({ propiedad }) => propiedad),
  };
}
