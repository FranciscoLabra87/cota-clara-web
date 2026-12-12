import { env } from 'cloudflare:workers';
import { expect, it } from 'vitest';

function revision() {
  return env.DB.prepare('SELECT revision FROM inventario_publico_revision WHERE id = 1').first<number>('revision');
}

function insertarPropiedad(estado: 'PUBLICADA' | 'BORRADOR') {
  return env.DB.prepare(
    `INSERT INTO propiedades (slug, tipo, operacion, comuna, precio_valor, precio_moneda, publicada, estado, condicion)
     VALUES ('propiedad-prueba', 'departamento', 'venta', 'Santiago', 6800, 'UF', '2026-12-12', ?, 'nuevo')
     RETURNING id`,
  ).bind(estado).first<number>('id');
}

it('detecta la publicación, los cambios visibles, la baja y la eliminación', async () => {
  const inicial = (await revision())!;
  const id = await insertarPropiedad('BORRADOR');
  await env.DB.prepare("UPDATE propiedades SET titulo = 'Borrador' WHERE id = ?").bind(id).run();
  expect(await revision()).toBe(inicial);

  await env.DB.prepare("UPDATE propiedades SET estado = 'PUBLICADA' WHERE id = ?").bind(id).run();
  await env.DB.prepare("UPDATE propiedades SET slug = 'nuevo-slug' WHERE id = ?").bind(id).run();
  await env.DB.prepare("UPDATE propiedades SET baja_en = datetime('now') WHERE id = ?").bind(id).run();
  expect(await revision()).toBe(inicial + 3);

  await env.DB.prepare('UPDATE propiedades SET baja_en = NULL WHERE id = ?').bind(id).run();
  await env.DB.prepare("INSERT INTO propiedad_fotos (propiedad_id, clave) VALUES (?, 'fachada.webp')").bind(id).run();
  await env.DB.prepare('DELETE FROM propiedades WHERE id = ?').bind(id).run();
  expect(await revision()).toBe(inicial + 6);
  expect(await env.DB.prepare('SELECT id FROM propiedad_fotos WHERE propiedad_id = ?').bind(id).first()).toBeNull();
});

it.each([
  {
    tabla: 'propiedad_fotos',
    insert: "INSERT INTO propiedad_fotos (propiedad_id, clave) VALUES (?, 'foto.webp')",
    update: "UPDATE propiedad_fotos SET alt = 'Fachada' WHERE propiedad_id = ?",
  },
  {
    tabla: 'tipologias',
    insert: "INSERT INTO tipologias (propiedad_id, codigo) VALUES (?, '2D')",
    update: "UPDATE tipologias SET codigo = '2D/2B' WHERE propiedad_id = ?",
  },
  {
    tabla: 'unidades',
    insert: "INSERT INTO unidades (propiedad_id, numero, precio_uf) VALUES (?, '301', 6800)",
    update: "UPDATE unidades SET estado = 'reservada' WHERE propiedad_id = ?",
  },
])('detecta los cambios de $tabla cuando la propiedad está publicada', async ({ tabla, insert, update }) => {
  const inicial = (await revision())!;
  const id = await insertarPropiedad('PUBLICADA');
  expect(await revision()).toBe(inicial + 1);

  await env.DB.prepare(insert).bind(id).run();
  await env.DB.prepare(update).bind(id).run();
  await env.DB.prepare(`DELETE FROM ${tabla} WHERE propiedad_id = ?`).bind(id).run();
  expect(await revision()).toBe(inicial + 4);
});

it('no cambia con fotos de borradores o visitas al sitio', async () => {
  const id = await insertarPropiedad('BORRADOR');
  const inicial = await revision();
  await env.DB.prepare("INSERT INTO propiedad_fotos (propiedad_id, clave) VALUES (?, 'borrador.webp')").bind(id).run();
  await env.DB.prepare("INSERT INTO propiedad_visitas (propiedad_id, dia, total) VALUES (?, '2026-12-12', 1)").bind(id).run();
  await env.DB.prepare('DELETE FROM propiedades WHERE id = ?').bind(id).run();
  expect(await revision()).toBe(inicial);
});
