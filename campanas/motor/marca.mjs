/**
 * La marca, en SVG: colores, tipografías y logotipo.
 *
 * Los colores salen de src/styles/tokens.css y el logotipo de
 * src/components/Logo.tsx, con las mismas proporciones de src/styles/blocks/logo.css.
 * Si cambia la marca en el sitio, cambia acá.
 */

export const color = {
  petroleo: '#0b2f4a',
  petroleo900: '#071f31',
  petroleo700: '#134466',
  petroleo100: '#e6edf2',
  terracota: '#c65a32',
  terracota600: '#b4502b',
  terracotaClaro: '#f2c4ae',
  gris: '#e6e6e6',
  gris50: '#f5f5f3',
  canvas: '#f7f9fb',
  carbon: '#222222',
  blanco: '#ffffff',
};

export const tipo = {
  titular: 'Montserrat Bold',
  subtitulo: 'Montserrat SemiBold',
  rotulo: 'Montserrat Medium',
  texto: 'Source Sans 3',
  textoFuerte: 'Source Sans 3 SemiBold',
  cita: 'Source Sans 3 Italic',
};

export const archivosDeFuente = [
  'montserrat-500.ttf',
  'montserrat-600.ttf',
  'montserrat-700.ttf',
  'source-sans-3-400.ttf',
  'source-sans-3-400-italic.ttf',
  'source-sans-3-600.ttf',
];

/** Escapa lo que rompe un documento XML. */
export function esc(valor) {
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * El símbolo: la C con la cruz de cota y el cuadrado terracota.
 * El viewBox original es 0 0 116 120; acá se escala y se mueve.
 */
export function simbolo({ x, y, alto, tinta = color.petroleo, marca = color.terracota }) {
  const k = alto / 120;
  return `<g transform="translate(${r(x)} ${r(y)}) scale(${r(k, 4)})">
      <path d="M98.05 39 A47 47 0 1 0 98.05 81 L76 81 A29 29 0 1 1 76 39 Z" fill="${tinta}"/>
      <path d="M56 1v118M1 60h97" fill="none" stroke="${tinta}" stroke-width="2.8"/>
      <rect x="98" y="47" width="14" height="14" fill="${marca}"/>
    </g>`;
}

/**
 * El logotipo completo: símbolo, filete y las dos líneas de texto.
 * `alto` es el alto del símbolo, igual que --logo-size en el sitio.
 * Devuelve el SVG y el ancho total que ocupó, para poder alinearlo a la derecha.
 */
export function logotipo({ x, y, alto, negativo = false, medir }) {
  const tinta = negativo ? color.blanco : color.petroleo;
  const anchoSimbolo = alto * 0.97;
  const hueco = alto * 0.29;
  const cuerpoNombre = alto * 0.5;
  const cuerpoBajada = alto * 0.175;
  const espNombre = cuerpoNombre * 0.05;
  const espBajada = cuerpoBajada * 0.26;

  const nombre = 'COTA CLARA';
  const bajada = 'PATRIMONIO INMOBILIARIO';
  const anchoNombre = medir(nombre, tipo.titular, cuerpoNombre, espNombre);
  const anchoBajada = medir(bajada, tipo.rotulo, cuerpoBajada, espBajada);
  const anchoTexto = Math.max(anchoNombre, anchoBajada);

  const xFilete = x + anchoSimbolo + hueco;
  const xTexto = xFilete + 1.5 + hueco;
  const yNombre = y + alto * 0.42;
  const yBajada = y + alto * 0.78;

  const svg = `<g>
      ${simbolo({ x, y, alto, tinta, marca: color.terracota })}
      <rect x="${r(xFilete)}" y="${r(y + alto * 0.06)}" width="1.5" height="${r(alto * 0.88)}" fill="${tinta}" opacity="0.85"/>
      <text x="${r(xTexto)}" y="${r(yNombre)}" font-family="${tipo.titular}" font-size="${r(cuerpoNombre)}" letter-spacing="${r(espNombre, 3)}" fill="${tinta}">${nombre}</text>
      <text x="${r(xTexto)}" y="${r(yBajada)}" font-family="${tipo.rotulo}" font-size="${r(cuerpoBajada)}" letter-spacing="${r(espBajada, 3)}" fill="${tinta}">${bajada}</text>
    </g>`;

  return { svg, ancho: xTexto - x + anchoTexto };
}

/** El filete terracota que abre casi todos los bloques de texto. */
export function filete({ x, y, ancho = 72, alto = 5, relleno = color.terracota }) {
  return `<rect x="${r(x)}" y="${r(y)}" width="${r(ancho)}" height="${r(alto)}" fill="${relleno}"/>`;
}

export function r(n, decimales = 2) {
  return Number.parseFloat(Number(n).toFixed(decimales));
}
