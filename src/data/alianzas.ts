// Inmobiliarias con las que Cota Clara vende un proyecto en alianza. La ficha y
// la tarjeta del listado muestran su logo. Va por slug y no por id para que
// valga igual en la base local y en la real: si se cambia el slug desde el
// panel, hay que cambiarlo también acá.

// `horizontal` es para un logo apaisado: a la altura de uno cuadrado quedaría
// el doble de ancho que la tarjeta, así que se dibuja más bajo.
export type Alianza = { nombre: string; logo: string; ancho: number; alto: number; horizontal?: boolean };

const ALIANZAS: Record<string, Alianza> = {
  'proyecto-live-nunoa': { nombre: 'FAI Inmobiliaria', logo: '/images/alianzas/fai.png', ancho: 226, alto: 205 },
  '201760-proyecto-eco-estacion': {
    nombre: 'Inmobiliaria Fundamenta',
    logo: '/images/alianzas/fundamenta.svg',
    ancho: 184,
    alto: 40,
    horizontal: true,
  },
};

export const alianzaDe = (slug: string): Alianza | undefined => ALIANZAS[slug];
