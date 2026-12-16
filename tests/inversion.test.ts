import { describe, expect, it } from 'vitest';
import { numerosInversion } from '@/lib/inversion';
import { CREDITO_REFERENCIAL } from '@/lib/ficha-comercial-contenido';
import { extrasDe } from '@/data/extras-proyectos';

describe('numerosInversion', () => {
  it('calcula el pie y el dividendo con los supuestos del simulador', () => {
    const n = numerosInversion(1868)!;
    expect(n.porcentajePie).toBe(CREDITO_REFERENCIAL.pie);
    expect(n.pie).toBeCloseTo(373.6, 6);
    // 1.494,4 UF a 25 años con tasa 4,1 % anual.
    expect(n.dividendo).toBeCloseTo(7.97, 2);
    expect(n.arriendo).toBeUndefined();
    expect(n.rentabilidadBruta).toBeUndefined();
  });

  it('con el arriendo suma la rentabilidad bruta anual', () => {
    const n = numerosInversion(2000, 10)!;
    expect(n.arriendo).toBe(10);
    expect(n.rentabilidadBruta).toBeCloseTo(6, 6);
  });

  it('ignora un arriendo vacío o inválido', () => {
    expect(numerosInversion(2000, 0)!.rentabilidadBruta).toBeUndefined();
    expect(numerosInversion(2000, Number.NaN)!.rentabilidadBruta).toBeUndefined();
  });

  it('sin precio no hay números', () => {
    expect(numerosInversion(0)).toBeNull();
    expect(numerosInversion(-5)).toBeNull();
    expect(numerosInversion(Number.NaN)).toBeNull();
  });
});

describe('extrasDe', () => {
  it('trae los extras de Eco Estación con enlaces seguros', () => {
    const e = extrasDe('201760-proyecto-eco-estacion')!;
    expect(e.beneficios?.items).toHaveLength(4);
    expect(e.recorridos?.every((r) => r.url.startsWith('https://'))).toBe(true);
    expect(e.distancias?.length).toBeGreaterThan(0);
  });

  it('un proyecto sin extras no trae nada', () => {
    expect(extrasDe('no-existe')).toBeUndefined();
  });
});
