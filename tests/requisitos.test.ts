import { describe, expect, it } from 'vitest';
import {
  enlaceParaCanal,
  llevaRequisitos,
  enlaceRequisitos,
  errorDe,
  leerMonto,
  mensajeRequisitos,
  pasosPara,
  perfilVisita,
  validarRequisitos,
  validarVisita,
} from '@/lib/requisitos';
import { fuenteDeOrigen } from '@/lib/origen';

describe('las preguntas', () => {
  it('son seis, y una séptima solo si complementa renta', () => {
    expect(pasosPara('solo').map((p) => p.campo)).toEqual(['nombre', 'email', 'rut', 'telefono', 'renta', 'modalidad']);
    expect(pasosPara('complementa').map((p) => p.campo)).toEqual(['nombre', 'email', 'rut', 'telefono', 'renta', 'modalidad', 'renta2']);
  });

  it('el RUT tiene que calzar con su dígito verificador', () => {
    expect(errorDe('rut', '16.367.941-8')).toBe('');
    expect(errorDe('rut', '16367941-7')).not.toBe('');
  });

  it('los montos se leen como vengan escritos, en pesos', () => {
    expect(leerMonto('$1.500.000')).toBe(1500000);
    expect(leerMonto('1500000')).toBe(1500000);
    expect(leerMonto('1,5 millones')).toBeNull();
    expect(leerMonto('2000')).toBeNull();
  });

  it('la renta de quien complementa solo se exige si complementa', () => {
    expect(errorDe('renta2', '', 'solo')).toBe('');
    expect(errorDe('renta2', '', 'complementa')).not.toBe('');
  });
});

describe('lo que acepta el servidor', () => {
  it('ordena el RUT y los montos, y descarta la segunda renta si arrienda solo', () => {
    const r = validarRequisitos({ rut: '163679418', renta: '1500000', modalidad: 'solo', renta2: '900000' }, '+56 9 1234 5678');
    expect(r).toEqual({ ok: true, datos: { rut: '16.367.941-8', renta: 1500000, modalidad: 'solo', renta2: null } });
  });

  it('rechaza un WhatsApp corto, una modalidad inventada o una respuesta que no es texto', () => {
    expect(validarRequisitos({ rut: '16.367.941-8', renta: '1500000', modalidad: 'solo' }, '1234').ok).toBe(false);
    expect(validarRequisitos({ rut: '16.367.941-8', renta: '1500000', modalidad: 'tres' }, '+56912345678').ok).toBe(false);
    expect(validarRequisitos({ rut: 16367941, renta: '1500000', modalidad: 'solo' }, '+56912345678').ok).toBe(false);
    expect(validarRequisitos(null, '+56912345678').ok).toBe(false);
  });

  it('el mensaje suma las rentas y deja calculado el arriendo que alcanza', () => {
    const texto = mensajeRequisitos({ rut: '16.367.941-8', renta: 1500000, modalidad: 'complementa', renta2: 900000 });
    expect(texto).toContain('RUT: 16.367.941-8');
    expect(texto).toContain('Renta de quien complementa: $900.000');
    expect(texto).toContain('Renta total: $2.400.000');
    expect(texto).toContain('hasta $800.000');
  });
});

describe('el enlace de cada publicación', () => {
  it('lleva la propiedad en la dirección y la campaña en los utm', () => {
    expect(enlaceRequisitos('arriendo-201517-departamento-macul')).toBe(
      'https://www.cotaclara.cl/requisitos/arriendo-201517-departamento-macul',
    );
    expect(enlaceParaCanal('arriendo-201517-departamento-macul', 'marketplace', 'Francisco Labra')).toBe(
      'https://www.cotaclara.cl/requisitos/arriendo-201517-departamento-macul?utm_source=marketplace&utm_medium=organic&utm_campaign=francisco-labra',
    );
  });

  it('sin campaña no deja un utm_campaign vacío', () => {
    expect(enlaceParaCanal('depto', 'meta', '  ')).toBe('https://www.cotaclara.cl/requisitos/depto?utm_source=meta&utm_medium=paid');
  });

  it('cada canal sale con su nombre en el tablero de marketing', () => {
    const fuente = (canal: Parameters<typeof enlaceParaCanal>[1]) =>
      fuenteDeOrigen(new URL(enlaceParaCanal('depto', canal, 'x')).search.slice(1));
    expect(fuente('marketplace')).toBe('Marketplace');
    expect(fuente('facebook')).toBe('Facebook');
    expect(fuente('instagram')).toBe('Instagram');
    expect(fuente('whatsapp')).toBe('WhatsApp');
    expect(fuente('meta')).toBe('Anuncio de Meta');
  });
});

describe('qué propiedades llaman al formulario', () => {
  it('solo los arriendos de vivienda: ni ventas ni oficinas, locales o kioscos', () => {
    expect(llevaRequisitos({ operacion: 'arriendo', tipo: 'departamento' })).toBe(true);
    expect(llevaRequisitos({ operacion: 'arriendo', tipo: 'casa' })).toBe(true);
    expect(llevaRequisitos({ operacion: 'venta', tipo: 'departamento' })).toBe(false);
    for (const tipo of ['oficina', 'local', 'kiosko']) expect(llevaRequisitos({ operacion: 'arriendo', tipo })).toBe(false);
  });
});

describe('la visita de las demás fichas', () => {
  it('cada aviso tiene su perfil: requisitos, venta o comercial', () => {
    expect(perfilVisita({ operacion: 'arriendo', tipo: 'departamento' })).toBe('arriendo');
    expect(perfilVisita({ operacion: 'venta', tipo: 'departamento' })).toBe('venta');
    expect(perfilVisita({ operacion: 'venta', tipo: 'casa' })).toBe('venta');
    for (const operacion of ['venta', 'arriendo']) {
      for (const tipo of ['oficina', 'local', 'kiosko']) expect(perfilVisita({ operacion, tipo })).toBe('comercial');
    }
  });

  it('una venta pregunta para qué, cómo la financia y cuándo; un aviso comercial, el uso y cuándo', () => {
    expect(pasosPara('solo', 'venta').map((p) => p.campo)).toEqual(['nombre', 'email', 'telefono', 'proposito', 'financiamiento', 'horario']);
    expect(pasosPara('solo', 'comercial').map((p) => p.campo)).toEqual(['nombre', 'email', 'telefono', 'uso', 'horario']);
    expect(pasosPara('complementa', 'venta')).toHaveLength(6);
    expect(errorDe('horario', 'domingo')).not.toBe('');
    expect(errorDe('uso', 'ok')).not.toBe('');
  });

  it('el servidor arma el mensaje con las opciones, no con lo que vino escrito', () => {
    const venta = validarVisita({ perfil: 'venta', proposito: 'invertir', financiamiento: 'credito', horario: 'sabado' }, '+56 9 1234 5678');
    expect(venta).toEqual({
      ok: true,
      mensaje: 'Para qué: Para invertir\nFinanciamiento: Con crédito hipotecario\nHorario para visitar: Sábado',
    });
    const comercial = validarVisita({ perfil: 'comercial', uso: '  oficina   contable ', horario: 'manana' }, '987654321');
    expect(comercial).toEqual({ ok: true, mensaje: 'Uso: oficina contable\nHorario para visitar: Días hábiles, en la mañana' });
  });

  it('rechaza un perfil inventado, una opción fuera de la lista o un WhatsApp corto', () => {
    expect(validarVisita({ perfil: 'arriendo', horario: 'tarde' }, '987654321').ok).toBe(false);
    expect(validarVisita({ perfil: 'venta', proposito: 'especular', financiamiento: 'credito', horario: 'tarde' }, '987654321').ok).toBe(false);
    expect(validarVisita({ perfil: 'comercial', uso: 'bodega', horario: 'tarde' }, '1234').ok).toBe(false);
    expect(validarVisita(null, '987654321').ok).toBe(false);
  });
});
