import { describe, expect, it } from 'vitest';
import { segmentarCrm } from '@/lib/crm-segmentacion';

const propiedades = [
  { id: 1, operacion: 'venta', sector: 'Jardín del Mar' },
  { id: 2, operacion: 'arriendo', sector: '  JARDIN   DEL MAR  ' },
  { id: 3, operacion: 'arriendo', sector: 'Apoquindo' },
  { id: 4, operacion: 'venta', sector: '   ' },
] as const;

describe('segmentación del CRM', () => {
  it('ofrece sectores ordenados del inventario completo y conserva el orden de las propiedades', () => {
    const resultado = segmentarCrm(propiedades, {});
    expect(resultado.propiedades).toEqual(propiedades);
    expect(resultado.sectores).toEqual([
      { valor: 'sector:apoquindo', etiqueta: 'Apoquindo' },
      { valor: 'sector:jardin del mar', etiqueta: 'Jardín del Mar' },
      { valor: 'sin-sector', etiqueta: 'Sin sector' },
    ]);
  });

  it('combina operación y sector y acepta los nombres de sector en enlaces directos', () => {
    const resultado = segmentarCrm(propiedades, { operacion: 'arriendo', sector: '  Jardín del mar ' });
    expect(resultado.sector).toBe('sector:jardin del mar');
    expect(resultado.propiedades.map((p) => p.id)).toEqual([2]);
    expect(resultado.sectores).toHaveLength(3);
    expect(segmentarCrm(propiedades, { operacion: 'venta', sector: 'sector:apoquindo' }).propiedades).toEqual([]);
  });

  it('distingue fichas sin sector de las que tienen un nombre parecido al filtro', () => {
    const inventario = [...propiedades, { id: 5, operacion: 'venta', sector: 'sin-sector' }] as const;
    expect(segmentarCrm(inventario, { sector: 'sin-sector' }).propiedades.map((p) => p.id)).toEqual([4]);
    expect(segmentarCrm(inventario, { sector: 'sector:sin-sector' }).propiedades.map((p) => p.id)).toEqual([5]);
  });

  it('ignora parámetros inválidos y repetidos', () => {
    for (const parametros of [
      { operacion: 'transferencia', sector: 'sector:inexistente' },
      { operacion: ['venta', 'arriendo'], sector: ['sector:apoquindo', 'sin-sector'] },
    ]) {
      expect(segmentarCrm(propiedades, parametros)).toMatchObject({ operacion: '', sector: '', propiedades });
    }
  });

  it('conserva el filtro de operación en un inventario vacío', () => {
    expect(segmentarCrm([], { operacion: 'venta' })).toEqual({ operacion: 'venta', sector: '', sectores: [], propiedades: [] });
  });
});
