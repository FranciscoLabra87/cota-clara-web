import { describe, expect, it } from 'vitest';
import { tituloPropiedad, type Propiedad } from '@/data/properties';
import { filtrarPropiedades, filtrosVacios, opcionesPrecioDisponibles, rangosPrecio } from '@/lib/filters';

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
  it('sin filtros devuelve todo: vivienda primero y por fecha, con lo comercial detrás', () => {
    expect(slugs({})).toEqual(['depto-barato', 'casa-nunoa', 'depto-caro', 'arriendo-oficina']);
  });

  it('el orden sugerido releva oficinas, locales y kioscos detrás de la vivienda', () => {
    const comerciales: Propiedad[] = [
      propiedad({ slug: 'kiosko', tipo: 'kiosko', publicada: '2026-05-01' }),
      propiedad({ slug: 'local', tipo: 'local', publicada: '2026-05-01' }),
      propiedad({ slug: 'oficina', tipo: 'oficina', publicada: '2026-05-01' }),
      propiedad({ slug: 'casa', tipo: 'casa', publicada: '2026-01-01' }),
    ];
    expect(filtrarPropiedades(comerciales, filtrosVacios).map((p) => p.slug)).toEqual(['casa', 'local', 'oficina', 'kiosko']);
  });

  it('una propiedad sin precio no se cuela en un tope ni abre el orden por precio', () => {
    const conConsultar: Propiedad[] = [
      ...inventario,
      propiedad({ slug: 'sin-precio', precio: { valor: 0, moneda: 'UF' }, publicada: '2026-06-01' }),
    ];
    const orden = (f: Partial<typeof filtrosVacios>) =>
      filtrarPropiedades(conConsultar, { ...filtrosVacios, ...f }).map((p) => p.slug);
    expect(orden({ operacion: 'venta', precio: '8000' })).not.toContain('sin-precio');
    expect(orden({ orden: 'precio-asc' })[0]).toBe('depto-barato');
    expect(orden({ orden: 'precio-asc' }).at(-1)).toBe('sin-precio');
    expect(orden({ orden: 'precio-desc' }).at(-1)).toBe('sin-precio');
    // Y no aporta un «Hasta UF 0» a la lista de topes.
    expect(opcionesPrecioDisponibles(conConsultar, 'venta').some((o) => o.label.includes('UF 0'))).toBe(false);
  });

  it('filtra por operación, tipo y comuna', () => {
    expect(slugs({ operacion: 'arriendo' })).toEqual(['arriendo-oficina']);
    expect(slugs({ tipo: 'casa' })).toEqual(['casa-nunoa']);
    expect(slugs({ comuna: 'Ñuñoa' })).toEqual(['casa-nunoa']);
  });

  it('los baños son un mínimo, no un igual, y se suman a los dormitorios', () => {
    const conBanos: Propiedad[] = [
      propiedad({ slug: 'un-bano', banos: 1, dormitorios: 3 }),
      propiedad({ slug: 'dos-banos', banos: 2, dormitorios: 2 }),
      propiedad({ slug: 'tres-banos', banos: 3, dormitorios: 4 }),
    ];
    const filtrar = (f: Partial<typeof filtrosVacios>) =>
      filtrarPropiedades(conBanos, { ...filtrosVacios, ...f }).map((p) => p.slug).sort();
    expect(filtrar({ banos: '2' })).toEqual(['dos-banos', 'tres-banos']);
    expect(filtrar({ banos: '3' })).toEqual(['tres-banos']);
    expect(filtrar({ banos: '2', dormitorios: '3' })).toEqual(['tres-banos']);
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
      banosMax: 2,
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

  it('entra en el filtro de baños por la tipología que más tiene', () => {
    expect(filtrar({ banos: '2' })).toContain('eco-estacion');
    expect(filtrar({ banos: '3' })).not.toContain('eco-estacion');
  });

  it('ordena por la unidad disponible más grande', () => {
    expect(filtrar({ orden: 'superficie' })[0]).toBe('eco-estacion');
  });

  it('un proyecto sin unidades sigue filtrando por sus propios dormitorios', () => {
    const sinStock = propiedad({ slug: 'proyecto-vacio', condicion: 'nuevo', dormitorios: 3 });
    expect(filtrarPropiedades([sinStock], { ...filtrosVacios, dormitorios: '3' })).toHaveLength(1);
  });
});

describe('el orden con que abre el listado', () => {
  const base: Propiedad[] = [
    propiedad({ slug: 'nueva-sin-foto', publicada: '2026-05-01' }),
    propiedad({ slug: 'vieja-con-foto', publicada: '2026-01-01', imagenes: ['/fotos/propiedades/1/a.jpg'] }),
    propiedad({ slug: 'destacada-vieja', publicada: '2025-01-01', destacada: true }),
  ];
  const orden = (o: string) => filtrarPropiedades([...base], { ...filtrosVacios, orden: o }).map((p) => p.slug);

  it('pone primero la destacada, después la que tiene foto y al final por fecha', () => {
    expect(orden('sugerido')).toEqual(['destacada-vieja', 'vieja-con-foto', 'nueva-sin-foto']);
  });

  it('es el orden por defecto: un aviso sin foto no abre la vitrina', () => {
    expect(filtrarPropiedades([...base], filtrosVacios)[0].slug).toBe('destacada-vieja');
  });

  it('«Más recientes» sigue siendo solo por fecha', () => {
    expect(orden('recientes')).toEqual(['nueva-sin-foto', 'vieja-con-foto', 'destacada-vieja']);
  });

  it('un kiosko nuevo con foto queda detrás de todo lo demás', () => {
    const lista: Propiedad[] = [
      propiedad({ slug: 'kiosko-nuevo', tipo: 'kiosko', publicada: '2026-12-01', imagenes: ['/fotos/propiedades/1/a.jpg'] }),
      propiedad({ slug: 'local-viejo', tipo: 'local', publicada: '2025-06-01', imagenes: ['/fotos/propiedades/2/b.jpg'] }),
    ];
    expect(filtrarPropiedades(lista, filtrosVacios).map((p) => p.slug)).toEqual(['local-viejo', 'kiosko-nuevo']);
  });

  it('pero una destacada manda, aunque sea un kiosko', () => {
    const lista: Propiedad[] = [
      propiedad({ slug: 'local', tipo: 'local', publicada: '2026-12-01', imagenes: ['/fotos/propiedades/1/a.jpg'] }),
      propiedad({ slug: 'kiosko-destacado', tipo: 'kiosko', destacada: true, publicada: '2025-01-01', imagenes: ['/fotos/propiedades/2/b.jpg'] }),
    ];
    expect(filtrarPropiedades(lista, filtrosVacios)[0].slug).toBe('kiosko-destacado');
  });

  it('entre kioskos sigue mandando la fecha', () => {
    const lista: Propiedad[] = [
      propiedad({ slug: 'kiosko-viejo', tipo: 'kiosko', publicada: '2025-01-01' }),
      propiedad({ slug: 'kiosko-nuevo', tipo: 'kiosko', publicada: '2026-12-01' }),
    ];
    expect(filtrarPropiedades(lista, filtrosVacios).map((p) => p.slug)).toEqual(['kiosko-nuevo', 'kiosko-viejo']);
  });

  it('relegar no esconde: el kiosko sigue estando y el filtro por tipo lo encuentra', () => {
    const lista: Propiedad[] = [
      propiedad({ slug: 'kiosko', tipo: 'kiosko' }),
      propiedad({ slug: 'local', tipo: 'local' }),
    ];
    expect(filtrarPropiedades(lista, filtrosVacios)).toHaveLength(2);
    expect(filtrarPropiedades(lista, { ...filtrosVacios, tipo: 'kiosko' }).map((p) => p.slug)).toEqual(['kiosko']);
  });
});

describe('el filtro de precio sin operación elegida', () => {
  it('ofrece topes de las dos monedas y cada uno dice cuál es', () => {
    const opciones = opcionesPrecioDisponibles(inventario, null);
    expect(opciones.length).toBeGreaterThan(0);
    for (const o of opciones) expect(o.value).toMatch(/^(UF|CLP)(:\d+)?$/);
    expect(opciones.some((o) => o.label.includes('UF'))).toBe(true);
    expect(opciones.some((o) => o.label.includes('$'))).toBe(true);
  });

  it('el tope elegido filtra aunque no haya operación', () => {
    expect(slugs({ precio: 'UF:7000' })).toEqual(['depto-barato']);
    expect(slugs({ precio: 'CLP' })).toEqual(['arriendo-oficina']);
  });

  it('un número suelto sin operación se ignora: no se sabe su moneda', () => {
    expect(slugs({ precio: '7000' })).toHaveLength(inventario.length);
    expect(slugs({ precio: '7000', operacion: 'venta' })).toEqual(['depto-barato']);
  });
});

describe('el título que se muestra', () => {
  it('limpia los espacios antes del punto y los dobles espacios de los avisos importados', () => {
    const p = propiedad({ slug: 'eco', titulo: 'Proyecto Eco Estación (Entrega Inmediata) . Bono  Pie 20%' });
    expect(tituloPropiedad(p)).toBe('Proyecto Eco Estación (Entrega Inmediata). Bono Pie 20%');
  });

  it('sin título propio arma uno con el tipo y la comuna', () => {
    expect(tituloPropiedad(propiedad({ slug: 'x', comuna: 'Ñuñoa' }))).toBe('Departamento · Ñuñoa');
  });
});
