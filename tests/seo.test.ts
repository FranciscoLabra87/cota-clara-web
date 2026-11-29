import { describe, expect, it } from 'vitest';
import { altPropiedad, descripcionSeoPropiedad, recortar, resumenEnProsa, tituloSeoPropiedad } from '@/lib/seo';

const depto = {
  tipo: 'departamento' as const,
  operacion: 'venta' as const,
  condicion: 'usado' as const,
  comuna: 'Viña del Mar',
  sector: '',
  dormitorios: 3,
  banos: 2,
  estacionamientos: 1,
  superficieUtil: 79,
  precio: { valor: 142000000, moneda: 'CLP' as const },
  resumen: 'Departamento con vista despejada, a pasos del centro.',
};

describe('título para buscadores', () => {
  it('sigue el patrón tipo, operación, comuna, dormitorios y m²', () => {
    expect(tituloSeoPropiedad(depto)).toBe('Departamento en venta en Viña del Mar, 3 dormitorios y 79 m²');
  });

  it('no habla de dormitorios en una oficina ni cuando no hay', () => {
    expect(tituloSeoPropiedad({ ...depto, tipo: 'oficina', operacion: 'arriendo', comuna: 'Providencia', superficieUtil: 28 })).toBe(
      'Oficina en arriendo en Providencia, 28 m²',
    );
    expect(tituloSeoPropiedad({ ...depto, dormitorios: 0, superficieUtil: 0 })).toBe('Departamento en venta en Viña del Mar');
  });

  it('usa singular con un dormitorio y decimales a la chilena', () => {
    expect(tituloSeoPropiedad({ ...depto, dormitorios: 1, superficieUtil: 78.59 })).toBe(
      'Departamento en venta en Viña del Mar, 1 dormitorio y 78,59 m²',
    );
  });

  it('en un proyecto con stock usa el rango de las tipologías', () => {
    const stock = { total: 10, disponibles: 4, desdeUF: 2900, dormitoriosMin: 1, dormitoriosMax: 3, superficieMin: 30, superficieMax: 70 };
    expect(tituloSeoPropiedad({ ...depto, condicion: 'nuevo', comuna: 'Estación Central', stock })).toBe(
      'Departamentos nuevos en venta en Estación Central, de 1 a 3 dormitorios',
    );
  });
});

describe('descripción para buscadores', () => {
  it('empieza con tipo, comuna y precio, y no pasa de 160 caracteres', () => {
    const d = descripcionSeoPropiedad({ ...depto, resumen: 'Texto largo. '.repeat(40) });
    expect(d.startsWith('Departamento en venta en Viña del Mar por $142.000.000.')).toBe(true);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(d.endsWith('…')).toBe(true);
  });

  it('nombra el sector y el arriendo mensual', () => {
    expect(
      descripcionSeoPropiedad({ ...depto, operacion: 'arriendo', sector: 'Metro Mirador', comuna: 'La Florida', precio: { valor: 600000, moneda: 'CLP', periodo: 'mes' }, resumen: '' }),
    ).toBe('Departamento en arriendo en La Florida, Metro Mirador por $600.000 al mes. 3 dormitorios, 2 baños y 79 m² útiles.');
  });
});

describe('proyectos nuevos de casas u oficinas', () => {
  it('concuerda el adjetivo con el tipo', () => {
    const nueva = { ...depto, tipo: 'casa' as const, condicion: 'nuevo' as const, comuna: 'Colina', dormitorios: 0, superficieUtil: 0 };
    expect(tituloSeoPropiedad(nueva)).toBe('Casas nuevas en venta en Colina');
    expect(altPropiedad(nueva)).toBe('Casa nueva en venta en Colina');
    expect(altPropiedad({ ...nueva, tipo: 'oficina' })).toBe('Oficina nueva en venta en Colina');
  });
});

describe('texto alternativo de la portada', () => {
  it('describe tipo, operación, comuna y sector', () => {
    expect(altPropiedad({ ...depto, sector: 'Gómez Carreño' })).toBe('Departamento en venta en Viña del Mar, sector Gómez Carreño');
    expect(altPropiedad(depto)).toBe('Departamento en venta en Viña del Mar');
  });
});

describe('resumen en prosa', () => {
  it('pone los datos de la ficha en una frase, sin agregar nada', () => {
    expect(resumenEnProsa(depto)).toBe(
      'Departamento en venta en Viña del Mar, de 79 m² útiles, con 3 dormitorios, 2 baños y 1 estacionamiento. Precio: $142.000.000.',
    );
  });

  it('omite lo que no está registrado', () => {
    expect(resumenEnProsa({ ...depto, dormitorios: 0, banos: 0, estacionamientos: 0, superficieUtil: 0 })).toBe(
      'Departamento en venta en Viña del Mar. Precio: $142.000.000.',
    );
  });
});

describe('recortar', () => {
  it('no toca lo que ya cabe y corta en una palabra', () => {
    expect(recortar('corto', 10)).toBe('corto');
    expect(recortar('una frase bastante larga para el límite', 20)).toBe('una frase bastante…');
  });
});
