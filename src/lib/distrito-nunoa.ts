import { segmentos, type Propiedad } from '@/data/properties';
import { filtrarPropiedades, filtrosVacios } from '@/lib/filters';

/**
 * Distrito Ñuñoa: la sección especial que junta todo lo publicado en Ñuñoa,
 * separado por línea. No es una línea más ni un filtro guardado: se arma en
 * cada visita con lo que ya está publicado, así que una ficha nueva en Ñuñoa
 * aparece sola. Puro, sin base ni Next, para probarlo sin el contexto de Cloudflare.
 */
export const DISTRITO = {
  nombre: 'Distrito Ñuñoa',
  comuna: 'Ñuñoa',
  href: '/distrito-nunoa',
} as const;

export type ClaveBloque = 'proyectos' | 'retail' | 'oficinas';

export type BloqueDistrito = {
  clave: ClaveBloque;
  eyebrow: string;
  titulo: string;
  lead: string;
  /** El listado de la línea, ya filtrado por la comuna. */
  verTodos: { href: string; label: string };
  invitacion: { titulo: string; texto: string };
  propiedades: Propiedad[];
};

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
const COMUNA = normalizar(DISTRITO.comuna);

export const esDelDistrito = (p: Propiedad) => normalizar(p.comuna) === COMUNA;

const conComuna = (href: string) => `${href}?comuna=${encodeURIComponent(DISTRITO.comuna)}`;

/**
 * Los tres bloques de la página, en el orden del menú. Una oficina va a
 * «Oficinas» aunque esté cargada en Retail, para que no salga dos veces.
 * Dentro de cada bloque, el mismo orden con que abre el listado.
 */
export function bloquesDistrito(lista: Propiedad[]): BloqueDistrito[] {
  const enDistrito = filtrarPropiedades(lista.filter(esDelDistrito), filtrosVacios);
  const esOficina = (p: Propiedad) => p.tipo === 'oficina' || p.condicion === 'comercial';

  return [
    {
      clave: 'proyectos',
      eyebrow: 'Para invertir',
      titulo: segmentos.nuevo.label,
      lead: 'Departamentos nuevos en Ñuñoa, para vivir o para arrendar.',
      verTodos: { href: conComuna(segmentos.nuevo.href), label: 'Ver los proyectos de Ñuñoa' },
      invitacion: segmentos.nuevo.invitacion,
      propiedades: enDistrito.filter((p) => p.condicion === 'nuevo' && !esOficina(p)),
    },
    {
      clave: 'retail',
      eyebrow: 'Para vivir',
      titulo: segmentos.usado.label,
      lead: 'Departamentos y casas en arriendo y venta, listos para mudarse.',
      verTodos: { href: conComuna(segmentos.usado.href), label: 'Ver todo Retail en Ñuñoa' },
      invitacion: segmentos.usado.invitacion,
      propiedades: enDistrito.filter((p) => p.condicion === 'usado' && !esOficina(p)),
    },
    {
      clave: 'oficinas',
      eyebrow: 'Para trabajar',
      titulo: 'Oficinas y locales',
      lead: 'Oficinas, locales y kioscos en arriendo y venta en la comuna.',
      verTodos: { href: conComuna(segmentos.comercial.href), label: 'Ver lo comercial en Ñuñoa' },
      invitacion: segmentos.comercial.invitacion,
      propiedades: enDistrito.filter(esOficina),
    },
  ];
}
