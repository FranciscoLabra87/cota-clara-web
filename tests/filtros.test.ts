import { describe, expect, it } from 'vitest';
import type { Propiedad } from '@/data/properties';
import { etiquetaPrecioFiltro, filtrarPropiedades, filtrosVacios, opcionesPrecioDisponibles, rangosPrecio } from '@/lib/filters';

const propiedad = (p: Partial<Propiedad> & { slug: string }): Propiedad => ({
  tipo: 'departamento',
  operacion: 'venta',
  condicion: 'usado',
  comuna: 'Providencia',
  sector: '',
  precio: { valor: 7000, moneda: 'UF' },
  dormitorios: 2,
  banos: 2,
  estacionamientos: 1,
  bodegas: 1,
  superficieUtil: 80,
  superficieTotal: 90,
  orientacion: 'Norte',
  anio: 2015,
  etiquetas: [],
  resumen: '',
  descripcion: [],
  caracteristicas: [],
  destacada: false,
  publicada: '2026-01-01',
  ilustracion: { seed: 1, tono: 'dia' },
  ...p,
});

const inventario: Propiedad[] = [
  propiedad({ slug: 'depto-barato', precio: { valor: 6000, moneda: 'UF' }, superficieUtil: 60, publicada: '2026-03-01' }),
  propiedad({ slug: 'depto-caro', precio: { valor: 15000, moneda: 'UF' }, superficieUtil: 140, dormitorios: 4, publicada: '2026-01-15' }),
  propiedad({ slug: 'casa-nunoa', tipo: 'casa', comuna: 'Ñuñoa', precio: { valor: 9000, moneda: 'UF' }, superficieUtil: 120, dormitorios: 3, publicada: '2026-02-01' }),
  propiedad({
    slug: 'arriendo-oficina',
    tipo: 'oficina',
    operacion: 'arriendo',
    precio: { valor: 1200000, moneda: 'CLP', periodo: 'mes' },
    superficieUtil: 45,
    dormitorios: 0,
    publicada: '2026-04-01',
  }),
];

const slugs = (f: Partial<typeof filtrosVacios>) =>
  filtrarPropiedades(inventario, { ...filtrosVacios, ...f }).map((p) => p.slug);

describe('filtros', () => {
  it('sin filtros devuelve todo, de lo más nuevo a lo más viejo', () => {
    expect(slugs({})).toEqual(['arriendo-oficina', 'depto-barato', 'casa-nunoa', 'depto-caro']);
  });

  it('filtra por operación, tipo y comuna', () => {
    expect(slugs({ operacion: 'arriendo' })).toEqual(['arriendo-oficina']);
    expect(slugs({ tipo: 'casa' })).toEqual(['casa-nunoa']);
    expect(slugs({ comuna: 'Ñuñoa' })).toEqual(['casa-nunoa']);
  });

  it('los dormitorios son un mínimo, no un igual', () => {
    expect(slugs({ dormitorios: '3' })).toEqual(['casa-nunoa', 'depto-caro']);
  });

  it('el tope de precio solo aplica a la moneda de esa operación', () => {
    expect(slugs({ operacion: 'venta', precio: '8000' })).toEqual(['depto-barato']);
    expect(slugs({ operacion: 'arriendo', precio: '1000000' })).toEqual([]);
    expect(slugs({ operacion: 'arriendo', precio: '1500000' })).toEqual(['arriendo-oficina']);
  });

  it('sin operación elegida el tope de precio no filtra nada', () => {
    expect(slugs({ precio: '8000' })).toHaveLength(4);
  });

  it('ordena por precio dejando las UF antes que los pesos', () => {
    expect(slugs({ orden: 'precio-asc' })).toEqual(['depto-barato', 'casa-nunoa', 'depto-caro', 'arriendo-oficina']);
    expect(slugs({ orden: 'precio-desc' })).toEqual(['depto-caro', 'casa-nunoa', 'depto-barato', 'arriendo-oficina']);
  });

  it('ordena por superficie de mayor a menor', () => {
    expect(slugs({ orden: 'superficie' })).toEqual(['depto-caro', 'casa-nunoa', 'depto-barato', 'arriendo-oficina']);
  });

  it('no toca la lista original', () => {
    const antes = inventario.map((p) => p.slug);
    filtrarPropiedades(inventario, { ...filtrosVacios, orden: 'precio-desc' });
    expect(inventario.map((p) => p.slug)).toEqual(antes);
  });

  it('los rangos que se ofrecen están en la moneda de su operación', () => {
    expect(rangosPrecio.venta.map((r) => r.label)).toEqual(expect.arrayContaining([expect.stringContaining('UF')]));
    expect(rangosPrecio.arriendo.map((r) => r.label)).toEqual(expect.arrayContaining([expect.stringContaining('$')]));
  });

  it('filtra explícitamente por moneda cuando una operación mezcla UF y pesos', () => {
    const mixto = [
      ...inventario,
      propiedad({ slug: 'venta-pesos', precio: { valor: 125000000, moneda: 'CLP' } }),
      propiedad({ slug: 'arriendo-uf', operacion: 'arriendo', precio: { valor: 35, moneda: 'UF', periodo: 'mes' } }),
    ];
    const filtrar = (operacion: string, precio: string) =>
      filtrarPropiedades(mixto, { ...filtrosVacios, operacion, precio }).map((p) => p.slug);

    expect(filtrar('venta', '8000')).toEqual(['depto-barato']);
    expect(filtrar('venta', 'CLP:130000000')).toEqual(['venta-pesos']);
    expect(filtrar('arriendo', 'UF:40')).toEqual(['arriendo-uf']);
    expect(filtrar('arriendo', '1500000')).toEqual(['arriendo-oficina']);
    expect(opcionesPrecioDisponibles(mixto, 'venta').some((r) => r.value === 'CLP:125000000')).toBe(true);
    expect(opcionesPrecioDisponibles(mixto, 'arriendo').some((r) => r.value === 'UF:35')).toBe(true);
  });

  it('aplica los topes en UF con decimales ofrecidos por el selector', () => {
    const mixto = [
      ...inventario,
      propiedad({ slug: 'arriendo-elegido', operacion: 'arriendo', precio: { valor: 32.5, moneda: 'UF', periodo: 'mes' } }),
      propiedad({ slug: 'arriendo-mayor', operacion: 'arriendo', precio: { valor: 35, moneda: 'UF', periodo: 'mes' } }),
    ];
    const precio = opcionesPrecioDisponibles(mixto, 'arriendo').find(({ label }) => label === 'Hasta UF 32,5')?.value;
    expect(precio).toBe('UF:32.5');
    const resultados = filtrarPropiedades(mixto, { ...filtrosVacios, operacion: 'arriendo', precio: precio! });
    expect(resultados.map((p) => p.slug)).toEqual(['arriendo-elegido']);
  });

  it('traduce valores guardados a un presupuesto legible para contacto', () => {
    expect(etiquetaPrecioFiltro('1000000', 'arriendo')).toBe('Hasta $1.000.000');
    expect(etiquetaPrecioFiltro('UF:32.75', 'arriendo')).toBe('Hasta UF 32,75');
    expect(etiquetaPrecioFiltro('CLP', 'venta')).toBe('Solo pesos (sin límite)');
    expect(etiquetaPrecioFiltro('500000', '')).toBeNull();
    expect(etiquetaPrecioFiltro('UF:invalido', 'arriendo')).toBeNull();
  });
});

// Un proyecto nuevo trae el resumen de su stock: sus dormitorios y sus m² son
// el rango de las tipologías, no los números sueltos de la propiedad.
describe('filtros con stock de un proyecto', () => {
  const proyecto = propiedad({
    slug: 'eco-estacion',
    condicion: 'nuevo',
    dormitorios: 0,
    superficieUtil: 0,
    precio: { valor: 4520, moneda: 'UF' },
    publicada: '2026-04-01',
    stock: {
      total: 40,
      disponibles: 12,
      desdeUF: 4520,
      dormitoriosMin: 1,
      dormitoriosMax: 3,
      superficieMin: 42,
      superficieMax: 150,
    },
  });
  const conProyecto = [...inventario, proyecto];
  const filtrar = (f: Partial<typeof filtrosVacios>) =>
    filtrarPropiedades(conProyecto, { ...filtrosVacios, ...f }).map((p) => p.slug);

  it('entra en el filtro si alguna tipología llega a los dormitorios pedidos', () => {
    expect(filtrar({ dormitorios: '3' })).toContain('eco-estacion');
    expect(filtrar({ dormitorios: '4' })).not.toContain('eco-estacion');
  });

  it('ordena por la unidad disponible más grande', () => {
    expect(filtrar({ orden: 'superficie' })[0]).toBe('eco-estacion');
  });

  it('un proyecto sin unidades sigue filtrando por sus propios dormitorios', () => {
    const sinStock = propiedad({ slug: 'proyecto-vacio', condicion: 'nuevo', dormitorios: 3 });
    expect(filtrarPropiedades([sinStock], { ...filtrosVacios, dormitorios: '3' })).toHaveLength(1);
  });
});
