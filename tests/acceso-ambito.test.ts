import { env } from 'cloudflare:workers';
import { createExecutionContext } from 'cloudflare:test';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emitirCodigoAmbito } from '@/lib/ambito-identidad';
import { AmbitoIdentity } from '@/lib/ambito-worker';
import { comoJson, pedir, sesionDePrueba } from './sesion';

const simulacion = vi.hoisted(() => ({ tokenCota: '' }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () => (simulacion.tokenCota ? { value: simulacion.tokenCota } : undefined),
  }),
}));
vi.mock('@/lib/db', () => ({ obtenerDB: async () => env.DB }));
vi.mock('@/lib/ambito-config', () => ({ callbackAmbito: async () => new URL('https://ambito.example/acceso/callback') }));

const { GET: continuar } = await import('../src/app/acceso/ambito/continuar/route');

// Par verifier/S256 del apéndice B de RFC 7636.
const VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
const STATE = 'A'.repeat(43);
const CONSULTA = `state=${STATE}&challenge=${CHALLENGE}`;

function servicio(path: '/exchange' | '/session' | '/logout', datos: unknown) {
  const worker = new AmbitoIdentity(createExecutionContext(), env);
  return worker.fetch(pedir(path, null, comoJson(datos)));
}

async function canjeValido(tokenCota: string) {
  const code = await emitirCodigoAmbito(env.DB, tokenCota, CHALLENGE);
  expect(code).toBeTruthy();
  const res = await servicio('/exchange', { code, verifier: VERIFIER });
  expect(res.status).toBe(200);
  return res.json() as Promise<{ token: string; expiresIn: number }>;
}

beforeEach(() => {
  simulacion.tokenCota = '';
});

describe('acceso a Ámbito', () => {
  it('conserva la solicitud al entrar a Cota Clara y al pedir el cambio de clave', async () => {
    const request = pedir(`/acceso/ambito/continuar?${CONSULTA}`, null);
    expect((await continuar(request)).headers.get('Location')).toBe(`/acceso?${CONSULTA}`);

    simulacion.tokenCota = (await sesionDePrueba({ claveTemporal: true })).token;
    expect((await continuar(request)).headers.get('Location')).toBe(`/panel/clave?${CONSULTA}`);
    expect(await emitirCodigoAmbito(env.DB, simulacion.tokenCota, CHALLENGE)).toBeNull();
  });

  it('envía un código nuevo al destino configurado con el estado recibido', async () => {
    simulacion.tokenCota = (await sesionDePrueba()).token;
    const res = await continuar(pedir(`/acceso/ambito/continuar?${CONSULTA}&redirect_uri=https://otro.example`, null));
    expect(res.status).toBe(303);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const destino = new URL(res.headers.get('Location')!);
    expect(destino.origin + destino.pathname).toBe('https://ambito.example/acceso/callback');
    expect(destino.searchParams.get('state')).toBe(STATE);
    expect(destino.searchParams.get('code')).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('exige el verificador correcto y consume el código una sola vez', async () => {
    const { token } = await sesionDePrueba();
    const code = await emitirCodigoAmbito(env.DB, token, CHALLENGE);
    expect((await servicio('/exchange', { code, verifier: 'B'.repeat(43) })).status).toBe(401);
    const resultados = await Promise.all([
      servicio('/exchange', { code, verifier: VERIFIER }),
      servicio('/exchange', { code, verifier: VERIFIER }),
    ]);
    expect(resultados.map((res) => res.status).sort()).toEqual([200, 401]);
    const datos = await resultados.find((res) => res.ok)!.json() as { token: string; expiresIn: number };
    expect(datos.token).not.toBe(token);
    expect(datos.expiresIn).toBeGreaterThan(0);
    expect(datos.expiresIn).toBeLessThanOrEqual(7 * 24 * 60 * 60);
  });

  it('rechaza un código vencido', async () => {
    const { token } = await sesionDePrueba();
    const code = await emitirCodigoAmbito(env.DB, token, CHALLENGE);
    await env.DB.prepare("UPDATE ambito_codigos SET expira_en = datetime('now', '-1 second')").run();
    expect((await servicio('/exchange', { code, verifier: VERIFIER })).status).toBe(401);
  });

  it('devuelve el nombre e invalida el acceso si se da de baja la cuenta de origen', async () => {
    const { usuarioId, token: tokenCota } = await sesionDePrueba();
    const { token } = await canjeValido(tokenCota);
    const res = await servicio('/session', { token });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ nombre: expect.stringMatching(/^Persona /) });

    await env.DB.prepare('UPDATE usuarios SET activo = 0 WHERE id = ?').bind(usuarioId).run();
    expect((await servicio('/session', { token })).status).toBe(401);
  });

  it('revoca Ámbito por separado y al cerrar su sesión de origen', async () => {
    const { token: tokenCota } = await sesionDePrueba();
    const primera = await canjeValido(tokenCota);
    expect((await servicio('/logout', { token: primera.token })).status).toBe(204);
    expect((await servicio('/session', { token: primera.token })).status).toBe(401);

    const segunda = await canjeValido(tokenCota);
    await env.DB.prepare('DELETE FROM sesiones').run();
    expect((await servicio('/session', { token: segunda.token })).status).toBe(401);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM ambito_sesiones').first('n')).toBe(0);
  });
});
