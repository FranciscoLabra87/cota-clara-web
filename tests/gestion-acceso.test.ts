import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exigirGestionApi, modulosGestion } from '@/lib/gestion/acceso';
import { pedir, sesionDePrueba } from './sesion';

const variables = vi.hoisted(() => ({
  GESTION_DIFUSION_HABILITADA: 'false',
  GESTION_META_HABILITADA: 'false',
}));

vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: () => ({ env: { DB: env.DB, ...variables } }),
}));

const url = '/api/panel/difusion/1';

beforeEach(() => {
  variables.GESTION_DIFUSION_HABILITADA = 'true';
  variables.GESTION_META_HABILITADA = 'false';
});

describe('acceso a módulos de gestión', () => {
  it('lee cada interruptor en Cloudflare y exige activación explícita', async () => {
    variables.GESTION_DIFUSION_HABILITADA = '1';
    variables.GESTION_META_HABILITADA = 'true';
    expect(await modulosGestion()).toEqual({ difusion: false, meta: true });
  });

  it('rechaza sesiones ausentes, temporales o revocadas antes de entrar al módulo', async () => {
    const temporal = await sesionDePrueba({ claveTemporal: true });
    const revocada = await sesionDePrueba({ activo: false });
    for (const [cookie, status] of [[null, 401], [temporal.cookie, 403], [revocada.cookie, 401]] as const) {
      const acceso = await exigirGestionApi(pedir(url, cookie), 'difusion');
      expect(acceso.ok ? 200 : acceso.respuesta.status).toBe(status);
    }
  });

  it('oculta el módulo deshabilitado a usuarios con una sesión válida', async () => {
    const { cookie } = await sesionDePrueba();
    const acceso = await exigirGestionApi(pedir('/api/panel/meta', cookie), 'meta');
    expect(acceso.ok ? 200 : acceso.respuesta.status).toBe(404);
  });

  it('permite lectura a editores y restringe mutaciones de difusión al administrador', async () => {
    const { cookie } = await sesionDePrueba({ rol: 'EDITOR' });
    const lectura = await exigirGestionApi(pedir(url, cookie), 'difusion');
    const escritura = await exigirGestionApi(
      pedir(url, cookie, { method: 'POST', headers: { Origin: 'http://localhost' } }),
      'difusion',
      { escritura: true, soloAdmin: true },
    );
    expect(lectura.ok).toBe(true);
    expect(escritura.ok ? 200 : escritura.respuesta.status).toBe(403);
  });

  it('exige el origen exacto en escrituras con cookie, incluido el puerto', async () => {
    const { cookie } = await sesionDePrueba();
    const opciones = { escritura: true, soloAdmin: true };
    for (const origin of [null, 'null', 'http://localhost:3000', 'https://externo.example']) {
      const headers = new Headers(origin === null ? undefined : { Origin: origin });
      const acceso = await exigirGestionApi(pedir(url, cookie, { method: 'POST', headers }), 'difusion', opciones);
      expect(acceso.ok ? 200 : acceso.respuesta.status).toBe(403);
    }
    const acceso = await exigirGestionApi(
      pedir(url, cookie, { method: 'POST', headers: { Origin: 'http://localhost' } }),
      'difusion',
      opciones,
    );
    expect(acceso.ok).toBe(true);
  });
});
