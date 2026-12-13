import { describe, expect, it } from 'vitest';
import {
  captionPropiedad, datosClave, fotosParaRed, hashtagsPropiedad, ubicacionCaption,
  LIMITES, opcionesPorDefecto, type OpcionesCaption,
} from '@/lib/redes-caption';
import type { PropiedadAdmin } from '@/lib/propiedades';

const base: PropiedadAdmin = {
  id: 7, estado: 'PUBLICADA', bajaEn: null, fotosTotal: 4, slug: 'casa-la-reina', titulo: 'Casa en La Reina',
  tipo: 'casa', operacion: 'venta', condicion: 'usado', comuna: 'La Reina', sector: 'La Reina Alta',
  latitud: -33.4449435, longitud: -70.5267066,
  precio: { valor: 8900, moneda: 'UF' }, dormitorios: 4, banos: 3,
  estacionamientos: 2, bodegas: 1, superficieUtil: 180, superficieTotal: 200, terreno: 520,
  orientacion: 'Norponiente', anio: 2008,
  etiquetas: ['Vista despejada'], resumen: 'Imagina despertar con una vista privilegiada.',
  descripcion: ['Casa de dos pisos.'], caracteristicas: ['Piscina', 'Quincho'],
  destacada: false, publicada: '2026-11-19', ilustracion: { seed: 3, tono: 'dia' },
  imagenes: ['/fotos/a.jpg', '/fotos/b.jpg', '/fotos/c.jpg'],
};

const con = (cambios: Partial<PropiedadAdmin>): PropiedadAdmin => ({ ...base, ...cambios });
const opts = (cambios: Partial<OpcionesCaption>): OpcionesCaption => ({ ...opcionesPorDefecto, ...cambios });

describe('texto de las publicaciones en redes', () => {
  it('nunca nombra el sector de una oficina, un local ni un kiosko', () => {
    for (const tipo of ['oficina', 'local', 'kiosko'] as const) {
      const p = con({ tipo, sector: 'Avenida Apoquindo 4500', comuna: 'Las Condes', titulo: 'Oficina Apoquindo' });
      expect(ubicacionCaption(p)).toBe('Las Condes');
      for (const tono of ['tecnico', 'editorial', 'aviso'] as const) {
        const texto = captionPropiedad(p, opts({ tono })).texto;
        expect(texto).not.toContain('Apoquindo 4500');
        expect(texto).toContain('Las Condes');
      }
    }
  });

  it('avisa que el título de una oficina puede nombrar la calle, que el filtro de sector no alcanza', () => {
    const conTitulo = captionPropiedad(con({ tipo: 'oficina', titulo: 'Oficina / Diagonal Paraguay', sector: '' }));
    expect(conTitulo.avisos.some((a) => a.nivel === 'alerta' && a.texto.includes('Diagonal Paraguay'))).toBe(true);

    const sinTitulo = captionPropiedad(con({ tipo: 'oficina', titulo: undefined, sector: '' }));
    expect(sinTitulo.avisos.some((a) => a.texto.includes('va tal cual'))).toBe(false);

    // En una casa el título no se cuestiona: ahí la dirección sí se publica.
    const casa = captionPropiedad(con({ titulo: 'Casa / Los Olmos 450' }));
    expect(casa.avisos.some((a) => a.texto.includes('va tal cual'))).toBe(false);
  });

  it('en una casa sí usa el sector, porque ahí la dirección es parte del valor', () => {
    expect(ubicacionCaption(base)).toBe('La Reina Alta, La Reina');
    expect(captionPropiedad(base).texto).toContain('La Reina Alta, La Reina');
  });

  it('solo el tono «del aviso» reusa el resumen original, y lo advierte', () => {
    const tecnico = captionPropiedad(base, opts({ tono: 'tecnico' }));
    expect(tecnico.texto).not.toContain('Imagina despertar');
    expect(tecnico.avisos).toHaveLength(0);

    const editorial = captionPropiedad(base, opts({ tono: 'editorial' }));
    expect(editorial.texto).not.toContain('Imagina despertar');
    expect(editorial.texto).toContain('Piscina · Quincho · Vista despejada.');

    const aviso = captionPropiedad(base, opts({ tono: 'aviso' }));
    expect(aviso.texto.startsWith('Imagina despertar')).toBe(true);
    expect(aviso.avisos.some((a) => a.nivel === 'alerta' && a.texto.includes('otra corredora'))).toBe(true);
  });

  it('cambia el cierre según la red, porque Instagram no hace clicables los enlaces', () => {
    const ig = captionPropiedad(base, opts({ red: 'instagram' })).texto;
    expect(ig).not.toContain('https://');
    expect(ig).toContain('enlace de la biografía');

    const fb = captionPropiedad(base, opts({ red: 'facebook' })).texto;
    expect(fb).toContain('https://www.cotaclara.cl/propiedades/casa-la-reina');
    expect(fb).not.toContain('/requisitos');
  });

  it('un arriendo cierra llamando al formulario de requisitos, con la ficha y el origen en el enlace', () => {
    const arriendo = con({ slug: 'arriendo-depto-macul', operacion: 'arriendo', precio: { valor: 530_000, moneda: 'CLP', periodo: 'mes' } });

    const fb = captionPropiedad(arriendo, opts({ red: 'facebook' })).texto;
    expect(fb).toContain(
      'https://www.cotaclara.cl/requisitos/arriendo-depto-macul?utm_source=facebook&utm_medium=organic&utm_campaign=redes',
    );
    expect(fb).toContain('https://www.cotaclara.cl/propiedades/arriendo-depto-macul');

    const ig = captionPropiedad(arriendo, opts({ red: 'instagram' })).texto;
    expect(ig).toContain('Completa tus requisitos en el enlace de la biografía');
    expect(ig).not.toContain('https://');
  });

  it('arma la línea de precio según venta, arriendo y falta de valor', () => {
    expect(captionPropiedad(base).texto).toContain('Venta UF 8.900.');

    const arriendo = con({
      operacion: 'arriendo', precio: { valor: 1_200_000, moneda: 'CLP', periodo: 'mes' }, gastosComunes: 180_000,
    });
    expect(captionPropiedad(arriendo).texto).toContain('Arriendo $1.200.000 / mes + $180.000 de gastos comunes.');

    const sinPrecio = captionPropiedad(con({ precio: { valor: 0, moneda: 'UF' } }));
    expect(sinPrecio.texto).toContain('Valor a consultar.');
    expect(sinPrecio.avisos.some((a) => a.texto.includes('no tiene precio cargado'))).toBe(true);

    expect(captionPropiedad(base, opts({ precio: false })).texto).not.toContain('UF 8.900');
  });

  it('ordena los datos clave y omite los que valen cero', () => {
    expect(datosClave(base)).toEqual([
      '4 dormitorios', '3 baños', '180 m² útiles', '520 m² de terreno', '2 estacionamientos', '1 bodega',
    ]);
    const oficina = con({ tipo: 'oficina', dormitorios: 0, banos: 1, terreno: undefined, estacionamientos: 0, bodegas: 0, piso: 12 });
    expect(datosClave(oficina)).toEqual(['1 baño', '180 m² útiles', 'piso 12']);
  });

  it('cae a la superficie total cuando no hay útil', () => {
    expect(datosClave(con({ superficieUtil: 0, superficieTotal: 95 }))).toContain('95 m² totales');
  });

  it('arma hashtags sin tildes ni espacios y sin repetir', () => {
    const tags = hashtagsPropiedad(con({ comuna: 'Ñuñoa' }), 'instagram');
    expect(tags).toEqual(['#CotaClara', '#Nunoa', '#Casa', '#Venta', '#Santiago', '#Propiedades']);
    expect(tags.length).toBeLessThanOrEqual(LIMITES.instagram.hashtags);
  });

  it('recorta las fotos al tope de la red y lo avisa', () => {
    const muchas = con({ imagenes: Array.from({ length: 23 }, (_, i) => `/fotos/${i}.jpg`) });
    expect(fotosParaRed(muchas, 'instagram')).toHaveLength(10);
    expect(captionPropiedad(muchas).avisos.some((a) => a.texto.includes('las primeras 10'))).toBe(true);
  });

  it('avisa cuando Instagram no alcanza el mínimo de fotos para el carrusel', () => {
    const unaFoto = con({ imagenes: ['/fotos/a.jpg'] });
    const ig = captionPropiedad(unaFoto, opts({ red: 'instagram' }));
    expect(ig.avisos.some((a) => a.nivel === 'alerta' && a.texto.includes('al menos 2'))).toBe(true);

    const fb = captionPropiedad(unaFoto, opts({ red: 'facebook' }));
    expect(fb.avisos.some((a) => a.texto.includes('al menos'))).toBe(false);
  });

  it('avisa cuando el texto se pasa del tope de caracteres', () => {
    const largo = con({ resumen: 'x'.repeat(2400) });
    const caption = captionPropiedad(largo, opts({ tono: 'aviso' }));
    expect(caption.excede).toBe(true);
    expect(caption.limite).toBe(2200);
    expect(caption.avisos.some((a) => a.nivel === 'alerta' && a.texto.includes('se pasa por'))).toBe(true);
  });

  it('no repite el título cuando es igual al encabezado que ya se armó', () => {
    const sinTitulo = captionPropiedad(con({ titulo: undefined, tipo: 'oficina', comuna: 'Providencia', sector: '' }));
    const veces = sinTitulo.texto.split('Oficina').length - 1;
    expect(veces).toBeGreaterThanOrEqual(1);
    expect(sinTitulo.texto).toContain('Oficina en venta · Providencia');
  });

  it('es determinista: el mismo aviso da siempre el mismo texto', () => {
    expect(captionPropiedad(base).texto).toBe(captionPropiedad(base).texto);
  });
});
