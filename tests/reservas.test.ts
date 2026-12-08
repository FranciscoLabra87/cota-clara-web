import { describe, expect, it } from 'vitest';
import {
  ANTELACION_HORAS,
  bloqueLibre,
  bloquesDelDia,
  choca,
  disponibilidad,
  enHora,
  enMinutos,
  esDiaHabil,
  MARGEN,
  MAX_SUGERENCIAS,
  sugerencias,
  sumarDias,
  VENTANA_DIAS,
} from '@/features/agenda/reservas';

// Las reglas de horario de la reserva de visitas. El módulo es puro, así que
// se prueba sin base ni Request: el navegador y el servidor usan este mismo.

// Un miércoles, para que el día siguiente y el anterior también sean hábiles.
const AHORA = { fecha: '2026-12-09', hora: '09:00' };

describe('la grilla de horarios', () => {
  it('va de 10:00 a 18:00 cada media hora', () => {
    const bloques = bloquesDelDia();
    expect(bloques[0]).toBe('10:00');
    expect(bloques[1]).toBe('10:30');
    expect(bloques.at(-1)).toBe('18:00');
    expect(bloques).toHaveLength(17);
  });

  it('pasa de hora a minutos y de vuelta', () => {
    expect(enMinutos('10:30')).toBe(630);
    expect(enHora(630)).toBe('10:30');
    expect(enHora(enMinutos('18:00'))).toBe('18:00');
  });

  it('deja fuera el sábado y el domingo', () => {
    expect(esDiaHabil('2026-12-11')).toBe(true); // viernes
    expect(esDiaHabil('2026-12-12')).toBe(false); // sábado
    expect(esDiaHabil('2026-12-13')).toBe(false); // domingo
    expect(esDiaHabil('2026-12-14')).toBe(true); // lunes
  });

  it('suma días sin corrimientos de huso, incluso cruzando de mes y de año', () => {
    expect(sumarDias('2026-12-09', 1)).toBe('2026-12-10');
    expect(sumarDias('2026-11-30', 1)).toBe('2026-12-01');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    // El cambio de hora de Chile, que es el caso que rompe la aritmética naíf.
    expect(sumarDias('2026-04-04', 1)).toBe('2026-04-05');
    expect(sumarDias('2026-09-05', 1)).toBe('2026-09-06');
  });
});

describe('el choque de media hora', () => {
  it('bloquea el mismo bloque y deja libre el de media hora después', () => {
    expect(choca('10:00', [{ hora: '10:00' }])).toBe(true);
    expect(choca('10:30', [{ hora: '10:00' }])).toBe(false);
    expect(choca('09:30', [{ hora: '10:00' }])).toBe(false);
  });

  it('un evento a una hora corrida bloquea los dos bloques que lo rodean', () => {
    expect(choca('10:00', [{ hora: '10:15' }])).toBe(true);
    expect(choca('10:30', [{ hora: '10:15' }])).toBe(true);
    expect(choca('11:00', [{ hora: '10:15' }])).toBe(false);
  });

  it('el margen es de media hora', () => {
    expect(MARGEN).toBe(30);
  });

  it('ignora lo que no sea una hora', () => {
    expect(choca('10:00', [{ hora: '' }, { hora: 'mañana' }])).toBe(false);
  });
});

describe('la ventana de reserva', () => {
  it('exige un día de anticipación', () => {
    expect(ANTELACION_HORAS).toBe(24);
    // Mismo día: nunca.
    expect(bloqueLibre('2026-12-09', '18:00', AHORA, [])).toBe(false);
    // Al día siguiente, antes de las 09:00 todavía no se cumplen 24 horas.
    expect(bloqueLibre('2026-12-10', '10:00', AHORA, [])).toBe(true);
    expect(bloqueLibre('2026-12-10', '10:00', { fecha: '2026-12-09', hora: '11:00' }, [])).toBe(false);
    expect(bloqueLibre('2026-12-10', '11:00', { fecha: '2026-12-09', hora: '11:00' }, [])).toBe(true);
  });

  it('no deja reservar más allá de la ventana ni en el pasado', () => {
    expect(bloqueLibre(sumarDias(AHORA.fecha, VENTANA_DIAS + 1), '10:00', AHORA, [])).toBe(false);
    expect(bloqueLibre('2026-12-08', '10:00', AHORA, [])).toBe(false);
  });

  it('rechaza las horas que no son de la grilla y los días no hábiles', () => {
    expect(bloqueLibre('2026-12-10', '10:15', AHORA, [])).toBe(false);
    expect(bloqueLibre('2026-12-10', '09:00', AHORA, [])).toBe(false);
    expect(bloqueLibre('2026-12-12', '10:00', AHORA, [])).toBe(false);
  });
});

describe('la disponibilidad de la propiedad', () => {
  it('omite el día de hoy, los fines de semana y las horas tomadas', () => {
    const dias = disponibilidad(AHORA, { '2026-12-10': [{ hora: '10:00' }, { hora: '15:00' }] });
    expect(dias[0].fecha).toBe('2026-12-10');
    expect(dias.map((d) => d.fecha)).not.toContain('2026-12-09');
    expect(dias.map((d) => d.fecha)).not.toContain('2026-12-12');
    expect(dias[0].bloques).not.toContain('10:00');
    expect(dias[0].bloques).not.toContain('15:00');
    expect(dias[0].bloques).toContain('10:30');
    // Los días sin nada tomado traen la grilla completa.
    expect(dias[1].bloques).toHaveLength(17);
  });

  it('saca del listado el día que quedó sin horas libres', () => {
    const tomado = bloquesDelDia().map((hora) => ({ hora }));
    const dias = disponibilidad(AHORA, { '2026-12-10': tomado });
    expect(dias.map((d) => d.fecha)).not.toContain('2026-12-10');
  });
});

describe('las horas que se sugieren cuando el bloque está tomado', () => {
  const dias = disponibilidad(AHORA, { '2026-12-10': [{ hora: '10:00' }] });

  it('ofrece primero las del mismo día, de la más cercana a la pedida', () => {
    const lista = sugerencias({ fecha: '2026-12-10', hora: '10:00' }, dias);
    expect(lista).toHaveLength(MAX_SUGERENCIAS);
    expect(lista[0]).toEqual({ fecha: '2026-12-10', hora: '10:30' });
    expect(lista[1]).toEqual({ fecha: '2026-12-10', hora: '11:00' });
  });

  it('con el día entero tomado pasa al siguiente día hábil', () => {
    const copado = disponibilidad(AHORA, { '2026-12-10': bloquesDelDia().map((hora) => ({ hora })) });
    const lista = sugerencias({ fecha: '2026-12-10', hora: '10:00' }, copado);
    expect(lista[0]).toEqual({ fecha: '2026-12-11', hora: '10:00' });
  });
});
