import { esTokenAmbito } from './ambito-flujo';
import { hashToken } from './crypto';

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tokenAleatorio() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

async function desafioDe(verifier: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

export async function emitirCodigoAmbito(db: D1Database, tokenCota: string, challenge: string) {
  const code = tokenAleatorio();
  const [codigoHash, tokenHash] = await Promise.all([hashToken(code), hashToken(tokenCota)]);
  const [, insercion] = await db.batch([
    db.prepare(`DELETE FROM ambito_codigos WHERE expira_en <= datetime('now')`),
    db
      .prepare(
        `INSERT INTO ambito_codigos (codigo_hash, desafio, sesion_cota, expira_en)
         SELECT ?, ?, s.token, datetime('now', '+90 seconds') FROM sesiones s
         JOIN usuarios u ON u.id = s.usuario_id
         WHERE s.token = ? AND s.expira_en > datetime('now') AND u.activo = 1 AND u.password_temporal = 0
         RETURNING codigo_hash`,
      )
      .bind(codigoHash, challenge, tokenHash),
  ]);
  return insercion.results.length ? code : null;
}

export async function canjearCodigoAmbito(db: D1Database, code: unknown, verifier: unknown) {
  if (!esTokenAmbito(code) || typeof verifier !== 'string' || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return null;

  const token = tokenAleatorio();
  const [codigoHash, challenge, tokenHash] = await Promise.all([hashToken(code), desafioDe(verifier), hashToken(token)]);

  // Las dos sentencias se ejecutan juntas en D1. Un segundo canje del mismo
  // código ya no encuentra una fila, incluso si llega en paralelo al primero.
  const [insercion] = await db.batch<{ expiresIn: number }>([
    db
      .prepare(
        `INSERT INTO ambito_sesiones (token_hash, sesion_cota, expira_en)
         SELECT ?, s.token, s.expira_en FROM ambito_codigos c
         JOIN sesiones s ON s.token = c.sesion_cota
         JOIN usuarios u ON u.id = s.usuario_id
         WHERE c.codigo_hash = ? AND c.desafio = ? AND c.expira_en > datetime('now')
           AND s.expira_en > datetime('now') AND u.activo = 1 AND u.password_temporal = 0
         RETURNING unixepoch(expira_en) - unixepoch() AS expiresIn`,
      )
      .bind(tokenHash, codigoHash, challenge),
    db.prepare(`DELETE FROM ambito_codigos WHERE codigo_hash = ? AND desafio = ?`).bind(codigoHash, challenge),
  ]);
  const sesion = insercion.results[0];
  return sesion ? { token, expiresIn: sesion.expiresIn } : null;
}

export async function sesionAmbito(db: D1Database, token: unknown) {
  if (!esTokenAmbito(token)) return null;
  return db
    .prepare(
      `SELECT u.nombre FROM ambito_sesiones a
       JOIN sesiones s ON s.token = a.sesion_cota
       JOIN usuarios u ON u.id = s.usuario_id
       WHERE a.token_hash = ? AND a.expira_en > datetime('now') AND s.expira_en > datetime('now')
         AND u.activo = 1 AND u.password_temporal = 0`,
    )
    .bind(await hashToken(token))
    .first<{ nombre: string }>();
}

export async function cerrarSesionAmbito(db: D1Database, token: unknown) {
  if (!esTokenAmbito(token)) return;
  await db.prepare(`DELETE FROM ambito_sesiones WHERE token_hash = ?`).bind(await hashToken(token)).run();
}
