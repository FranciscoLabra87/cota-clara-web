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
  darDeBaja,
  eliminarPropiedad,
  fotosDePropiedad,
  propiedadPorId,
  propiedadPorSlug,
  propiedadesDelPanel,
  propiedadesDestacadas,
  propiedadesPublicadas,
  recalcularPortada,
  slugEnUso,
  slugificar,
  slugsPublicados,
  sugeridasParaCorreo,
  vitrina,
} = await import('@/lib/propiedades');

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

// Inserta la foto y recalcula la portada, que es lo que hacen los endpoints.
// Sin el recálculo la columna portada_clave queda vacía y los listados no
// muestran la foto: la desnormalización hay que mantenerla también acá.
const agregarFoto = async (propiedadId: number, clave: string, orden: number) => {
  await env.DB.prepare('INSERT INTO propiedad_fotos (propiedad_id, clave, alt, orden) VALUES (?, ?, ?, ?)')
    .bind(propiedadId, clave, '', orden)
    .run();
  await recalcularPortada(propiedadId);
};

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

  it.each(['casa', 'departamento', 'oficina', 'local', 'kiosko'] as const)('protege la ubicación guardada de un inmueble de tipo %s', async (tipo) => {
    const ubicacion = { sector: 'Av. Privada 123', latitud: -33.43, longitud: -70.61 };
    const slug = `${tipo}-providencia-1`;
    const otro = await crearPropiedad(datos({ tipo, slug, estado: 'PUBLICADA', ...ubicacion }));
    expect(await propiedadPorId(otro)).toMatchObject(ubicacion);
    const ficha = await propiedadPorSlug(slug);
    const [listada] = await propiedadesPublicadas();
    for (const propiedad of [ficha, listada]) {
      expect(propiedad).toMatchObject({ comuna: 'Providencia', sector: '' });
      expect(propiedad).not.toHaveProperty('latitud');
      expect(propiedad).not.toHaveProperty('longitud');
    }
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

// Los listados traen solo la portada, leída de las columnas desnormalizadas de
// `propiedades`, para no recorrer todas las fotos del inventario en cada
// render. Ver db/migrations/20261208_portada.sql.
describe('portada desnormalizada', () => {
  it('el listado trae una sola foto aunque la propiedad tenga varias', async () => {
    await cambiarEstado(id, 'PUBLICADA');
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(id, 'propiedades/1/200-b.png', 1);
    await agregarFoto(id, 'propiedades/1/300-c.png', 2);

    const [p] = await propiedadesPublicadas();
    expect(p.imagenes).toEqual(['/fotos/propiedades/1/100-a.png']);
  });

  it('la ficha sí trae la galería completa', async () => {
    await cambiarEstado(id, 'PUBLICADA');
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(id, 'propiedades/1/200-b.png', 1);

    const ficha = await propiedadPorSlug('departamento-providencia');
    expect(ficha!.imagenes).toEqual(['/fotos/propiedades/1/100-a.png', '/fotos/propiedades/1/200-b.png']);
  });

  it('fotosTotal cuenta todas, no las que vienen en el listado', async () => {
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(id, 'propiedades/1/200-b.png', 1);
    await agregarFoto(id, 'propiedades/1/300-c.png', 2);

    // El panel muestra este número; si contara imagenes.length diría 1.
    const [p] = await propiedadesDelPanel();
    expect(p.fotosTotal).toBe(3);
    expect(p.imagenes).toHaveLength(1);
  });

  it('sin fotos no hay imagenes y el conteo es cero', async () => {
    const [p] = await propiedadesDelPanel();
    expect(p.imagenes).toBeUndefined();
    expect(p.fotosTotal).toBe(0);
  });

  it('el alt de la portada viaja con ella', async () => {
    await env.DB.prepare('INSERT INTO propiedad_fotos (propiedad_id, clave, alt, orden) VALUES (?, ?, ?, ?)')
      .bind(id, 'propiedades/1/100-a.png', 'Living con ventanal', 0)
      .run();
    await recalcularPortada(id);

    const [p] = await propiedadesDelPanel();
    expect(p.altImagenes).toEqual(['Living con ventanal']);
  });

  it('recalcular tras borrar la portada asciende a la siguiente', async () => {
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(id, 'propiedades/1/200-b.png', 1);

    const primera = (await fotosDePropiedad(id))[0];
    await env.DB.prepare('DELETE FROM propiedad_fotos WHERE id = ?').bind(primera.id).run();
    await recalcularPortada(id);

    const [p] = await propiedadesDelPanel();
    expect(p.imagenes).toEqual(['/fotos/propiedades/1/200-b.png']);
    expect(p.fotosTotal).toBe(1);
  });

  it('recalcular tras reordenar cambia la portada', async () => {
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(id, 'propiedades/1/200-b.png', 1);

    const fotos = await fotosDePropiedad(id);
    // Se da vuelta el orden: la segunda pasa a ser la portada.
    await env.DB.prepare('UPDATE propiedad_fotos SET orden = ? WHERE id = ?').bind(1, fotos[0].id).run();
    await env.DB.prepare('UPDATE propiedad_fotos SET orden = ? WHERE id = ?').bind(0, fotos[1].id).run();
    await recalcularPortada(id);

    const [p] = await propiedadesDelPanel();
    expect(p.imagenes).toEqual(['/fotos/propiedades/1/200-b.png']);
  });

  it('borrar la última foto deja la portada vacía', async () => {
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await env.DB.prepare('DELETE FROM propiedad_fotos WHERE propiedad_id = ?').bind(id).run();
    await recalcularPortada(id);

    const [p] = await propiedadesDelPanel();
    expect(p.imagenes).toBeUndefined();
    expect(p.fotosTotal).toBe(0);
  });

  it('el recálculo de una propiedad no toca la portada de otra', async () => {
    const otra = await crearPropiedad(datos({ slug: 'casa-vecina' }));
    await agregarFoto(id, 'propiedades/1/100-a.png', 0);
    await agregarFoto(otra, 'propiedades/2/100-z.png', 0);

    await recalcularPortada(id);

    const porSlug = Object.fromEntries((await propiedadesDelPanel()).map((p) => [p.slug, p.imagenes]));
    expect(porSlug['casa-vecina']).toEqual(['/fotos/propiedades/2/100-z.png']);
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

describe('segmentos: proyectos de inversión, retail y comercial', () => {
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
    await crearPropiedad(datos({ slug: 'local-c', condicion: 'comercial', tipo: 'local', estado: 'PUBLICADA' }));
    await crearPropiedad(datos({ slug: 'proyecto-borrador', condicion: 'nuevo' }));

    expect((await propiedadesPublicadas('nuevo')).map((p) => p.slug)).toEqual(['proyecto-a']);
    expect((await propiedadesPublicadas('usado')).map((p) => p.slug)).toEqual(['usada-b']);
    expect((await propiedadesPublicadas('comercial')).map((p) => p.slug)).toEqual(['local-c']);
    expect(await propiedadesPublicadas()).toHaveLength(3);
  });

  it('el directorio de oficinas incluye las publicadas y activas de cualquier segmento', async () => {
    await crearPropiedad(datos({ slug: 'oficina-retail', tipo: 'oficina', condicion: 'usado', estado: 'PUBLICADA' }));
    await crearPropiedad(datos({ slug: 'oficina-comercial', tipo: 'oficina', condicion: 'comercial', estado: 'PUBLICADA' }));
    await crearPropiedad(datos({ slug: 'oficina-borrador', tipo: 'oficina' }));
    await crearPropiedad(datos({ slug: 'casa-publicada', tipo: 'casa', estado: 'PUBLICADA' }));
    const inactiva = await crearPropiedad(datos({ slug: 'oficina-de-baja', tipo: 'oficina', estado: 'PUBLICADA' }));
    await env.DB.prepare("UPDATE propiedades SET baja_en = datetime('now') WHERE id = ?").bind(inactiva).run();

    expect((await propiedadesPublicadas(undefined, 'oficina')).map((p) => p.slug)).toEqual(['oficina-comercial', 'oficina-retail']);
    expect((await propiedadesPublicadas('comercial', 'oficina')).map((p) => p.slug)).toEqual(['oficina-comercial']);
  });

  it('guarda los tipos comerciales, que antes el CHECK de la tabla rechazaba', async () => {
    const local = await crearPropiedad(datos({ slug: 'local-santiago', tipo: 'local', condicion: 'comercial' }));
    expect(await propiedadPorId(local)).toMatchObject({ tipo: 'local', condicion: 'comercial' });

    const kiosko = await crearPropiedad(datos({ slug: 'kiosko-chillan', tipo: 'kiosko', condicion: 'comercial' }));
    expect(await propiedadPorId(kiosko)).toMatchObject({ tipo: 'kiosko', condicion: 'comercial' });
  });

  it('una comercial no se cuela en las otras dos líneas', async () => {
    await crearPropiedad(datos({ slug: 'oficina-merced', tipo: 'oficina', condicion: 'comercial', estado: 'PUBLICADA' }));

    expect(await propiedadesPublicadas('nuevo')).toHaveLength(0);
    expect(await propiedadesPublicadas('usado')).toHaveLength(0);
    expect(await propiedadesPublicadas('comercial')).toHaveLength(1);
  });

  it('la vitrina de la portada pone primero las destacadas y corta en tres', async () => {
    const lista = [
      { slug: 'n1', condicion: 'nuevo', destacada: false, tipo: 'departamento', publicada: '2026-03-01' },
      { slug: 'u1', condicion: 'usado', destacada: true, tipo: 'departamento', publicada: '2026-01-01' },
      { slug: 'n2', condicion: 'nuevo', destacada: true, tipo: 'departamento', publicada: '2025-01-01' },
      { slug: 'n3', condicion: 'nuevo', destacada: false, tipo: 'departamento', publicada: '2026-02-01' },
      { slug: 'n4', condicion: 'nuevo', destacada: false, tipo: 'departamento', publicada: '2026-01-15' },
      { slug: 'c1', condicion: 'comercial', destacada: false, tipo: 'local', publicada: '2026-01-01' },
    ] as Parameters<typeof vitrina>[0];

    expect(vitrina(lista, 'nuevo').map((p) => p.slug)).toEqual(['n2', 'n1', 'n3']);
    expect(vitrina(lista, 'usado').map((p) => p.slug)).toEqual(['u1']);
    expect(vitrina(lista, 'comercial').map((p) => p.slug)).toEqual(['c1']);
  });

  it('la vitrina deja los kioskos para el final, igual que el listado', async () => {
    const lista = [
      { slug: 'kiosko', condicion: 'comercial', destacada: false, tipo: 'kiosko', publicada: '2026-12-01' },
      { slug: 'local', condicion: 'comercial', destacada: false, tipo: 'local', publicada: '2026-01-01' },
    ] as Parameters<typeof vitrina>[0];

    expect(vitrina(lista, 'comercial').map((p) => p.slug)).toEqual(['local', 'kiosko']);
  });
});

describe('sugeridas para el correo de confirmación', () => {
  // La propiedad de `beforeEach` es un departamento en venta en Providencia,
  // en BORRADOR. Acá se publican las que tienen que aparecer.
  const publicar = (p: Partial<DatosPropiedad>) => crearPropiedad(datos({ estado: 'PUBLICADA', ...p }));

  const referencia = { id: 0, comuna: 'Providencia', condicion: 'usado', tipo: 'departamento', operacion: 'venta' } as const;

  it('trae las de la misma comuna y operación, sin la consultada', async () => {
    const consultada = await publicar({ slug: 'consultada' });
    await publicar({ slug: 'vecina' });

    const sugeridas = await sugeridasParaCorreo({ ...referencia, id: consultada });

    expect(sugeridas.map((p) => p.slug)).toEqual(['vecina']);
  });

  it('deja fuera la otra operación, los borradores y las dadas de baja', async () => {
    await publicar({ slug: 'arriendo', operacion: 'arriendo' });
    await crearPropiedad(datos({ slug: 'borrador' }));
    const baja = await publicar({ slug: 'de-baja' });
    await darDeBaja(baja);
    await publicar({ slug: 'vecina' });

    expect((await sugeridasParaCorreo(referencia)).map((p) => p.slug)).toEqual(['vecina']);
  });

  it('prefiere la comuna de la consultada antes que su misma línea', async () => {
    await publicar({ slug: 'otra-comuna', comuna: 'Ñuñoa' });
    await publicar({ slug: 'misma-comuna' });

    expect((await sugeridasParaCorreo(referencia)).map((p) => p.slug)).toEqual(['misma-comuna', 'otra-comuna']);
  });

  it('pone primero las que tienen foto y corta en tres', async () => {
    for (const slug of ['sin-foto-1', 'sin-foto-2', 'sin-foto-3']) await publicar({ slug });
    const conFoto = await publicar({ slug: 'con-foto' });
    await agregarFoto(conFoto, 'propiedades/9/foto.jpg', 0);

    const sugeridas = await sugeridasParaCorreo(referencia);

    expect(sugeridas).toHaveLength(3);
    expect(sugeridas[0].slug).toBe('con-foto');
    expect(sugeridas[0].imagenes).toEqual(['/fotos/propiedades/9/foto.jpg']);
  });

  it('sin propiedad consultada manda las destacadas', async () => {
    await publicar({ slug: 'corriente' });
    await publicar({ slug: 'destacada', destacada: true });

    expect((await sugeridasParaCorreo(null)).map((p) => p.slug)).toEqual(['destacada']);
  });
});
