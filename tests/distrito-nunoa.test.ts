import { describe, expect, it } from 'vitest';
import type { Propiedad } from '@/data/properties';
import { bloquesDistrito, esDelDistrito } from '@/lib/distrito-nunoa';

const propiedad = (p: Partial<Propiedad> & { slug: string }): Propiedad => ({
  tipo: 'departamento',
  operacion: 'arriendo',
  condicion: 'usado',
  comuna: 'Ñuñoa',
  sector: '',
  precio: { valor: 500000, moneda: 'CLP', periodo: 'mes' },
  dormitorios: 1,
  banos: 1,
  estacionamientos: 0,
  bodegas: 0,
  superficieUtil: 40,
  superficieTotal: 40,
  orientacion: '',
  anio: 2024,
  etiquetas: [],
  resumen: '',
  descripcion: [],
  caracteristicas: [],
  destacada: false,
  publicada: '2026-12-01',
  ilustracion: { seed: 1, tono: 'dia' },
  ...p,
});

const slugs = (lista: Propiedad[]) => lista.map((p) => p.slug).sort();

describe('Distrito Ñuñoa', () => {
  it('reconoce la comuna con o sin tilde y en cualquier caja', () => {
    expect(esDelDistrito(propiedad({ slug: 'a', comuna: 'Ñuñoa' }))).toBe(true);
    expect(esDelDistrito(propiedad({ slug: 'b', comuna: 'nunoa ' }))).toBe(true);
    expect(esDelDistrito(propiedad({ slug: 'c', comuna: 'Providencia' }))).toBe(false);
  });

  it('separa por línea, deja fuera las otras comunas y no repite una oficina', () => {
    const bloques = bloquesDistrito([
      propiedad({ slug: 'proyecto', condicion: 'nuevo', operacion: 'venta' }),
      propiedad({ slug: 'arriendo' }),
      propiedad({ slug: 'oficina-en-retail', tipo: 'oficina' }),
      propiedad({ slug: 'local', tipo: 'local', condicion: 'comercial' }),
      propiedad({ slug: 'otra-comuna', comuna: 'Providencia' }),
    ]);

    expect(bloques.map((b) => b.clave)).toEqual(['proyectos', 'retail', 'oficinas']);
    expect(slugs(bloques[0].propiedades)).toEqual(['proyecto']);
    expect(slugs(bloques[1].propiedades)).toEqual(['arriendo']);
    expect(slugs(bloques[2].propiedades)).toEqual(['local', 'oficina-en-retail']);
  });

  it('enlaza cada línea a su listado filtrado por la comuna', () => {
    const [proyectos] = bloquesDistrito([]);
    expect(proyectos.verTodos.href).toBe('/proyectos-de-inversion?comuna=%C3%91u%C3%B1oa');
  });
});
