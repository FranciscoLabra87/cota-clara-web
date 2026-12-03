// Ingresa una propiedad nueva: la fila en D1, sus fotos y su video en R2.
//
//   Seco:   node scripts/ingresar-propiedad.mjs --ficha fichas/carmen-390.json --seco
//   Local:  node scripts/ingresar-propiedad.mjs --ficha fichas/carmen-390.json
//   Remoto: node scripts/ingresar-propiedad.mjs --ficha fichas/carmen-390.json --remote
//
// Hace lo mismo que el formulario del panel, más lo que el panel no sabe hacer:
// el video del recorrido, que no tiene subida propia y vive en R2 bajo
// videos-propiedades/<slug>/<12 hex>.mp4.
//
// Es el camino para cargar una propiedad desde una carpeta de fotos. Escribe
// por SQL directo, así que se salta validar-propiedad.ts: los pocos límites que
// importan (precio, coordenadas antes de publicar) se comprueban acá.
//
// La ficha es un JSON. Lo mínimo:
//
//   {
//     "codigo": 38945,
//     "operacion": "venta",
//     "tipo": "departamento",
//     "comuna": "Santiago",
//     "sector": "Santiago Centro",
//     "titulo": "Departamento en Santiago Centro · 2 dormitorios",
//     "resumen": "...",
//     "precio": { "valor": 3100, "moneda": "UF" },
//     "dormitorios": 2, "banos": 1, "bodegas": 1,
//     "superficieUtil": 56,
//     "descripcion": ["párrafo", "párrafo"],
//     "caracteristicas": ["Bodega", "Piscina techada"],
//     "carpeta": "C:/Users/.../depto-santiago-centro",
//     "fotos": [{ "archivo": "01-living.jpg", "alt": "Living-comedor con salida a la terraza" }],
//     "video": "Depto Santiago Centro 2D.mp4",
//     "mapa": false,
//     "estado": "PUBLICADA"
//   }
//
// Sin "fotos" toma todas las imágenes de la carpeta ordenadas por nombre; la
// primera es la portada y ninguna lleva alt. Una foto puede ser el nombre
// suelto o { "archivo", "alt" }.
//
// Nada de lo que se guarda publica la dirección: ni el "sector", ni el
// "titulo", ni el slug, ni los alt. Con "direccion" se geocodifica en
// Nominatim para ubicar el área del mapa, que el sitio redondea a ~1 km; si
// el aviso no trae dirección va "mapa": false y la ficha sale sin área, en
// vez de inventarle una. "precio.valor": 0 es «a consultar».

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID, randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const BASE = 'cota-clara-db';
const BUCKET = 'cota-clara-fotos';
const SITIO = 'https://www.cotaclara.cl';
const MAX_FOTOS = 20;

const TIPOS = ['departamento', 'casa', 'oficina', 'local', 'kiosko'];
const OPERACIONES = ['venta', 'arriendo'];
const CONDICIONES = ['nuevo', 'usado', 'comercial'];
const MONEDAS = ['UF', 'CLP'];
const ESTADOS = ['BORRADOR', 'PUBLICADA'];
const MIMES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

const { values } = parseArgs({
  options: {
    ficha: { type: 'string' },
    remote: { type: 'boolean', default: false },
    seco: { type: 'boolean', default: false },
  },
});

function salir(mensaje) {
  console.error(`\n  ${mensaje}\n`);
  process.exit(1);
}

const paso = (mensaje) => console.log(`  ${mensaje}`);

// ---------------------------------------------------------------- wrangler

const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
if (!existsSync(wrangler)) salir('No encuentro wrangler en node_modules. Corre npm install primero.');

const destino = () => (values.remote ? ['--remote', '--yes'] : ['--local', '--persist-to', '.wrangler/state']);

function correrWrangler(args, { capturar = false } = {}) {
  return execFileSync(process.execPath, [wrangler, ...args], {
    stdio: capturar ? ['ignore', 'pipe', 'inherit'] : ['ignore', 'inherit', 'inherit'],
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
}

/** Ejecuta SQL por archivo: en Windows las comillas se rompen al pasar por el shell. */
function consultar(sql, { escribe = false } = {}) {
  if (escribe && values.seco) {
    console.log(`\n--- SQL que se habría ejecutado ---\n${sql}\n`);
    return [];
  }
  const archivo = join(tmpdir(), `cota-propiedad-${process.pid}-${randomBytes(4).toString('hex')}.sql`);
  writeFileSync(archivo, `${sql}\n`, 'utf8');
  try {
    const salida = correrWrangler(['d1', 'execute', BASE, ...destino(), '--json', '--file', archivo], { capturar: true });
    const inicio = salida.indexOf('[');
    const datos = inicio < 0 ? [] : JSON.parse(salida.slice(inicio));
    return datos.flatMap((bloque) => bloque.results ?? []);
  } catch (e) {
    salir(`wrangler no pudo correr la consulta (${e.status ?? 'sin código'}). Revisa el mensaje de arriba.`);
  } finally {
    rmSync(archivo, { force: true });
  }
}

function subirAR2(clave, archivo, contentType) {
  if (values.seco) {
    paso(`(seco) subiría ${archivo} → ${clave}`);
    return;
  }
  correrWrangler(['r2', 'object', 'put', `${BUCKET}/${clave}`, '--file', archivo, '--content-type', contentType, ...destino()], {
    capturar: true,
  });
}

// -------------------------------------------------------------------- ficha

if (!values.ficha) salir('Falta --ficha con la ruta del JSON de la propiedad.');
const rutaFicha = resolve(values.ficha);
if (!existsSync(rutaFicha)) salir(`No encuentro la ficha ${rutaFicha}.`);

let f;
try {
  f = JSON.parse(readFileSync(rutaFicha, 'utf8'));
} catch (e) {
  salir(`La ficha no es un JSON válido: ${e.message}`);
}

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const numero = (v, porDefecto = 0) => (Number.isFinite(Number(v)) && texto(String(v ?? '')) !== '' ? Number(v) : porDefecto);
const opcional = (v) => (v === null || v === undefined || v === '' ? null : numero(v, null));
const lista = (v) => (Array.isArray(v) ? v.map((x) => texto(String(x))).filter(Boolean) : []);

const operacion = texto(f.operacion);
const tipo = texto(f.tipo);
const condicion = texto(f.condicion) || 'usado';
const comuna = texto(f.comuna);
const moneda = texto(f.precio?.moneda) || 'UF';
const estado = texto(f.estado) || 'BORRADOR';

if (!OPERACIONES.includes(operacion)) salir(`"operacion" tiene que ser ${OPERACIONES.join(' o ')}.`);
if (!TIPOS.includes(tipo)) salir(`"tipo" tiene que ser uno de: ${TIPOS.join(', ')}.`);
if (!CONDICIONES.includes(condicion)) salir(`"condicion" tiene que ser ${CONDICIONES.join(', ')}.`);
if (!MONEDAS.includes(moneda)) salir('"precio.moneda" tiene que ser UF o CLP.');
if (!ESTADOS.includes(estado)) salir('"estado" tiene que ser BORRADOR o PUBLICADA.');
if (!comuna) salir('Falta "comuna".');
// Un 0 es «a consultar»: la columna es NOT NULL y 0 no es un monto posible,
// así que sirve de «todavía no hay valor». El sitio lo muestra como
// «Consultar» y lo deja fuera del filtro y del orden por precio.
if (!(numero(f.precio?.valor, -1) >= 0)) salir('Falta "precio.valor" (0 = a consultar).');

const descripcion = lista(f.descripcion);
const resumen = texto(f.resumen);
if (!resumen) salir('Falta "resumen": es el texto de la tarjeta del listado.');
if (!descripcion.length) salir('Falta "descripcion": un arreglo con los párrafos de la ficha.');

const slugificar = (t) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

const calle = texto(f.calle) || texto(f.direccion).split(/[,\d]/)[0];
const slug = slugificar(texto(f.slug) || [operacion, f.codigo, tipo, comuna, calle].filter(Boolean).join('-'));
if (slug.length < 3) salir('El slug quedó vacío: pon "slug" o "codigo" y "comuna" en la ficha.');

// ------------------------------------------------------------------- fotos

const carpeta = texto(f.carpeta);
if (carpeta && !existsSync(carpeta)) salir(`No encuentro la carpeta ${carpeta}.`);

const rutaDe = (nombre) => (isAbsolute(nombre) ? nombre : join(carpeta, nombre));
const esImagen = (nombre) => /\.(jpe?g|png|webp)$/i.test(nombre);

// Cada foto es un nombre suelto o un objeto { archivo, alt }: el alt describe
// lo que se ve y es lo que lee quien usa lector de pantalla o se queda sin
// imágenes. Sin él la galería arma uno genérico.
const entradasFotos = Array.isArray(f.fotos) && f.fotos.length
  ? f.fotos.map((x) => (typeof x === 'string' ? { archivo: x, alt: '' } : { archivo: texto(x?.archivo), alt: texto(x?.alt) }))
  : carpeta
    ? readdirSync(carpeta).filter(esImagen).sort().map((archivo) => ({ archivo, alt: '' }))
    : [];

for (const foto of entradasFotos) {
  if (!foto.archivo) salir('Una de las fotos no tiene "archivo".');
  if (!existsSync(rutaDe(foto.archivo))) salir(`No encuentro la foto ${rutaDe(foto.archivo)}.`);
}
if (entradasFotos.length > MAX_FOTOS) salir(`Son ${entradasFotos.length} fotos y el máximo es ${MAX_FOTOS}.`);

const nombreVideo = texto(f.video);
if (nombreVideo && !existsSync(rutaDe(nombreVideo))) salir(`No encuentro el video ${rutaDe(nombreVideo)}.`);

// ------------------------------------------------------------- coordenadas

let latitud = opcional(f.latitud);
let longitud = opcional(f.longitud);

if (latitud === null && texto(f.direccion)) {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', texto(f.direccion));
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', '1');
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'cota-clara-ingreso/1.0' } });
    const [lugar] = r.ok ? await r.json() : [];
    if (lugar) {
      latitud = Number(lugar.lat);
      longitud = Number(lugar.lon);
      paso(`Coordenadas de «${texto(f.direccion)}»: ${latitud}, ${longitud}`);
      paso(`  ${lugar.display_name}`);
    }
  } catch {
    paso('No se pudo geocodificar la dirección; sigo sin coordenadas.');
  }
}

if (estado === 'PUBLICADA' && (latitud === null || longitud === null)) {
  // Con "mapa": false se publica a propósito sin coordenadas: es lo que
  // corresponde cuando el aviso no trae dirección y la regla del dueño
  // prohíbe inventar uno. La ficha sale igual, solo que sin área en el mapa.
  if (f.mapa !== false) {
    salir('Una propiedad publicada necesita latitud y longitud, o no saldrá en el mapa. Ponlas en la ficha, o agrega "mapa": false si va sin ubicación, o usa "estado": "BORRADOR".');
  }
  paso('Sin coordenadas y con "mapa": false: la ficha se publica sin área en el mapa de la portada.');
}

// ------------------------------------------------------------------ insert

if (consultar(`SELECT id FROM propiedades WHERE slug = '${slug.replace(/'/g, "''")}';`).length) {
  salir(`Ya hay una propiedad con el slug ${slug}. Cámbialo en la ficha o edita la que existe desde el panel.`);
}

// Un texto vacío es '' y no NULL: sector, orientación y casi todas las
// columnas de texto son NOT NULL con DEFAULT ''. Las que sí aceptan NULL
// (precio_periodo) lo escriben a mano donde se arma la columna.
const sql = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const num = (v) => (v === null || v === undefined ? 'NULL' : String(Number(v)));
const hoy = new Date().toISOString().slice(0, 10);

const columnas = {
  slug: sql(slug),
  titulo: sql(texto(f.titulo)),
  tipo: sql(tipo),
  operacion: sql(operacion),
  condicion: sql(condicion),
  comuna: sql(comuna),
  sector: sql(texto(f.sector)),
  latitud: num(latitud),
  longitud: num(longitud),
  precio_valor: num(f.precio.valor),
  precio_moneda: sql(moneda),
  precio_periodo: operacion === 'arriendo' ? sql('mes') : 'NULL',
  dormitorios: num(numero(f.dormitorios)),
  banos: num(numero(f.banos)),
  estacionamientos: num(numero(f.estacionamientos)),
  bodegas: num(numero(f.bodegas)),
  superficie_util: num(numero(f.superficieUtil)),
  superficie_total: num(numero(f.superficieTotal, numero(f.superficieUtil))),
  terreno: num(opcional(f.terreno)),
  frente: num(opcional(f.frente)),
  fondo: num(opcional(f.fondo)),
  piso: num(opcional(f.piso)),
  orientacion: sql(texto(f.orientacion)),
  anio: num(numero(f.anio)),
  gastos_comunes: num(opcional(f.gastosComunes)),
  etiquetas: sql(JSON.stringify(lista(f.etiquetas))),
  resumen: sql(resumen),
  descripcion: sql(JSON.stringify(descripcion)),
  caracteristicas: sql(JSON.stringify(lista(f.caracteristicas))),
  destacada: f.destacada === true ? '1' : '0',
  publicada: sql(texto(f.publicada) || hoy),
  estado: sql(estado),
  ilustracion_seed: num(numero(f.codigo, 1)),
  ilustracion_tono: sql(texto(f.ilustracionTono) || 'dia'),
};

const insert = `INSERT INTO propiedades (\n  ${Object.keys(columnas).join(',\n  ')}\n) VALUES (\n  ${Object.values(columnas).join(',\n  ')}\n) RETURNING id;`;

console.log(`\n  ${values.seco ? '(seco) ' : ''}Ingresando ${slug} en la base ${values.remote ? 'remota' : 'local'}…\n`);

const [fila] = consultar(insert, { escribe: true });
// En seco no hay fila: se usa un id de mentira para poder mostrar las claves.
const id = fila?.id ?? (values.seco ? 0 : undefined);
if (id === undefined) salir('La base no devolvió el id. Revisa en el panel si la propiedad quedó creada antes de repetir el comando.');
paso(`Propiedad ${id} creada (${estado}).`);

// ------------------------------------------------------- fotos y video a R2

const filasFotos = [];
entradasFotos.forEach((foto, i) => {
  const ext = foto.archivo.split('.').pop().toLowerCase();
  const clave = `propiedades/${id}/${i + 1}-${randomUUID()}.${ext === 'jpeg' ? 'jpg' : ext}`;
  subirAR2(clave, rutaDe(foto.archivo), MIMES[ext]);
  filasFotos.push(`(${num(id)}, ${sql(clave)}, ${sql(foto.alt)}, ${i})`);
  paso(`Foto ${i + 1}/${entradasFotos.length} subida.`);
});

let claveVideo = null;
if (nombreVideo) {
  claveVideo = `videos-propiedades/${slug}/${randomBytes(6).toString('hex')}.mp4`;
  subirAR2(claveVideo, rutaDe(nombreVideo), 'video/mp4');
  paso('Video subido.');
}

const cierre = [
  filasFotos.length ? `INSERT INTO propiedad_fotos (propiedad_id, clave, alt, orden) VALUES\n  ${filasFotos.join(',\n  ')};` : '',
  claveVideo ? `UPDATE propiedades SET video_clave = ${sql(claveVideo)}, actualizado_en = datetime('now') WHERE id = ${num(id)};` : '',
]
  .filter(Boolean)
  .join('\n');

if (cierre) consultar(cierre, { escribe: true });

// ---------------------------------------------------------------- revisión

if (values.remote && !values.seco && estado === 'PUBLICADA') {
  const urls = [
    `${SITIO}/propiedades/${slug}`,
    ...(filasFotos.length ? [`${SITIO}/fotos/propiedades/${id}/${filasFotos[0].split("'")[1].split('/').pop()}`] : []),
    ...(claveVideo ? [`${SITIO}/videos-propiedades/${slug}`] : []),
  ];
  console.log('');
  for (const url of urls) {
    const estadoHttp = await fetch(url, { method: 'HEAD' }).then((r) => r.status).catch(() => 'sin respuesta');
    paso(`${estadoHttp}  ${url}`);
  }
}

console.log(`
  Listo. Propiedad ${id} · ${entradasFotos.length} fotos${claveVideo ? ' · con video' : ''} · ${estado}

    Ficha    ${SITIO}/propiedades/${slug}
    Panel    ${SITIO}/panel/propiedades/${id}
`);
