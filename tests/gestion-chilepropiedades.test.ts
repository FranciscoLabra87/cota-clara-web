import { describe, expect, it } from 'vitest';
import { muestraChilePropiedades } from '@/lib/gestion/chilepropiedades';
import type { VistaDifusion } from '@/lib/gestion/difusion-modelo';

const ficha: VistaDifusion = {
  id: 42,
  slug: 'muestra-cota-clara',
  titulo: 'Departamento <Luz> & Terraza',
  tipo: 'departamento',
  operacion: 'arriendo',
  comuna: 'Ñuñoa',
  precio: { moneda: 'UF', valor: 28.5, periodo: 'mes' },
  estado: 'PUBLICADA',
  descripcion: 'Vista <despejada> & terraza\u0000',
  dormitorios: 2,
  banos: 1,
  superficieUtil: 64.5,
  superficieTotal: 71,
  gastosComunes: 0,
  fotos: [
    { clave: 'palma-fuentes/42/1-123456abcdef.jpg', alt: 'Living & terraza' },
    { clave: 'palma-fuentes/42/2-123456abcdef.jpg', alt: 'Comedor' },
    { clave: 'drive/archivo-privado.jpg', alt: 'Privado' },
    { clave: '../archivo.jpg', alt: 'Clave inválida' },
  ],
  huella: 'revision',
  revision: 1,
};

describe('muestra XML de ChilePropiedades', () => {
  it('mantiene el ID, orden de fotos y codificación del contrato público', () => {
    const xml = muestraChilePropiedades(ficha);
    expect(xml).toContain('<referenceId>42</referenceId>');
    expect(xml).toContain('<price currency="CLF" operation="Arriendo">28.5</price>');
    expect(xml).toContain('<communityFeesPrice>0</communityFeesPrice>');
    expect(xml).toContain('<title>Departamento &lt;Luz&gt; &amp; Terraza</title>');
    expect(xml).toContain('<description>Vista &lt;despejada&gt; &amp; terraza</description>');
    expect(xml).toMatch(/\/fotos\/palma-fuentes\/42\/1-123456abcdef\.jpg[\s\S]*\/fotos\/palma-fuentes\/42\/2-123456abcdef\.jpg/);
    expect(xml).not.toContain('archivo');
    expect(xml).not.toContain('<address>');
    expect(xml).not.toContain('<contact>');
  });

  it('bloquea borradores y registros sin precio y nunca genera una cartera vacía', () => {
    expect(muestraChilePropiedades({ ...ficha, estado: 'BORRADOR' })).toBeNull();
    expect(muestraChilePropiedades({ ...ficha, precio: { moneda: 'CLP', valor: 0 } })).toBeNull();
    expect(muestraChilePropiedades({ ...ficha, comuna: ' ' })).toBeNull();
  });
});
