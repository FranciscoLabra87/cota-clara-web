import { WorkerEntrypoint } from 'cloudflare:workers';
import { canjearCodigoAmbito, cerrarSesionAmbito, sesionAmbito } from './ambito-identidad';

const headers = { 'Cache-Control': 'no-store' };

function identidad(datos: unknown) {
  return datos ? Response.json(datos, { headers }) : new Response(null, { status: 401, headers });
}

export class AmbitoIdentity extends WorkerEntrypoint<CloudflareEnv> {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST' } });
    const pathname = new URL(request.url).pathname;
    const body = (await request.json().catch(() => null)) as { code?: unknown; verifier?: unknown; token?: unknown } | null;

    switch (pathname) {
      case '/exchange':
        return identidad(await canjearCodigoAmbito(this.env.DB, body?.code, body?.verifier));
      case '/session':
        return identidad(await sesionAmbito(this.env.DB, body?.token));
      case '/logout':
        await cerrarSesionAmbito(this.env.DB, body?.token);
        return new Response(null, { status: 204, headers });
      default:
        return new Response(null, { status: 404, headers });
    }
  }
}
