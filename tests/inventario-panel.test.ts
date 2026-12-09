import { describe, expect, it } from 'vitest';
import {
  comunasEnVista,
  contarLineas,
  contarTipos,
  contarVistas,
  filtrarInventario,
  filtrosInventarioAUrl,
  filtrosInventarioDesdeUrl,
  filtrosInventarioVacios,
  hayFiltrosInventario,
  pendientesDe,
} from '@/lib/inventario-panel';
import type { PropiedadAdmin } from '@/lib/propiedades';

// Lo justo para el tablero; el resto de los campos no se mira.
function prop(id: number, cambios: Partial<PropiedadAdmin> = {}): PropiedadAdmin {
  return {
    id,
    slug: `prop-${id}`,
    tipo: 'departamento',
    operacion: 'venta',
    condicion: 'usado',
    comuna: 'Providencia',
    sector: '',
    latitud: -33.43,
    longitud: -70.61,
    precio: { valor: 5000, moneda: 'UF' },
    estado: 'PUBLICADA',
    bajaEn: null,
    fotosTotal: 3,
    destacada: false,
    ...cambios,
  } as PropiedadAdmin;
}

const inventario = [
  prop(1, { dormitorios: 3, banos: 2 }),
  prop(2, { estado: 'BORRADOR', latitud: undefined, longitud: undefined, comuna: 'La Florida', operacion: 'arriendo' }),
  prop(3, { tipo: 'oficina', condicion: 'comercial', latitud: undefined, longitud: undefined, comuna: 'Las Condes', operacion: 'arriendo' }),
  prop(4, { estado: 'BORRADOR', bajaEn: '2026-12-01 10:00:00', fotosTotal: 0 }),
  prop(5, { condicion: 'nuevo', fotosTotal: 0, titulo: 'Eco Estación', destacada: true }),
];

const ids = (lista: PropiedadAdmin[]) => lista.map((p) => p.id);

describe('lo que le falta a un aviso', () => {
  it('marca la falta de fotos y de ubicación', () => {
    expect(pendientesDe(prop(1))).toEqual([]);
    expect(pendientesDe(prop(1, { fotosTotal: 0, latitud: undefined, longitud: undefined }))).toEqual(['fotos', 'ubicacion']);
  });

  it('no le pide ubicación a una oficina, un local o un kiosko, que nunca salen en el mapa', () => {
    for (const tipo of ['oficina', 'local', 'kiosko'] as const) {
      expect(pendientesDe(prop(1, { tipo, latitud: undefined, longitud: undefined }))).toEqual([]);
    }
  });
});

describe('las vistas del tablero', () => {
  it('cuenta cada vista sin mezclar las dadas de baja con las activas', () => {
    expect(contarVistas(inventario)).toEqual({ activas: 4, publicadas: 3, borradores: 1, completar: 2, bajas: 1 });
  });

  it('cuenta las líneas dentro de la vista elegida', () => {
    expect(contarLineas(inventario, 'activas')).toEqual({ nuevo: 1, usado: 2, comercial: 1 });
    expect(contarLineas(inventario, 'bajas')).toEqual({ nuevo: 0, usado: 1, comercial: 0 });
  });

  it('filtra por vista, línea y operación, de la más nueva a la más vieja', () => {
    expect(ids(filtrarInventario(inventario, filtrosInventarioVacios))).toEqual([5, 3, 2, 1]);
    expect(ids(filtrarInventario(inventario, { ...filtrosInventarioVacios, vista: 'bajas' }))).toEqual([4]);
    expect(ids(filtrarInventario(inventario, { ...filtrosInventarioVacios, vista: 'completar' }))).toEqual([5, 2]);
    expect(ids(filtrarInventario(inventario, { ...filtrosInventarioVacios, linea: 'comercial' }))).toEqual([3]);
    expect(ids(filtrarInventario(inventario, { ...filtrosInventarioVacios, operacion: 'arriendo' }))).toEqual([3, 2]);
  });

  it('filtra por tipo, comuna y destacadas', () => {
    const filtrar = (cambio: Partial<typeof filtrosInventarioVacios>) => ids(filtrarInventario(inventario, { ...filtrosInventarioVacios, ...cambio }));
    expect(filtrar({ tipo: 'oficina' })).toEqual([3]);
    expect(filtrar({ tipo: 'casa' })).toEqual([]);
    expect(filtrar({ comuna: 'Providencia' })).toEqual([5, 1]);
    expect(filtrar({ comuna: 'la florida' })).toEqual([2]);
    expect(filtrar({ destacadas: true })).toEqual([5]);
    expect(filtrar({ comuna: 'Providencia', destacadas: true })).toEqual([5]);
  });

  it('dormitorios y baños son mínimos, y en un proyecto cuentan sus tipologías', () => {
    const conMedidas = [
      prop(1, { dormitorios: 1, banos: 1 }),
      prop(2, { dormitorios: 3, banos: 2 }),
      prop(3, { dormitorios: 4, banos: 3 }),
      prop(4, {
        condicion: 'nuevo',
        dormitorios: 0,
        banos: 0,
        stock: { total: 10, disponibles: 4, desdeUF: 3000, dormitoriosMin: 1, dormitoriosMax: 3, banosMax: 2, superficieMin: 40, superficieMax: 80 },
      }),
    ];
    const filtrar = (cambio: Partial<typeof filtrosInventarioVacios>) =>
      ids(filtrarInventario(conMedidas, { ...filtrosInventarioVacios, ...cambio }));
    expect(filtrar({ dormitorios: '3' })).toEqual([4, 3, 2]);
    expect(filtrar({ banos: '3' })).toEqual([3]);
    expect(filtrar({ dormitorios: '2', banos: '2' })).toEqual([4, 3, 2]);
    expect(filtrar({ dormitorios: '4' })).toEqual([3]);
  });

  it('cuenta tipos y comunas dentro de la vista', () => {
    expect(contarTipos(inventario, 'activas')).toEqual({ departamento: 3, casa: 0, oficina: 1, local: 0, kiosko: 0 });
    expect(comunasEnVista(inventario, 'activas')).toEqual([
      { comuna: 'La Florida', cuenta: 1 },
      { comuna: 'Las Condes', cuenta: 1 },
      { comuna: 'Providencia', cuenta: 2 },
    ]);
    expect(comunasEnVista(inventario, 'bajas')).toEqual([{ comuna: 'Providencia', cuenta: 1 }]);
  });

  it('busca por título, comuna o id, sin importar tildes ni mayúsculas', () => {
    const buscar = (q: string) => ids(filtrarInventario(inventario, { ...filtrosInventarioVacios, q }));
    expect(buscar('eco estacion')).toEqual([5]);
    expect(buscar('FLORIDA')).toEqual([2]);
    expect(buscar('#3')).toEqual([3]);
    expect(buscar('2')).toEqual([2]);
    expect(buscar('oficina las condes')).toEqual([3]);
  });

  it('ordena por visitas de la semana y por comuna', () => {
    const visitas = { 1: { total: 50, semana: 2 }, 2: { total: 10, semana: 9 }, 3: { total: 80, semana: 2 } };
    expect(ids(filtrarInventario(inventario, { ...filtrosInventarioVacios, orden: 'visitas' }, visitas))).toEqual([2, 3, 1, 5]);
    expect(ids(filtrarInventario(inventario, { ...filtrosInventarioVacios, orden: 'comuna' }))).toEqual([2, 3, 1, 5]);
  });
});

describe('los filtros en la URL', () => {
  it('lee lo válido y descarta lo demás', () => {
    expect(
      filtrosInventarioDesdeUrl({
        vista: 'bajas',
        linea: 'comercial',
        operacion: 'arriendo',
        tipo: 'kiosko',
        comuna: ' Chillán ',
        dormitorios: '2',
        banos: '1',
        destacadas: '1',
        q: 'kiosko',
        orden: 'visitas',
      }),
    ).toEqual({
      vista: 'bajas',
      linea: 'comercial',
      operacion: 'arriendo',
      tipo: 'kiosko',
      comuna: 'Chillán',
      dormitorios: '2',
      banos: '1',
      destacadas: true,
      q: 'kiosko',
      orden: 'visitas',
    });
    expect(
      filtrosInventarioDesdeUrl({
        vista: 'todas',
        linea: 'bodega',
        operacion: 'permuta',
        tipo: 'castillo',
        dormitorios: '9',
        banos: 'dos',
        destacadas: 'si',
        orden: 'precio',
      }),
    ).toEqual(filtrosInventarioVacios);
    expect(filtrosInventarioDesdeUrl({ vista: ['publicadas', 'bajas'] }).vista).toBe('publicadas');
  });

  it('escribe solo lo que no es el valor por defecto y vuelve a leerse igual', () => {
    expect(filtrosInventarioAUrl(filtrosInventarioVacios)).toBe('');
    const filtros = { ...filtrosInventarioVacios, vista: 'borradores' as const, linea: 'comercial' as const, q: 'las condes' };
    const query = filtrosInventarioAUrl(filtros);
    expect(query).toBe('vista=borradores&linea=comercial&q=las+condes');
    expect(filtrosInventarioDesdeUrl(Object.fromEntries(new URLSearchParams(query)))).toEqual(filtros);

    const otros = { ...filtrosInventarioVacios, tipo: 'oficina' as const, comuna: 'Las Condes', dormitorios: '2', banos: '1', destacadas: true };
    const otraQuery = filtrosInventarioAUrl(otros);
    expect(otraQuery).toBe('tipo=oficina&comuna=Las+Condes&dormitorios=2&banos=1&destacadas=1');
    expect(filtrosInventarioDesdeUrl(Object.fromEntries(new URLSearchParams(otraQuery)))).toEqual(otros);
  });

  it('la vista no cuenta como filtro', () => {
    expect(hayFiltrosInventario({ ...filtrosInventarioVacios, vista: 'bajas' })).toBe(false);
    expect(hayFiltrosInventario({ ...filtrosInventarioVacios, destacadas: true })).toBe(true);
    expect(hayFiltrosInventario({ ...filtrosInventarioVacios, comuna: 'Ñuñoa' })).toBe(true);
  });
});
