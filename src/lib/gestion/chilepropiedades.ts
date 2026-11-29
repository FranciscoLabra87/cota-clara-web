import { site } from '@/data/site';
import { claveValida } from '@/lib/imagenes';
import { type VistaDifusion, validarCanal } from './difusion-modelo';

const tipos = { casa: 'Casa', departamento: 'Departamento', oficina: 'Oficina' } as const;
const operaciones = { venta: 'Venta', arriendo: 'Arriendo' } as const;
const entidades: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

function textoXml(texto: string | number) {
  return String(texto)
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[&<>"']/g, (caracter) => entidades[caracter]);
}

export function muestraChilePropiedades(ficha: VistaDifusion): string | null {
  if (ficha.estado !== 'PUBLICADA' || validarCanal(ficha, 'chilepropiedades').errores.length) return null;

  const moneda = ficha.precio.moneda === 'UF' ? 'CLF' : 'CLP';
  const tipo = tipos[ficha.tipo];
  const operacion = operaciones[ficha.operacion];
  const fotos = ficha.fotos.flatMap(({ clave, alt }) => {
    if (!claveValida(clave)) return [];
    return [`      <picture><url>${site.url}/fotos/${clave}</url><description>${textoXml(alt)}</description></picture>`];
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!-- Muestra individual para revisión interna. No usar para reemplazar un feed activo. -->',
    '<listings>',
    '  <listing>',
    `    <referenceId>${ficha.id}</referenceId>`,
    `    <propertyType>${tipo}</propertyType>`,
    `    <commune>${textoXml(ficha.comuna)}</commune>`,
    `    <prices><price currency="${moneda}" operation="${operacion}">${ficha.precio.valor}</price></prices>`,
    `    <title>${textoXml(ficha.titulo)}</title>`,
    `    <description>${textoXml(ficha.descripcion)}</description>`,
    ...(ficha.gastosComunes === null ? [] : [`    <communityFeesPrice>${ficha.gastosComunes}</communityFeesPrice>`]),
    ...(ficha.superficieUtil > 0 ? [`    <usableFloorArea unit="sqm">${ficha.superficieUtil}</usableFloorArea>`] : []),
    ...(fotos.length ? ['    <pictures>', ...fotos, '    </pictures>'] : []),
    '  </listing>',
    '</listings>',
    '',
  ].join('\n');
}
