import { describe, expect, it } from 'vitest';
import { formatMetros, formatNumero, formatPrecio, formatPrecioPropiedad, periodoPrecio } from '@/lib/format';

// Estas pruebas corren en workerd, así que también confirman que el runtime
// del deploy trae el ICU de es-CL: punto para los miles y coma decimal.
describe('números en es-CL', () => {
  it('usa punto para los miles', () => {
    expect(formatNumero(7890)).toBe('7.890');
    expect(formatNumero(1234567)).toBe('1.234.567');
    expect(formatNumero(999)).toBe('999');
  });

  it('redondea a entero salvo que se pidan decimales', () => {
    expect(formatNumero(96.4)).toBe('96');
    expect(formatNumero(96.4, 1)).toBe('96,4');
  });
});

describe('precios', () => {
  it('escribe UF y pesos como corresponde', () => {
    expect(formatPrecio({ valor: 7890, moneda: 'UF' })).toBe('UF 7.890');
    expect(formatPrecio({ valor: 8.17, moneda: 'UF' })).toBe('UF 8,17');
    expect(formatPrecio({ valor: 1200000, moneda: 'CLP' })).toBe('$1.200.000');
  });

  it('muestra el precio inicial informado aunque todavía no haya unidades cargadas', () => {
    const precio = { valor: 3200, moneda: 'UF', desde: true } as const;
    expect(formatPrecioPropiedad({ precio })).toBe('Desde UF 3.200');
    expect(formatPrecioPropiedad({ precio, stock: { total: 0, disponibles: 0 } })).toBe('Desde UF 3.200');
  });

  it('mantiene el precio de las unidades disponibles y la presentación sin disponibilidad', () => {
    const precio = { valor: 2073, moneda: 'UF' } as const;
    expect(formatPrecioPropiedad({ precio, stock: { total: 2, disponibles: 1 } })).toBe('Desde UF 2.073');
    expect(formatPrecioPropiedad({ precio: { ...precio, desde: true }, stock: { total: 2, disponibles: 0 } }))
      .toBe('UF 2.073');
  });

  it('mantiene los precios fijos y la consulta sin monto', () => {
    expect(formatPrecioPropiedad({ precio: { valor: 1868, moneda: 'UF' } })).toBe('UF 1.868');
    expect(formatPrecioPropiedad({ precio: { valor: 490000, moneda: 'CLP', periodo: 'mes' } })).toBe('$490.000');
    expect(formatPrecioPropiedad({ precio: { valor: 0, moneda: 'UF', desde: true } })).toBe('Consultar');
  });

  it('el periodo solo aparece en arriendo', () => {
    expect(periodoPrecio({ valor: 1200000, moneda: 'CLP', periodo: 'mes' })).toBe('/ mes');
    expect(periodoPrecio({ valor: 7890, moneda: 'UF' })).toBeNull();
  });
});

describe('metros', () => {
  it('usa coma decimal y no rellena con ceros', () => {
    expect(formatMetros(12.5)).toBe('12,5 m');
    expect(formatMetros(30)).toBe('30 m');
    expect(formatMetros(28.75)).toBe('28,75 m');
  });

  it('pone punto de miles en los terrenos grandes', () => {
    expect(formatMetros(1250.5)).toBe('1.250,5 m');
  });
});
