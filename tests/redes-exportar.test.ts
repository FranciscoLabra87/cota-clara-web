import { describe, expect, it } from 'vitest';
import {
  celda, csvDeCartera, filaDePropiedad, nombreArchivo, resumenExportacion, COLUMNAS,
  type PropiedadExportable,
} from '@/lib/redes-exportar';
import { opcionesPorDefecto, type OpcionesCaption } from '@/lib/redes-caption';

const base: PropiedadExportable = {
  id: 7, slug: 'casa-la-reina', titulo: 'Casa en La Reina',
  tipo: 'casa', operacion: 'venta', condicion: 'usado', comuna: 'La Reina', sector: 'La Reina Alta',
  precio: { valor: 8900, moneda: 'UF' }, dormitorios: 4, banos: 3,
  estacionamientos: 2, bodegas: 1, superficieUtil: 180, superficieTotal: 200, terreno: 520,
  orientacion: 'Norponiente', anio: 2008,
  etiquetas: [], resumen: 'Casa familiar.', descripcion: [], caracteristicas: [],
  destacada: false, publicada: '2026-11-19', ilustracion: { seed: 3, tono: 'dia' },
  imagenes: ['/fotos/a.jpg', '/fotos/b.jpg'],
};

const con = (cambios: Partial<PropiedadExportable>): PropiedadExportable => ({ ...base, ...cambios });
const opts = (cambios: Partial<OpcionesCaption>): OpcionesCaption => ({ ...opcionesPorDefecto, ...cambios });

describe('exportación masiva de la cartera', () => {
  it('escapa las comillas duplicándolas, como manda el CSV', () => {
    expect(celda('sin comillas')).toBe('"sin comillas"');
    expect(celda('dijo "hola"')).toBe('"dijo ""hola"""');
  });

  it('deja el texto con sus saltos de línea dentro de una sola celda entrecomillada', () => {
    const csv = csvDeCartera([base], opcionesPorDefecto);
    // El caption lleva párrafos separados por línea en blanco: si el entrecomillado
    // fallara, cada párrafo se leería como una fila nueva en Excel.
    expect(csv).toContain('\n\nCasa en La Reina');
    const comillas = (csv.match(/"/g) ?? []).length;
    expect(comillas % 2).toBe(0);
  });

  it('arma una fila por propiedad con las columnas en orden', () => {
    const fila = filaDePropiedad(base, opcionesPorDefecto);
    expect(fila.propiedadId).toBe(7);
    expect(fila.celdas).toHaveLength(COLUMNAS.length);
    expect(fila.celdas[0]).toBe('CC-7');
    expect(fila.celdas[1]).toBe('Casa en La Reina');
    expect(fila.celdas[4]).toBe('Venta');
    expect(fila.celdas[9]).toBe('No');
    expect(fila.celdas[10]).toBe('2');
  });

  it('entrega las fotos como URLs absolutas, que es lo que necesita quien las publique', () => {
    const fila = filaDePropiedad(base, opcionesPorDefecto);
    expect(fila.celdas[14]).toBe('https://www.cotaclara.cl/fotos/a.jpg https://www.cotaclara.cl/fotos/b.jpg');
  });

  it('lleva BOM y encabezado para que Excel en español lo abra bien', () => {
    const csv = csvDeCartera([base], opcionesPorDefecto);
    expect(csv.startsWith('﻿"Código";"Título"')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('cuenta en el resumen lo que hay que arreglar antes de publicar', () => {
    const cartera = [
      base,
      con({ id: 8, imagenes: ['/fotos/solo.jpg'] }),
      con({ id: 9, tipo: 'oficina', titulo: 'Oficina / Diagonal Paraguay', sector: '' }),
      con({ id: 10, resumen: 'x'.repeat(2400) }),
    ];

    const resumen = resumenExportacion(cartera, opts({ tono: 'aviso' }));
    expect(resumen.total).toBe(4);
    expect(resumen.excedenTope).toBe(1);
    expect(resumen.sinFotosSuficientes).toBe(1);
    // Con tono 'aviso' las cuatro llevan la alerta del texto ajeno.
    expect(resumen.conAlertas).toBe(4);

    const limpio = resumenExportacion([base], opcionesPorDefecto);
    expect(limpio).toEqual({ total: 1, excedenTope: 0, sinFotosSuficientes: 0, conAlertas: 0 });
  });

  it('exporta una fila por propiedad más el encabezado', () => {
    const csv = csvDeCartera([base, con({ id: 8 }), con({ id: 9 })], opts({ tono: 'tecnico' }));
    expect(csv.split('\r\n').filter(Boolean).length).toBeGreaterThanOrEqual(4);
    expect(csv).toContain('"CC-8"');
    expect(csv).toContain('"CC-9"');
  });

  it('nombra el archivo con la red, el tono y la fecha', () => {
    expect(nombreArchivo(opts({ red: 'facebook', tono: 'editorial' }), new Date('2026-11-30T12:00:00Z')))
      .toBe('cota-clara-facebook-editorial-2026-11-30.csv');
  });
});
