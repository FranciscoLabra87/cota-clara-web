import { getCloudflareContext } from '@opennextjs/cloudflare';
import { validarCallbackAmbito } from './ambito-flujo';

export async function callbackAmbito() {
  const { env } = await getCloudflareContext({ async: true });
  return validarCallbackAmbito((env as CloudflareEnv & { AMBITO_CALLBACK_URL?: string }).AMBITO_CALLBACK_URL);
}
