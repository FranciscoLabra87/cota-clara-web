/**
 * El lienzo: los tres formatos de Meta, sus márgenes y sus zonas seguras.
 *
 * Cada formato se compone aparte. Nunca se recorta una pieza para sacar otra:
 * la escala, la jerarquía y la posición cambian según el alto disponible.
 */

import { color, logotipo, r } from './marca.mjs';
import { medir } from './texto.mjs';

export const FORMATOS = {
  cuadrado: { clave: '1080x1080', ancho: 1080, alto: 1080, nombre: 'Feed cuadrado' },
  vertical: { clave: '1080x1350', ancho: 1080, alto: 1350, nombre: 'Feed vertical' },
  historia: { clave: '1080x1920', ancho: 1080, alto: 1920, nombre: 'Reels e historias' },
};

/**
 * Lo que tapa la interfaz de Meta. En Reels e historias son los botones, el
 * nombre de la cuenta y el pie; en el feed, la cabecera del post en el preview.
 *
 * Los 616 px de abajo del 9:16 están medidos sobre una captura real de un
 * anuncio en Instagram: ahí empieza la tarjeta del formulario («Enviar
 * solicitud»), y debajo van el nombre de la cuenta, el texto del aviso y la
 * barra de comentarios. Se reservan 640. Los 340 de antes dejaban el bono pie
 * tapado por el botón.
 */
export const SEGURO = {
  cuadrado: { arriba: 0, abajo: 0 },
  vertical: { arriba: 24, abajo: 24 },
  historia: { arriba: 250, abajo: 640 },
};

/**
 * Lo que tapan los botones de la columna derecha (corazón, comentarios,
 * compartir). Empiezan en x = 959 y bajan desde y = 1200, así que en el 9:16
 * el texto no llega al borde: la columna termina antes.
 */
export const DERECHA = { historia: 150, vertical: 0, cuadrado: 0 };

/** Margen lateral: el mismo en los tres, para que la familia se vea pareja. */
export const MARGEN = 84;

/** La caja donde sí se puede poner contenido. */
export function area(formato) {
  const f = FORMATOS[formato];
  const s = SEGURO[formato];
  return {
    x: MARGEN,
    y: s.arriba + MARGEN,
    ancho: f.ancho - MARGEN * 2 - DERECHA[formato],
    alto: f.alto - s.arriba - s.abajo - MARGEN * 2,
    get fin() {
      return this.y + this.alto;
    },
  };
}

/** Escala tipográfica por formato: el vertical y el reel aguantan más cuerpo. */
export function escala(formato) {
  return { cuadrado: 1, vertical: 1.06, historia: 1.14 }[formato];
}

/** Alto del logotipo del pie, que es lo que manda el espacio que ocupa. */
export function altoLogoPie(formato) {
  return formato === 'historia' ? 56 : 50;
}

/**
 * Hasta dónde puede llegar el contenido antes de chocar con el pie.
 * Toda pieza mide sus bloques y después estira la foto hasta acá: así ninguna
 * se pasa del borde ni deja un hueco muerto abajo.
 */
export function limiteContenido(formato) {
  const f = FORMATOS[formato];
  return f.alto - SEGURO[formato].abajo - MARGEN - altoLogoPie(formato) - 52;
}

export function abrir(formato, fondo = color.petroleo) {
  const f = FORMATOS[formato];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f.ancho}" height="${f.alto}" viewBox="0 0 ${f.ancho} ${f.alto}">
    <rect width="${f.ancho}" height="${f.alto}" fill="${fondo}"/>`;
}

export function cerrar() {
  return '</svg>';
}

/**
 * El pie institucional: logotipo a la izquierda, sitio a la derecha y el
 * descargo legal abajo. Va igual en las seis piezas.
 */
export function pie({ formato, negativo = true, descargo, sitio = 'www.cotaclara.cl' }) {
  const f = FORMATOS[formato];
  const s = SEGURO[formato];
  const a = area(formato);
  const base = f.alto - s.abajo - MARGEN;
  const tinta = negativo ? color.blanco : color.petroleo;

  const yDescargo = base + 20;
  const altoLogo = formato === 'historia' ? 56 : 50;
  const yLogo = base - altoLogo;

  const { svg } = logotipo({ x: a.x, y: yLogo, alto: altoLogo, negativo, medir });
  const cuerpoSitio = altoLogo * 0.3;
  const cuerpoDescargo = formato === 'historia' ? 15 : 14;

  return `${svg}
    <text x="${r(a.x + a.ancho)}" y="${r(yLogo + altoLogo * 0.62)}" text-anchor="end" font-family="Source Sans 3 SemiBold" font-size="${r(cuerpoSitio)}" letter-spacing="${r(cuerpoSitio * 0.04, 3)}" fill="${tinta}" opacity="0.9">${sitio}</text>
    <text x="${r(a.x)}" y="${r(yDescargo)}" font-family="Source Sans 3" font-size="${cuerpoDescargo}" fill="${tinta}" opacity="0.52">${descargo}</text>`;
}

/** La píldora del llamado a la acción. */
export function boton({ x, y, texto, cuerpo = 30, relleno = color.terracota600, tinta = color.blanco }) {
  const ancho = medir(texto, 'Montserrat SemiBold', cuerpo, cuerpo * 0.04) + cuerpo * 2.6;
  const alto = cuerpo * 2.2;
  return {
    svg: `<rect x="${r(x)}" y="${r(y)}" width="${r(ancho)}" height="${r(alto)}" rx="${r(alto / 2)}" fill="${relleno}"/>
      <text x="${r(x + ancho / 2)}" y="${r(y + alto / 2 + cuerpo * 0.35)}" text-anchor="middle" font-family="Montserrat SemiBold" font-size="${r(cuerpo)}" letter-spacing="${r(cuerpo * 0.04, 3)}" fill="${tinta}">${texto}</text>`,
    ancho,
    alto,
  };
}

/** Rótulo chico en mayúsculas con espaciado ancho: el «ojo» de cada pieza. */
export function rotulo({ x, y, texto, cuerpo = 20, tinta = color.terracotaClaro, anclaje = 'start' }) {
  const esp = cuerpo * 0.22;
  return {
    svg: `<text x="${r(x)}" y="${r(y + cuerpo)}" font-family="Montserrat Medium" font-size="${r(cuerpo)}" letter-spacing="${r(esp, 3)}" fill="${tinta}"${anclaje !== 'start' ? ` text-anchor="${anclaje}"` : ''}>${texto.toUpperCase()}</text>`,
    alto: cuerpo,
    ancho: medir(texto.toUpperCase(), 'Montserrat Medium', cuerpo, esp),
  };
}
