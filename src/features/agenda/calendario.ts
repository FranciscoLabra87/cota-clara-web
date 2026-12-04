import { inicioEnUtc, type EventoAgenda } from './modelo';

const fechaIcs = (fecha: Date) => fecha.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const textoIcs = (texto: string) => texto
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
  .replace(/\\/g, '\\\\')
  .replace(/\r\n|\r|\n/g, '\\n')
  .replace(/([,;])/g, '\\$1');

const encoder = new TextEncoder();

function plegarLinea(linea: string) {
  let salida = '';
  let bytes = 0;
  for (const caracter of linea) {
    const ancho = encoder.encode(caracter).length;
    if (bytes + ancho > 75) {
      salida += '\r\n ';
      bytes = 1;
    }
    salida += caracter;
    bytes += ancho;
  }
  return salida;
}

export function calendarioEvento(evento: EventoAgenda, ahora = new Date()) {
  const inicio = inicioEnUtc(evento);
  if (!inicio) return null;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cota Clara//Agenda Corporativos//ES',
    'BEGIN:VEVENT',
    `UID:agenda-${evento.id}@cotaclara.cl`,
    `DTSTAMP:${fechaIcs(ahora)}`,
    `DTSTART:${fechaIcs(inicio)}`,
    `SUMMARY:${textoIcs(evento.titulo)}`,
    `LOCATION:${textoIcs(evento.lugar)}`,
    `DESCRIPTION:${textoIcs(evento.detalle)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT24H',
    `DESCRIPTION:${textoIcs(evento.titulo)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(plegarLinea).join('\r\n');
}
