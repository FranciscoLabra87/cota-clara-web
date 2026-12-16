/**
 * Genera las piezas de un proyecto en los tres formatos de Meta.
 *
 *     node motor/generar.mjs martin-de-solier
 *     node motor/generar.mjs martin-de-solier --pieza impacto --formato vertical
 *     node motor/generar.mjs martin-de-solier --escritorio
 *
 * Deja los PNG en campanas/salida/<slug>/ y, con --escritorio, también una
 * copia en la carpeta del proyecto en el escritorio.
 */

import { mkdirSync, readdirSync, writeFileSync, cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

import { proyectos, campana } from '../datos/proyectos.ts';
import { archivosDeFuente } from './marca.mjs';
import { FORMATOS, area, escala } from './lienzo.mjs';
import { recortar, agrandamiento } from './foto.mjs';
import { PIEZAS } from './piezas.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '..');
const FUENTES = join(RAIZ, '.fuentes');
const SALIDA = join(RAIZ, 'salida');
const ESCRITORIO = join(process.env.USERPROFILE ?? '', 'OneDrive', 'Desktop', 'Proyectos de Inversion Cota Clara');

const CARPETA_ESCRITORIO = {
  'parque-mackenna': '01 Parque Mackenna - Macul',
  'martin-de-solier': '02 Martin de Solier - Cerrillos',
  'seminario-775': '03 Seminario 775 - Nunoa',
};

const opcionesFuente = {
  font: {
    fontFiles: archivosDeFuente.map((f) => join(FUENTES, f)),
    loadSystemFonts: false,
    defaultFontFamily: 'Source Sans 3',
  },
};

function leerArgumentos(argv) {
  const [slug, ...resto] = argv;
  const opciones = { slug, pieza: null, formato: null, escritorio: false };
  for (let i = 0; i < resto.length; i += 1) {
    if (resto[i] === '--pieza') opciones.pieza = resto[++i];
    else if (resto[i] === '--formato') opciones.formato = resto[++i];
    else if (resto[i] === '--escritorio') opciones.escritorio = true;
  }
  return opciones;
}

async function generar({ slug, pieza, formato, escritorio }) {
  const p = proyectos.find((x) => x.slug === slug);
  if (!p) throw new Error(`No existe el proyecto "${slug}".`);
  if (!p.copy) throw new Error(`"${slug}" todavía no tiene escritos los textos de sus piezas.`);

  const fuente = join(RAIZ, 'proyectos', slug, 'fuente');
  const destino = join(SALIDA, slug);
  // Solo se borran las piezas, nunca la carpeta entera: ahí viven también los
  // videos, que cuestan media hora de render y no los rehace este comando.
  if (existsSync(destino) && !pieza && !formato) {
    for (const archivo of readdirSync(destino)) {
      if (/-\d\d-[A-Za-z]+-\d+x\d+\.(png|jpg)$/.test(archivo)) {
        rmSync(join(destino, archivo), { force: true });
      }
    }
  }
  mkdirSync(destino, { recursive: true });

  const avisos = [];
  const hechas = [];

  const formatosAUsar = formato ? [formato] : Object.keys(FORMATOS);
  const piezasAUsar = pieza ? PIEZAS.filter((x) => x.id === pieza) : PIEZAS;

  for (const def of piezasAUsar) {
    for (const nombreFormato of formatosAUsar) {
      const f = FORMATOS[nombreFormato];
      const ctx = {
        p,
        c: p.copy,
        campana,
        formato: nombreFormato,
        f,
        a: area(nombreFormato),
        k: escala(nombreFormato),
        descargo: 'Imágenes referenciales. Precios en UF sujetos a disponibilidad y condiciones comerciales. Ley 19.472.',
        async foto(archivo, ancho, alto, opciones) {
          const original = [...p.imagenes.arquitectura, ...p.imagenes.entorno, p.imagenes.fachada]
            .filter(Boolean)
            .find((i) => i.archivo === archivo);
          if (original) {
            const factor = agrandamiento(original, ancho, alto);
            if (factor > 1.02) {
              avisos.push(
                `${def.numero} ${nombreFormato}: ${archivo} se agranda ×${factor.toFixed(2)} (${original.ancho}×${original.alto} → ${Math.round(ancho)}×${Math.round(alto)})`,
              );
            }
          }
          return recortar(join(fuente, archivo), ancho, alto, opciones);
        },
      };

      const svg = await def.dibujar(ctx);
      const png = new Resvg(svg, { ...opcionesFuente, fitTo: { mode: 'width', value: f.ancho } })
        .render()
        .asPng();

      const nombre = `${nombreProyecto(p)}-${def.numero}-${def.nombre}-${f.clave}`;
      writeFileSync(join(destino, `${nombre}.png`), png);
      await sharp(png).jpeg({ quality: 92, mozjpeg: true }).toFile(join(destino, `${nombre}.jpg`));
      hechas.push(`${nombre}.jpg`);
      process.stdout.write(`  ${nombre}\n`);
    }
  }

  if (escritorio) {
    const carpeta = CARPETA_ESCRITORIO[slug];
    if (carpeta) {
      const dir = join(ESCRITORIO, carpeta, 'Piezas Meta');
      mkdirSync(dir, { recursive: true });
      for (const archivo of hechas) cpSync(join(destino, archivo), join(dir, archivo));
      process.stdout.write(`\nCopiadas al escritorio: ${dir}\n`);
    }
  }

  if (avisos.length) {
    process.stdout.write('\nFotos agrandadas:\n');
    for (const aviso of new Set(avisos)) process.stdout.write(`  ${aviso}\n`);
  } else {
    process.stdout.write('\nNinguna foto se agrandó.\n');
  }
  process.stdout.write(`\n${hechas.length} piezas en ${destino}\n`);
}

function nombreProyecto(p) {
  return p.slug
    .split('-')
    .map((x) => x[0].toUpperCase() + x.slice(1))
    .join('');
}

await generar(leerArgumentos(process.argv.slice(2)));
