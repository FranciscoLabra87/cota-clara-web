import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DatosPropiedad } from '@/lib/propiedades';

// propiedades.ts pide la base por obtenerDB(), que en producción la saca del
// contexto de Cloudflare. Acá se le entrega la D1 de miniflare: las consultas
// son las mismas, contra SQLite de verdad.
vi.mock('@/lib/db', () => ({
  obtenerDB: async () => env.DB,
  obtenerFotos: async () => {
    throw new Error('las pruebas no tocan R2');
  },
}));

const {
  actualizarPropiedad,
  cambiarEstado,
  crearPropiedad,
  eliminarPropiedad,
  fotosDePropiedad,
  propiedadPorId,
  propiedadPorSlug,
  propiedadesDelPanel,
  propiedadesDestacadas,
  propiedadesPublicadas,
  propiedadesRelacionadas,
  resumenesPublicados,
  slugEnUso,
  slugificar,
  slugsPublicados,
  vitrina,
} = await import('@/lib/propiedades');
const { crearTipologia, crearUnidad } = await import('@/lib/unidades');

const datos = (p: Partial<DatosPropiedad> = {}): DatosPropiedad => ({
  slug: 'departamento-providencia',
  tipo: 'departamento',
  operacion: 'venta',
  comuna: 'Providencia',
  sector: 'Pedro de Valdivia',
  precioValor: 7890,
  precioMoneda: 'UF',
  dormitorios: 3,
  banos: 2,
  estacionamientos: 1,
  bodegas: 1,
  superficieUtil: 96,
  superficieTotal: 104,
  terreno: null,
  piso: 8,
  orientacion: 'Nororiente',
  anio: 2016,
  gastosComunes: 185000,
  etiquetas: ['Con informe de valor'],
  resumen: 'Luminoso, con terraza.',
  descripcion: ['Primer párrafo.', 'Segundo párrafo.'],
  caracteristicas: ['Piso flotante', 'Cocina equipada'],
  destacada: false,
  publicada: '2026-11-12',
  estado: 'BORRADOR',
  ilustracionSeed: 4,
  ilustracionTono: 'dia',
  ...p,
});

const agregarFoto = (propiedadId: number, clave: string, orden: number) =>
  env.DB.prepare('INSERT INTO propiedad_fotos (propiedad_id, clave, alt, orden) VALUES (?, ?, ?, ?)')
    .bind(propiedadId, clave, '', orden)
    .run();

// La base se arma de cero en cada prueba (ver tests/esquema.ts), así que los
// ids vuelven a partir de 1 y nada queda colgando entre una y otra.
let id = 0;
beforeEach(async () => {
  id = await crearPropiedad(datos());
});

describe('crear y leer', () => {
  it('guarda y devuelve la propiedad con sus listas', async () => {
    const p = await propiedadPorId(id);
    expect(p).not.toBeNull();
    expect(p!.slug).toBe('departamento-providencia');
    expect(p!.precio).toEqual({ valor: 7890, moneda: 'UF' });
    expect(p!.descripcion).toEqual(['Primer párrafo.', 'Segundo párrafo.']);
    expect(p!.caracteristicas).toEqual(['Piso flotante', 'Cocina equipada']);
    expect(p!.etiquetas).toEqual(['Con informe de valor']);
    expect(p!.estado).toBe('BORRADOR');
    expect(p!.imagenes).toBeUndefined();
  });

  it('guarda el título propio cuando el aviso lo tiene', async () => {
    const otro = await crearPropiedad(datos({ slug: 'casa-pena-blanca', titulo: 'Casa en Peña Blanca' }));
    expect((await propiedadPorId(otro))!.titulo).toBe('Casa en Peña Blanca');
  });

  it('conserva la revisión comercial en ediciones de clientes anteriores y permite borrarla', async () => {
    const proyecto = datos({ slug: 'proyecto-con-disponibilidad', condicion: 'nuevo', estado: 'PUBLICADA' });
    const disponibilidadConfirmadaEn = '2026-11-25';
    const entregaEstimada = 'Segundo semestre de 2027';
    const otro = await crearPropiedad({ ...proyecto, disponibilidadConfirmadaEn, entregaEstimada });
    await actualizarPropiedad(otro, proyecto);
    expect(await propiedadPorSlug(proyecto.slug)).toMatchObject({ disponibilidadConfirmadaEn, entregaEstimada, publicada: proyecto.publicada });

    await actualizarPropiedad(otro, { ...proyecto, disponibilidadConfirmadaEn: null, entregaEstimada: null });
    const actualizado = await propiedadPorSlug(proyecto.slug);
    expect(actualizado).not.toHaveProperty('disponibilidadConfirmadaEn');
    expect(actualizado).not.toHaveProperty('entregaEstimada');
  });

  it('deriva el periodo mensual del arriendo, no se pide', async () => {
    const arriendo = await crearPropiedad(datos({ slug: 'oficina-arriendo', operacion: 'arriendo', precioMoneda: 'CLP', precioValor: 1200000 }));
    expect((await propiedadPorId(arriendo))!.precio).toEqual({ valor: 1200000, moneda: 'CLP', periodo: 'mes' });
  });

  it('conserva los centésimos de un precio en UF al guardarlo en D1', async () => {
    const arriendo = await crearPropiedad(datos({ slug: 'oficina-arriendo-uf', operacion: 'arriendo', precioValor: 8.17 }));
    expect((await propiedadPorId(arriendo))!.precio).toEqual({ valor: 8.17, moneda: 'UF', periodo: 'mes' });
  });

  it('deja fuera los campos opcionales que vienen vacíos', async () => {
    const otro = await crearPropiedad(datos({ slug: 'casa-sin-datos', terreno: null, piso: null, gastosComunes: null }));
    const p = await propiedadPorId(otro);
    expect(p).not.toHaveProperty('terreno');
    expect(p).not.toHaveProperty('piso');
    expect(p).not.toHaveProperty('gastosComunes');
    expect(p).not.toHaveProperty('latitud');
    expect(p).not.toHaveProperty('longitud');
  });

  it('guarda y actualiza las coordenadas de cada ficha', async () => {
    const otro = await crearPropiedad(datos({ slug: 'casa-con-mapa', latitud: -33.4290625, longitud: -70.6080233 }));
    expect(await propiedadPorId(otro)).toMatchObject({ latitud: -33.4290625, longitud: -70.6080233 });
    await actualizarPropiedad(otro, datos({ slug: 'casa-con-mapa', latitud: -33.43, longitud: -70.61 }));
    expect(await propiedadPorId(otro)).toMatchObject({ latitud: -33.43, longitud: -70.61 });
  });

  it('devuelve null cuando el id no existe', async () => {
    expect(await propiedadPorId(9999)).toBeNull();
  });
});

describe('borrador y publicada', () => {
  it('el borrador no se ve en el sitio público', async () => {
    expect(await propiedadesPublicadas()).toHaveLength(0);
    expect(await propiedadPorSlug('departamento-providencia')).toBeNull();
    expect(await slugsPublicados()).toHaveLength(0);
  });

  it('pero sí en el panel', async () => {
    expect(await propiedadesDelPanel()).toHaveLength(1);
  });

  it('al publicarla aparece de inmediato', async () => {
    await cambiarEstado(id, 'PUBLICADA');
    expect(await propiedadesPublicadas()).toHaveLength(1);
    expect(await propiedadPorSlug('departamento-providencia')).not.toBeNull();
    expect(await slugsPublicados()).toEqual([{ slug: 'departamento-providencia', publicada: '2026-11-12' }]);
  });

  it('destacadas son solo las publicadas y marcadas', async () => {
    await cambiarEstado(id, 'PUBLICADA');
    expect(await propiedadesDestacadas()).toHaveLength(0);

    const destacada = await crearPropiedad(datos({ slug: 'casa-destacada', destacada: true }));
    expect(await propiedadesDestacadas()).toHaveLength(0); // sigue en borrador

    await cambiarEstado(destacada, 'PUBLICADA');
    const lista = await propiedadesDestacadas();
    expect(lista.map((p) => p.slug)).toEqual(['casa-destacada']);
  });
});

describe('orden de las fotos', () => {
  it('la primera foto es la portada: salen en el orden guardado, no por id', async () => {
    await agregarFoto(id, 'propiedades/1/300-c.png', 2);
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(id, 'propiedades/1/200-b.png', 1);

    expect((await propiedadPorId(id))!.imagenes).toEqual([
      '/fotos/propiedades/1/100-a.png',
      '/fotos/propiedades/1/200-b.png',
      '/fotos/propiedades/1/300-c.png',
    ]);
  });

  it('el panel ve el mismo orden, con el id de cada foto para poder moverla', async () => {
    await agregarFoto(id, 'propiedades/1/300-c.png', 2);
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);

    const fotos = await fotosDePropiedad(id);
    expect(fotos.map((f) => f.url)).toEqual(['/fotos/propiedades/1/100-a.png', '/fotos/propiedades/1/300-c.png']);
    expect(fotos.every((f) => Number.isInteger(f.id))).toBe(true);
  });

  it('cada propiedad trae solo sus fotos aunque se lean todas juntas', async () => {
    const otra = await crearPropiedad(datos({ slug: 'casa-con-fotos', estado: 'PUBLICADA' }));
    await cambiarEstado(id, 'PUBLICADA');
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(otra, 'propiedades/2/100-z.png', 0);

    const porSlug = Object.fromEntries((await propiedadesPublicadas()).map((p) => [p.slug, p.imagenes]));
    expect(porSlug['departamento-providencia']).toEqual(['/fotos/propiedades/1/100-a.png']);
    expect(porSlug['casa-con-fotos']).toEqual(['/fotos/propiedades/2/100-z.png']);
  });
});

describe('resúmenes públicos', () => {
  it('trae solo la portada según orden e id y deja la galería completa en la ficha', async () => {
    await cambiarEstado(id, 'PUBLICADA');
    await agregarFoto(id, 'propiedades/1/final.png', 7);
    await agregarFoto(id, 'propiedades/1/portada con espacios.avif', 1);
    await agregarFoto(id, 'propiedades/1/empate.png', 1);
    await crearPropiedad(datos({ slug: 'sin-portada', estado: 'PUBLICADA' }));

    const [sinPortada, conPortada] = await resumenesPublicados();
    expect(sinPortada).toMatchObject({ slug: 'sin-portada', ilustracion: { seed: 4, tono: 'dia' } });
    expect(sinPortada).not.toHaveProperty('portada');
    expect(conPortada).toMatchObject({
      slug: 'departamento-providencia',
      portada: '/fotos/propiedades/1/portada con espacios.avif',
      etiquetas: ['Con informe de valor'],
      precio: { valor: 7890, moneda: 'UF' },
      gastosComunes: 185000,
    });
    for (const campo of ['id', 'estado', 'imagenes', 'descripcion', 'caracteristicas', 'resumen', 'entregaEstimada']) {
      expect(conPortada).not.toHaveProperty(campo);
    }
    expect((await propiedadPorSlug('departamento-providencia'))?.imagenes).toEqual([
      '/fotos/propiedades/1/portada con espacios.avif',
      '/fotos/propiedades/1/empate.png',
      '/fotos/propiedades/1/final.png',
    ]);
  });

  it('combina operación y condición y conserva el precio calculado desde el stock', async () => {
    const estado = 'PUBLICADA';
    await crearPropiedad(datos({ slug: 'venta-usada', estado }));
    await crearPropiedad(datos({ slug: 'arriendo-usado', operacion: 'arriendo', estado }));
    await crearPropiedad(datos({ slug: 'proyecto-borrador', condicion: 'nuevo' }));
    const proyecto = await crearPropiedad(datos({ slug: 'proyecto-en-venta', condicion: 'nuevo', estado }));
    const tipologiaId = await crearTipologia(proyecto, { codigo: 'B', dormitorios: 2, banos: 1, superficieUtil: 60, superficieTerraza: 4, orden: 0 });
    const unidad = { tipologiaId, piso: 4, orientacion: '', superficieUtil: 60, superficieTotal: 64, descuentoPct: 0, estacionamientos: 0, bodegas: 0 };
    await crearUnidad(proyecto, { ...unidad, numero: '401', precioUF: 5000, estado: 'disponible' });
    await crearUnidad(proyecto, { ...unidad, numero: '402', precioUF: 4000, estado: 'reservada' });

    expect((await resumenesPublicados({ operacion: 'venta' })).map((p) => p.slug)).toEqual(['proyecto-en-venta', 'venta-usada']);
    expect((await resumenesPublicados({ condicion: 'usado' })).map((p) => p.slug)).toEqual(['arriendo-usado', 'venta-usada']);
    expect(await resumenesPublicados({ operacion: 'arriendo', condicion: 'nuevo' })).toEqual([]);
    const [resumen] = await resumenesPublicados({ operacion: 'venta', condicion: 'nuevo' });
    expect(resumen).toMatchObject({
      slug: 'proyecto-en-venta',
      precio: { valor: 5000, moneda: 'UF' },
      stock: { total: 2, disponibles: 1, desdeUF: 5000, dormitoriosMin: 2, dormitoriosMax: 2, superficieMin: 60, superficieMax: 60 },
    });
  });

  it('supera cien proyectos sin superar el máximo de parámetros por consulta de stock', async () => {
    await env.DB.batch(Array.from({ length: 101 }, (_, i) => env.DB.prepare(
      `INSERT INTO propiedades (slug, tipo, operacion, comuna, precio_valor, precio_moneda, publicada, estado, condicion)
       VALUES (?, 'departamento', 'venta', 'Ñuñoa', 5000, 'UF', '2026-11-12', 'PUBLICADA', 'nuevo')`,
    ).bind(`proyecto-${i}`)));
    await env.DB.prepare(
      `INSERT INTO unidades (propiedad_id, numero, precio_uf)
       SELECT id, '101', 4200 FROM propiedades WHERE slug = 'proyecto-0'`,
    ).run();

    const resultados = await resumenesPublicados({ condicion: 'nuevo' });
    expect(resultados).toHaveLength(101);
    expect(resultados.at(-1)).toMatchObject({ slug: 'proyecto-0', stock: { total: 1, disponibles: 1, desdeUF: 4200 } });
  });

  it('limita las relacionadas conservando la coincidencia por comuna u operación y el orden', async () => {
    await cambiarEstado(id, 'PUBLICADA');
    const estado = 'PUBLICADA';
    await crearPropiedad(datos({ slug: 'solo-misma-comuna', operacion: 'arriendo', estado }));
    await crearPropiedad(datos({ slug: 'solo-misma-operacion', comuna: 'Vitacura', estado }));
    await crearPropiedad(datos({ slug: 'coincide-en-ambas', publicada: '2026-11-15', estado }));
    await crearPropiedad(datos({ slug: 'coincidencia-antigua', publicada: '2026-11-10', estado }));
    await crearPropiedad(datos({ slug: 'no-coincide', comuna: 'Vitacura', operacion: 'arriendo', publicada: '2026-11-16', estado }));
    await crearPropiedad(datos({ slug: 'coincide-pero-borrador', publicada: '2026-11-17' }));

    const relacionadas = await propiedadesRelacionadas({ slug: 'departamento-providencia', comuna: 'Providencia', operacion: 'venta' });
    expect(relacionadas.map((p) => p.slug)).toEqual(['coincide-en-ambas', 'solo-misma-operacion', 'solo-misma-comuna']);
    expect(relacionadas.every((p) => !('descripcion' in p))).toBe(true);
  });
});

describe('editar y borrar', () => {
  it('actualizar cambia los campos y mantiene el id', async () => {
    await actualizarPropiedad(id, datos({ slug: 'departamento-providencia', precioValor: 8500, resumen: 'Otro resumen.', destacada: true }));
    const p = await propiedadPorId(id);
    expect(p!.precio.valor).toBe(8500);
    expect(p!.resumen).toBe('Otro resumen.');
    expect(p!.destacada).toBe(true);
  });

  it('borrar devuelve las claves de R2 y se lleva las fotos de la tabla', async () => {
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(id, 'propiedades/1/200-b.png', 1);

    const claves = await eliminarPropiedad(id);
    expect(claves.sort()).toEqual(['propiedades/1/100-a.png', 'propiedades/1/200-b.png']);
    expect(await propiedadPorId(id)).toBeNull();

    const quedan = await env.DB.prepare('SELECT COUNT(*) AS n FROM propiedad_fotos').first<{ n: number }>();
    expect(quedan!.n).toBe(0);
  });
});

describe('enlaces', () => {
  it('avisa si el enlace ya está tomado, salvo por la misma propiedad', async () => {
    expect(await slugEnUso('departamento-providencia')).toBe(true);
    expect(await slugEnUso('departamento-providencia', id)).toBe(false);
    expect(await slugEnUso('no-existe')).toBe(false);
  });

  it('slugificar saca tildes, símbolos y espacios', () => {
    expect(slugificar('Departamento Ñuñoa · Plaza')).toBe('departamento-nunoa-plaza');
    expect(slugificar('  ¡Casa en La Reina!  ')).toBe('casa-en-la-reina');
    expect(slugificar('a'.repeat(150))).toHaveLength(100);
  });
});

describe('dimensiones del terreno', () => {
  it('se guardan, se leen y se pueden corregir', async () => {
    const casa = await crearPropiedad(datos({ slug: 'casa-con-medidas', frente: 12.5, fondo: 30 }));
    expect(await propiedadPorId(casa)).toMatchObject({ frente: 12.5, fondo: 30 });

    await actualizarPropiedad(casa, datos({ slug: 'casa-con-medidas', frente: 14, fondo: 28.75 }));
    expect(await propiedadPorId(casa)).toMatchObject({ frente: 14, fondo: 28.75 });
  });

  it('si no se dan, la propiedad no las trae: la ficha no muestra medidas inventadas', async () => {
    const depto = await crearPropiedad(datos({ slug: 'depto-sin-medidas' }));
    const p = await propiedadPorId(depto);
    expect(p).not.toHaveProperty('frente');
    expect(p).not.toHaveProperty('fondo');
  });

  it('borrarlas al editar las deja vacías', async () => {
    const casa = await crearPropiedad(datos({ slug: 'casa-medidas-borradas', frente: 10, fondo: 20 }));
    await actualizarPropiedad(casa, datos({ slug: 'casa-medidas-borradas', frente: null, fondo: null }));
    expect(await propiedadPorId(casa)).not.toHaveProperty('frente');
  });

  it('puede venir una sola', async () => {
    const casa = await crearPropiedad(datos({ slug: 'casa-solo-frente', frente: 18 }));
    const p = await propiedadPorId(casa);
    expect(p).toMatchObject({ frente: 18 });
    expect(p).not.toHaveProperty('fondo');
  });
});

describe('segmentos: proyectos de inversión y retail', () => {
  it('sin indicarlo, la propiedad queda como usada (Retail)', async () => {
    const depto = await crearPropiedad(datos({ slug: 'depto-sin-condicion' }));
    expect(await propiedadPorId(depto)).toMatchObject({ condicion: 'usado' });
  });

  it('guarda la condición y se puede cambiar al editar', async () => {
    const proyecto = await crearPropiedad(datos({ slug: 'proyecto-nuevo', condicion: 'nuevo' }));
    expect(await propiedadPorId(proyecto)).toMatchObject({ condicion: 'nuevo' });

    await actualizarPropiedad(proyecto, datos({ slug: 'proyecto-nuevo', condicion: 'usado' }));
    expect(await propiedadPorId(proyecto)).toMatchObject({ condicion: 'usado' });
  });

  it('cada página ve solo su segmento, y sin filtro se ve todo', async () => {
    await crearPropiedad(datos({ slug: 'proyecto-a', condicion: 'nuevo', estado: 'PUBLICADA' }));
    await crearPropiedad(datos({ slug: 'usada-b', condicion: 'usado', estado: 'PUBLICADA' }));
    await crearPropiedad(datos({ slug: 'proyecto-borrador', condicion: 'nuevo' }));

    expect((await propiedadesPublicadas('nuevo')).map((p) => p.slug)).toEqual(['proyecto-a']);
    expect((await propiedadesPublicadas('usado')).map((p) => p.slug)).toEqual(['usada-b']);
    expect(await propiedadesPublicadas()).toHaveLength(2);
  });

  it('la vitrina de la portada pone primero las destacadas y corta en tres', async () => {
    const lista = [
      { slug: 'n1', condicion: 'nuevo', destacada: false },
      { slug: 'u1', condicion: 'usado', destacada: true },
      { slug: 'n2', condicion: 'nuevo', destacada: true },
      { slug: 'n3', condicion: 'nuevo', destacada: false },
      { slug: 'n4', condicion: 'nuevo', destacada: false },
    ] as const;

    expect(vitrina(lista, 'nuevo').map((p) => p.slug)).toEqual(['n2', 'n1', 'n3']);
    expect(vitrina(lista, 'usado').map((p) => p.slug)).toEqual(['u1']);
  });
});
