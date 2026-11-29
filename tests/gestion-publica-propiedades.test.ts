import { describe, expect, it } from 'vitest';
import { prepararMuestraPublicaPropiedades, validarFichaPublicaPropiedades } from '@/lib/gestion/publica-propiedades';

const contexto = { corredora: 'corredora-demo', agente: 'agente-demo', region: 'Metropolitana de Santiago' };
const ficha = {
  id: 17,
  codigo: 'PRUEBA-17',
  titulo: 'Departamento de muestra',
  descripcion: 'Ficha sintética para verificar la estructura de publicación y su validación.',
  comuna: 'Providencia',
  operacion: 'arriendo',
  tipo: 'departamento',
  precio: { moneda: 'CLP', valor: 700000 },
  gastosComunes: 0,
  fotos: ['https://media.example/portada.jpeg', 'https://media.example/interior.webp'],
} as const;

describe('contrato público de Publica Propiedades con datos sintéticos', () => {
  it('prepara el PUT versionado, preserva cero y limita ubicación y fotos a campos anunciables', () => {
    const entrada = { ...ficha, calle: 'Calle privada', latitud: -33, propietario: 'Dato privado' };
    const muestra = prepararMuestraPublicaPropiedades(entrada, contexto);
    expect(muestra.ok).toBe(true);
    if (!muestra.ok) return;
    expect(muestra.version).toBe('2026-09-17');
    expect(muestra.metodo).toBe('PUT');
    expect(muestra.recurso).toBe('/listings/cota-clara-17');
    expect(muestra.datos).toEqual({
      publisher_external_id: 'corredora-demo',
      agent_external_id: 'agente-demo',
      code: 'PRUEBA-17',
      operation: 'rent',
      property_type: 'apartment',
      title: 'Departamento de muestra',
      description: ficha.descripcion,
      price: { amount: 700000, currency: 'CLP' },
      common_expenses_clp: 0,
      location: { region: 'Metropolitana de Santiago', commune: 'Providencia', show_exact_address: false },
      photos: [{ url: 'https://media.example/portada.jpeg' }, { url: 'https://media.example/interior.webp' }],
    });
    expect(prepararMuestraPublicaPropiedades(entrada, contexto)).toEqual(muestra);
  });

  it('mantiene el identificador al cambiar el precio y no convierte UF a CLP', () => {
    const venta = prepararMuestraPublicaPropiedades({
      ...ficha, operacion: 'venta', precio: { valor: 2450.5, moneda: 'UF' }, gastosComunes: null,
    }, contexto);
    expect(venta.ok).toBe(true);
    if (!venta.ok) return;
    expect(venta.recurso).toBe('/listings/cota-clara-17');
    expect(venta.datos.price).toEqual({ amount: 2450.5, currency: 'UF' });
    expect(venta.datos).not.toHaveProperty('common_expenses_clp');
  });

  it('exige gastos comunes al arrendar departamentos u oficinas y acepta dato desconocido en casas', () => {
    for (const tipo of ['departamento', 'oficina'] as const) {
      expect(validarFichaPublicaPropiedades({ ...ficha, tipo, gastosComunes: null }).errores.join()).toContain('gastos comunes');
    }
    expect(validarFichaPublicaPropiedades({ ...ficha, tipo: 'casa', gastosComunes: null }).errores).toEqual([]);
  });

  it('valida extremos de título, descripción y rango de fotos, y mantiene recomendaciones separadas', () => {
    const extremos = validarFichaPublicaPropiedades({ ...ficha, titulo: 'breve', descripcion: 'x'.repeat(8001), fotos: Array(26).fill(null) });
    expect(extremos.errores).toHaveLength(3);
    expect(extremos.recomendaciones).toEqual([]);
    expect(validarFichaPublicaPropiedades(ficha)).toEqual({
      errores: [],
      recomendaciones: [
        'El portal recomienda una descripción de al menos 200 caracteres.',
        'El portal recomienda al menos 12 fotos.',
      ],
    });
  });

  it('rechaza valores no finitos, dimensiones fuera de contrato y configuración incompleta', () => {
    const muestra = prepararMuestraPublicaPropiedades({
      ...ficha, precio: { valor: Infinity, moneda: 'CLP' },
      superficieConstruida: 100_000, dormitorios: 51, fotos: [],
    }, { ...contexto, region: ' ' });
    expect(muestra.ok).toBe(false);
    if (muestra.ok) return;
    expect(muestra.errores).toHaveLength(5);
  });

  it('rechaza teléfonos, correo y referencias a fotos fuera del dominio sintético', () => {
    const muestra = prepararMuestraPublicaPropiedades({
      ...ficha, descripcion: `${ficha.descripcion} +56 9 5555 1234 titular@correo.example`,
      fotos: ['https://catalogo.invalid/privada.jpg'],
    }, contexto);
    expect(muestra).toMatchObject({
      ok: false,
      errores: ['Usa fotos HTTPS de prueba en dominio .example, en JPEG, PNG o WebP.', 'Retira los datos de contacto de la muestra de prueba.'],
    });
  });
});
