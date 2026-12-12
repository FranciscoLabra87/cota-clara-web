import { env } from 'cloudflare:workers';
import { beforeEach } from 'vitest';
import esquema from '../db/schema.sql?raw';

// Las pruebas corren contra el mismo db/schema.sql que se aplica en D1, no
// contra una copia: si el esquema cambia y rompe una consulta, se cae acá.
//
// Los triggers se preparan completos, incluidos los puntos y coma hasta END.
// El resto del esquema usa ';' solo al final de la sentencia, salvo comentarios.
const sinComentarios = esquema
  .split(/\r?\n/)
  .map((linea) => linea.replace(/--.*$/, ''))
  .join('\n');
const sentencias = sinComentarios.match(/CREATE TRIGGER\b[\s\S]*?\nEND\s*;|[^;\s][^;]*;/gi) ?? [];

beforeEach(async () => {
  await env.DB.batch(sentencias.map((s) => env.DB.prepare(s)));

  // La base vive todo el archivo de pruebas, así que se vacía antes de cada
  // una: si no, el UNIQUE de los slugs se cae en la segunda. Se buscan las
  // tablas de datos sin eliminar la fila de control que crea el esquema.
  const { results } = await env.DB.prepare(
    `SELECT name FROM sqlite_master
     WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'
       AND name <> 'inventario_publico_revision'`,
  ).all<{ name: string }>();
  await env.DB.batch(results.map((t) => env.DB.prepare(`DELETE FROM ${t.name}`)));

  // El bucket también: si no, una prueba ve las fotos que dejó la anterior y
  // deja de servir para comprobar que una subida rechazada no escribe nada.
  const { objects } = await env.FOTOS.list();
  if (objects.length) await env.FOTOS.delete(objects.map((o) => o.key));
});
