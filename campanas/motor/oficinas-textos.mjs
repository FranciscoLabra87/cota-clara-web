/**
 * Textos del Especial Oficinas: el caption del Reel orgánico y el anuncio de
 * Meta de cada oficina, armados con los mismos datos que los videos.
 *
 *     node motor/oficinas-textos.mjs
 *
 * Deja salida/especial-oficinas/Textos para Instagram y Meta.txt.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { oficinas, especial } from '../datos/oficinas.ts';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = join(RAIZ, 'salida', 'especial-oficinas');

const entero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
const m2 = (n) => `${decimal.format(n)} m²`;
const monto = ({ valor, moneda }) => (moneda === 'UF' ? `UF ${decimal.format(valor)}` : `$${entero.format(valor)}`);
const sinTildes = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const slugComuna = (c) => sinTildes(c).toLowerCase().replace(/\s+/g, '-');
const etiqueta = (s) => `#${sinTildes(s).replace(/[^A-Za-z0-9]/g, '')}`;
const enumerar = (items) => {
  const l = items.map((x) => x.charAt(0).toLowerCase() + x.slice(1));
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] ?? '';
};

const bloques = oficinas.map((o) => {
  const precio = `${monto(o.precio)} / mes`;
  const gc = o.gastosComunes ? ` + ${monto({ valor: o.gastosComunes, moneda: 'CLP' })} de gastos comunes` : '';
  const ficha = `https://www.cotaclara.cl/propiedades/oficina-arriendo-${slugComuna(o.comuna)}-${o.id}`;
  const caption = [
    `Especial Oficinas · Oficina en arriendo en ${o.comuna}.`,
    '',
    `${m2(o.m2)} con ${enumerar(o.rasgos)}.`,
    `Arriendo ${precio}${gc}.`,
    '',
    'Agenda una visita: escríbenos por WhatsApp al +56 9 4001 2319 o entra por el enlace de la biografía.',
    '',
    especial.nota,
    '',
    ['#CotaClara', '#EspecialOficinas', '#OficinaEnArriendo', '#ArriendoDeOficinas', etiqueta(o.comuna), etiqueta(`Oficinas ${o.comuna}`)].join(' '),
  ];
  const anuncio = [
    `Texto principal: Oficina de ${m2(o.m2)} en ${o.comuna}, con ${enumerar(o.rasgos)}. Arriendo ${precio}. Agenda una visita con Cota Clara.`,
    `Título: Oficina en ${o.comuna} · ${m2(o.m2)}`,
    `Descripción: ${precio}. ${especial.nota}`,
    'Botón: Más información (o Enviar mensaje, si el anuncio va a WhatsApp)',
    `Destino: ${ficha}`,
  ];
  return [
    `CC-${o.id} · OFICINA EN ${o.comuna.toUpperCase()} · ${m2(o.m2).toUpperCase()}`,
    '-'.repeat(60),
    `Videos: Reel CC-${o.id} ${o.comuna} ${decimal.format(o.m2)} m2 - 1080x1920.mp4 (Reels e historias)`,
    `        Reel CC-${o.id} ${o.comuna} ${decimal.format(o.m2)} m2 - 1080x1350.mp4 (feed)`,
    '',
    'CAPTION PARA EL REEL (orgánico)',
    '',
    ...caption,
    '',
    'ANUNCIO DE META',
    '',
    ...anuncio,
    '',
    '',
  ].join('\r\n');
});

const cabecera = [
  'ESPECIAL OFICINAS · TEXTOS PARA INSTAGRAM Y META',
  '================================================',
  '',
  'Un bloque por oficina, en el mismo orden que la carpeta. Todo sale del aviso',
  'publicado en www.cotaclara.cl: no agregar metros, equipamiento ni condiciones',
  'que no estén acá. Solo la comuna, nunca la calle ni el edificio.',
  '',
  'En Instagram los enlaces del texto no se pueden tocar: por eso el caption',
  'manda al WhatsApp o al enlace de la biografía, que conviene dejar en',
  'https://www.cotaclara.cl/oficinas mientras dure el especial.',
  '',
  '',
].join('\r\n');

mkdirSync(SALIDA, { recursive: true });
writeFileSync(join(SALIDA, 'Textos para Instagram y Meta.txt'), `﻿${cabecera}${bloques.join('')}`);
process.stdout.write(`${oficinas.length} oficinas\n`);
