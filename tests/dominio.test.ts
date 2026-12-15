import { describe, expect, it } from 'vitest';
import { esDominioPublico, redireccionCanonica } from '@/lib/dominio';

describe('dominio público', () => {
  it('reconoce el dominio del sitio con y sin www', () => {
    expect(esDominioPublico('www.cotaclara.cl')).toBe(true);
    expect(esDominioPublico('cotaclara.cl')).toBe(true);
    expect(esDominioPublico('WWW.CotaClara.cl')).toBe(true);
    expect(esDominioPublico('www.cotaclara.cl:443')).toBe(true);
  });

  it('deja fuera la dirección de Cloudflare y el desarrollo local', () => {
    expect(esDominioPublico('cota-clara-web.franciscolabra87.workers.dev')).toBe(false);
    expect(esDominioPublico('localhost:3000')).toBe(false);
    expect(esDominioPublico('127.0.0.1')).toBe(false);
  });

  it('no se deja engañar por un host que solo contiene el dominio', () => {
    expect(esDominioPublico('cotaclara.cl.evil.example')).toBe(false);
    expect(esDominioPublico('falso-cotaclara.cl')).toBe(false);
    expect(esDominioPublico('staging.cotaclara.cl')).toBe(false);
  });

  it('sin host, por las dudas, no es público', () => {
    expect(esDominioPublico(null)).toBe(false);
    expect(esDominioPublico(undefined)).toBe(false);
    expect(esDominioPublico('')).toBe(false);
  });
});

describe('redirección a la dirección canónica', () => {
  it('manda lo que llega sin www o por http a https://www, con la misma ruta y parámetros', () => {
    expect(redireccionCanonica('https://cotaclara.cl/')).toBe('https://www.cotaclara.cl/');
    expect(redireccionCanonica('http://www.cotaclara.cl/retail')).toBe('https://www.cotaclara.cl/retail');
    expect(redireccionCanonica('http://cotaclara.cl/propiedades/casa-macul?b=AB12CD34&utm_source=meta')).toBe(
      'https://www.cotaclara.cl/propiedades/casa-macul?b=AB12CD34&utm_source=meta',
    );
    expect(redireccionCanonica('https://CotaClara.cl/propietarios')).toBe('https://www.cotaclara.cl/propietarios');
  });

  it('deja pasar la dirección canónica', () => {
    expect(redireccionCanonica('https://www.cotaclara.cl/')).toBeNull();
    expect(redireccionCanonica('https://www.cotaclara.cl:443/sitemap.xml')).toBeNull();
    expect(redireccionCanonica('https://www.cotaclara.cl/api/contacto')).toBeNull();
  });

  it('no toca la dirección de Cloudflare ni el desarrollo local', () => {
    expect(redireccionCanonica('https://cota-clara-web.franciscolabra87.workers.dev/')).toBeNull();
    expect(redireccionCanonica('http://localhost:3000/')).toBeNull();
    expect(redireccionCanonica('https://staging.cotaclara.cl/')).toBeNull();
  });
});
