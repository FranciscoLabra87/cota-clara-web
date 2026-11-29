import { cookies } from 'next/headers';
import { callbackAmbito } from '@/lib/ambito-config';
import { leerFlujoAmbito, rutaFlujoAmbito } from '@/lib/ambito-flujo';
import { emitirCodigoAmbito } from '@/lib/ambito-identidad';
import { obtenerDB } from '@/lib/db';
import { COOKIE_SESION, sesionEnBase } from '@/lib/sesion';

const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' };

function irA(destino: string) {
  return new Response(null, { status: 303, headers: { ...headers, Location: destino } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const flujo = leerFlujoAmbito({ state: params.get('state'), challenge: params.get('challenge') });
  if (!flujo) return new Response('Vuelve a iniciar el acceso desde Ámbito.', { status: 400, headers });
  const callback = await callbackAmbito();
  if (!callback) return new Response('El acceso a Ámbito no está disponible en este momento.', { status: 503, headers });

  const tokenCota = (await cookies()).get(COOKIE_SESION)?.value;
  if (!tokenCota) return irA(rutaFlujoAmbito('/acceso', flujo));

  const db = await obtenerDB();
  const sesion = await sesionEnBase(db, tokenCota);
  if (!sesion) return irA(rutaFlujoAmbito('/acceso', flujo));
  if (sesion.password_temporal) return irA(rutaFlujoAmbito('/panel/clave', flujo));

  const code = await emitirCodigoAmbito(db, tokenCota, flujo.challenge);
  if (!code) return irA(rutaFlujoAmbito('/acceso', flujo));
  callback.searchParams.set('code', code);
  callback.searchParams.set('state', flujo.state);
  return irA(callback.href);
}

export function HEAD() {
  return new Response(null, { headers });
}
