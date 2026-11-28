export type FlujoAmbito = { state: string; challenge: string };

export type ParametrosAmbito = {
  state?: string | string[] | null;
  challenge?: string | string[] | null;
};

export function esTokenAmbito(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[A-Za-z0-9_-]{43}$/.test(valor);
}

export function leerFlujoAmbito({ state, challenge }: ParametrosAmbito): FlujoAmbito | null {
  if (typeof state !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(state) || !esTokenAmbito(challenge)) return null;
  return { state, challenge };
}

export function rutaFlujoAmbito(ruta: '/acceso' | '/panel/clave' | '/acceso/ambito/continuar', flujo: FlujoAmbito) {
  return `${ruta}?${new URLSearchParams(flujo)}`;
}

export function validarCallbackAmbito(valor: unknown): URL | null {
  if (typeof valor !== 'string' || !valor) return null;
  try {
    const url = new URL(valor);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null;
    if (url.username || url.password || url.search || url.hash) return null;
    return url;
  } catch {
    return null;
  }
}
