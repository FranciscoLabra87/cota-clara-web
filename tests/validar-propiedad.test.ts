import { describe, expect, it } from 'vitest';
import { condiciones, segmentos, tipos } from '@/data/properties';
import { validarPropiedad } from '@/lib/validar-propiedad';

// Lo mínimo que el formulario del panel tiene que mandar para que pase.
const base = () => ({
  tipo: 'departamento',
  operacion: 'venta',
  comuna: 'Providencia',
  precioMoneda: 'UF',
  precioValor: '7890',
  publicada: '2026-11-12',
  resumen: 'Luminoso, con terraza y vista despejada.',
  dormitorios: '3',
  banos: '2',
  estacionamientos: '1',
  bodegas: '1',
  superficieUtil: '96',
  superficieTotal: '104',
  anio: '2016',
});

const datosDe = (body: Record<string, unknown>) => {
  const r = validarPropiedad(body);
  if (!r.ok) throw new Error(`esperaba que pasara: ${r.error}`);
  return r.datos;
};

const errorDe = (body: Record<string, unknown>) => {
  const r = validarPropiedad(body);
  if (r.ok) throw new Error('esperaba que fallara');
  return r.error;
};

describe('lo que acepta', () => {
  it('pasa con lo mínimo y rellena lo demás', () => {
    const datos = datosDe(base());
    expect(datos.estado).toBe('BORRADOR');
    expect(datos.ilustracionTono).toBe('dia');
    // Sin semilla queda en 0, no en el 1 que pone la base: el formulario
    // siempre manda una, y el dibujo sale igual con cualquier número.
    expect(datos.ilustracionSeed).toBe(0);
    expect(datos.destacada).toBe(false);
    expect(datos.terreno).toBeNull();
    expect(datos.etiquetas).toEqual([]);
  });

  it('arma el enlace con el tipo, la comuna y el sector cuando no viene', () => {
    expect(datosDe({ ...base(), sector: 'Pedro de Valdivia' }).slug).toBe('departamento-providencia-pedro-de-valdivia');
  });

  it('limpia el enlace que escriben a mano', () => {
    expect(datosDe({ ...base(), slug: '  Casa Ñuñoa / Plaza!!  ' }).slug).toBe('casa-nunoa-plaza');
  });

  it('parte la descripción en párrafos por línea en blanco y descarta los vacíos', () => {
    const datos = datosDe({ ...base(), descripcion: 'Primer párrafo.\n\n  \nSegundo párrafo.' });
    expect(datos.descripcion).toEqual(['Primer párrafo.', 'Segundo párrafo.']);
  });

  it('respeta los saltos de línea dentro de un párrafo', () => {
    const datos = datosDe({ ...base(), descripcion: ['Casa en La Reina\nDormitorios: 4\nBaños: 3'] });
    expect(datos.descripcion).toEqual(['Casa en La Reina\nDormitorios: 4\nBaños: 3']);
  });

  it('acepta la lista ya partida en arreglo', () => {
    expect(datosDe({ ...base(), caracteristicas: ['Piso flotante', '  Cocina equipada  '] }).caracteristicas).toEqual([
      'Piso flotante',
      'Cocina equipada',
    ]);
  });

  it('marca destacada con lo que mandan el formulario y el JSON', () => {
    expect(datosDe({ ...base(), destacada: 'on' }).destacada).toBe(true);
    expect(datosDe({ ...base(), destacada: true }).destacada).toBe(true);
    expect(datosDe({ ...base(), destacada: 'true' }).destacada).toBe(true);
    expect(datosDe({ ...base(), destacada: 'no' }).destacada).toBe(false);
  });

  it('deja vacíos terreno, piso y gastos comunes', () => {
    const datos = datosDe({ ...base(), terreno: '', piso: '   ', gastosComunes: null });
    expect([datos.terreno, datos.piso, datos.gastosComunes]).toEqual([null, null, null]);
  });

  it('acepta coordenadas decimales para ubicar el pin', () => {
    const datos = datosDe({ ...base(), estado: 'PUBLICADA', latitud: '-33.42906250', longitud: '-70.60802330' });
    expect([datos.latitud, datos.longitud]).toEqual([-33.4290625, -70.6080233]);
  });

  it('conserva precios UF con hasta dos decimales, escritos con punto o coma', () => {
    expect(datosDe({ ...base(), precioValor: '8.17' }).precioValor).toBe(8.17);
    expect(datosDe({ ...base(), precioValor: '8,17' }).precioValor).toBe(8.17);
  });
});

describe('lo que corta', () => {
  it('no deja pasar textos más largos que la columna', () => {
    const datos = datosDe({ ...base(), titulo: 'c'.repeat(300), resumen: 'a'.repeat(500), comuna: 'b'.repeat(200) });
    expect(datos.titulo).toHaveLength(160);
    expect(datos.resumen).toHaveLength(300);
    expect(datos.comuna).toHaveLength(60);
  });

  it('corta las listas al máximo de elementos', () => {
    const muchas = Array.from({ length: 20 }, (_, i) => `Etiqueta ${i}`);
    expect(datosDe({ ...base(), etiquetas: muchas }).etiquetas).toHaveLength(8);
  });
});

describe('lo que rechaza', () => {
  it('pide tipo, operación, comuna, moneda y precio', () => {
    expect(errorDe({ ...base(), tipo: 'bodega' })).toMatch(/tipo/i);
    expect(errorDe({ ...base(), operacion: 'permuta' })).toMatch(/venta o arriendo/i);
    expect(errorDe({ ...base(), comuna: '   ' })).toMatch(/comuna/i);
    expect(errorDe({ ...base(), precioMoneda: 'USD' })).toMatch(/moneda/i);
  });

  it('rechaza precios que no sirven', () => {
    for (const precio of ['0', '-100', 'mucho', '', '9999999999']) {
      expect(errorDe({ ...base(), precioValor: precio })).toMatch(/precio/i);
    }
  });

  it('limita UF a centésimas y mantiene los precios CLP enteros', () => {
    expect(errorDe({ ...base(), precioValor: '8.175' })).toMatch(/precio/i);
    expect(errorDe({ ...base(), precioMoneda: 'CLP', precioValor: '750000.50' })).toMatch(/precio/i);
    expect(datosDe({ ...base(), precioMoneda: 'CLP', precioValor: '750000' }).precioValor).toBe(750000);
  });

  it('exige la fecha como AAAA-MM-DD', () => {
    for (const fecha of ['12-11-2026', '2026/11/12', '2026-13-40', 'hoy', '']) {
      expect(errorDe({ ...base(), publicada: fecha })).toMatch(/AAAA-MM-DD/);
    }
  });

  it('exige que los números sean números', () => {
    expect(errorDe({ ...base(), dormitorios: 'tres' })).toMatch(/dormitorios/);
    expect(errorDe({ ...base(), superficieUtil: '-5' })).toMatch(/superficieUtil/);
    expect(errorDe({ ...base(), terreno: 'grande' })).toMatch(/terreno, piso o gastos comunes/);
  });

  it('exige el resumen, que es lo que se ve en la tarjeta', () => {
    expect(errorDe({ ...base(), resumen: '   ' })).toMatch(/resumen/i);
  });

  it('rechaza estados y tonos inventados', () => {
    expect(errorDe({ ...base(), estado: 'ARCHIVADA' })).toMatch(/estado/i);
    expect(errorDe({ ...base(), ilustracionTono: 'noche' })).toMatch(/tono/i);
  });

  it('no deja un enlace vacío', () => {
    expect(errorDe({ ...base(), slug: '!!!', comuna: '¿?', sector: '' })).toMatch(/enlace/i);
  });

  it('publica sin coordenadas, pero exige las dos juntas y valida sus rangos', () => {
    expect(datosDe({ ...base(), estado: 'PUBLICADA' }).latitud).toBeNull();
    expect(errorDe({ ...base(), latitud: '-33.4' })).toMatch(/ambas vacías/i);
    expect(errorDe({ ...base(), latitud: '-91', longitud: '-70.6' })).toMatch(/válidas/i);
    expect(errorDe({ ...base(), latitud: '-33.4', longitud: '-181' })).toMatch(/válidas/i);
    expect(errorDe({ ...base(), latitud: 'NaN', longitud: '-70.6' })).toMatch(/válidas/i);
  });
});

describe('dimensiones del terreno', () => {
  it('son opcionales: sin ellas la ficha pasa igual', () => {
    const datos = datosDe(base());
    expect([datos.frente, datos.fondo]).toEqual([null, null]);
    expect([datosDe({ ...base(), frente: '', fondo: '   ' }).frente, datosDe({ ...base(), frente: null }).frente]).toEqual([null, null]);
  });

  it('acepta decimales, con punto o con coma', () => {
    const datos = datosDe({ ...base(), frente: '12.5', fondo: '30,25' });
    expect([datos.frente, datos.fondo]).toEqual([12.5, 30.25]);
  });

  it('guarda hasta el centímetro', () => {
    expect(datosDe({ ...base(), frente: '12.3456' }).frente).toBe(12.35);
  });

  it('se puede dar una sola de las dos', () => {
    const datos = datosDe({ ...base(), frente: 15 });
    expect([datos.frente, datos.fondo]).toEqual([15, null]);
  });

  it('rechaza el cero, los negativos, lo que no es número y lo absurdo', () => {
    for (const malo of ['0', '-5', 'doce', '1e9', '99999']) {
      expect(errorDe({ ...base(), frente: malo })).toMatch(/frente y el fondo/i);
      expect(errorDe({ ...base(), fondo: malo })).toMatch(/frente y el fondo/i);
    }
    expect(errorDe({ ...base(), frente: ['12'] })).toMatch(/frente y el fondo/i);
  });
});

describe('descripción larga', () => {
  it('rechaza un párrafo de más de 2.000 caracteres en vez de cortarlo', () => {
    expect(errorDe({ ...base(), descripcion: ['a'.repeat(2001)] })).toMatch(/2\.000 caracteres/);
    expect(datosDe({ ...base(), descripcion: ['a'.repeat(2000)] }).descripcion[0]).toHaveLength(2000);
  });

  it('rechaza más de 40 párrafos en vez de botar los que sobran', () => {
    const muchos = Array.from({ length: 41 }, (_, i) => `Párrafo ${i}`);
    expect(errorDe({ ...base(), descripcion: muchos })).toMatch(/40 párrafos/);
    expect(datosDe({ ...base(), descripcion: muchos.slice(0, 40) }).descripcion).toHaveLength(40);
  });
});

describe('segmento', () => {
  it('sin indicarlo queda como usado (Retail)', () => {
    expect(datosDe(base()).condicion).toBe('usado');
  });

  it('acepta las tres líneas', () => {
    expect(datosDe({ ...base(), condicion: 'nuevo' }).condicion).toBe('nuevo');
    expect(datosDe({ ...base(), condicion: 'usado' }).condicion).toBe('usado');
    expect(datosDe({ ...base(), condicion: 'comercial' }).condicion).toBe('comercial');
  });

  it('rechaza cualquier otro valor', () => {
    expect(errorDe({ ...base(), condicion: 'remate' })).toMatch(/proyecto de inversión/i);
  });

  it('cada línea tiene su página y sus textos', () => {
    for (const c of condiciones) {
      const s = segmentos[c];
      expect(s.href.startsWith('/')).toBe(true);
      expect(s.label.length).toBeGreaterThan(0);
      expect(s.lead.length).toBeGreaterThan(0);
      expect(s.eyebrow.length).toBeGreaterThan(0);
      expect(s.verTodos.length).toBeGreaterThan(0);
    }
    expect(new Set(condiciones.map((c) => segmentos[c].href)).size).toBe(condiciones.length);
  });
});

describe('tipos de propiedad', () => {
  it('acepta los tipos comerciales', () => {
    expect(datosDe({ ...base(), tipo: 'local' }).tipo).toBe('local');
    expect(datosDe({ ...base(), tipo: 'kiosko' }).tipo).toBe('kiosko');
  });

  it('el selector del panel ofrece exactamente los tipos que la validación acepta', () => {
    for (const t of tipos) {
      expect(datosDe({ ...base(), tipo: t.value }).tipo).toBe(t.value);
    }
    expect(errorDe({ ...base(), tipo: 'cueva' })).toMatch(/tipo/i);
  });
});
