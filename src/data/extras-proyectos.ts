// Lo que la ficha de un proyecto muestra además del aviso: los beneficios que
// ofrece la inmobiliaria, los recorridos virtuales y las distancias a lo que
// queda cerca. Va por slug, como las alianzas, para que valga igual en la base
// local y en la real: si se cambia el slug desde el panel, hay que cambiarlo
// también acá.
//
// Las distancias no dicen la dirección: son en línea recta a lugares conocidos,
// para que la ficha siga sin publicar la calle (ver CLAUDE.md).

export type Beneficio = { valor: string; texto: string };
export type Recorrido = { titulo: string; url: string };
export type Distancia = { lugar: string; distancia: string };

export type ExtrasProyecto = {
  beneficios?: { titulo: string; items: Beneficio[]; nota: string };
  /** En cuántas cuotas, como máximo, se puede pagar el pie. */
  cuotasPie?: number;
  /** Arriendo mensual estimado en UF. Con él la ficha muestra la rentabilidad bruta. */
  arriendoUF?: number;
  recorridos?: Recorrido[];
  distancias?: Distancia[];
};

const EXTRAS: Record<string, ExtrasProyecto> = {
  '201760-proyecto-eco-estacion': {
    beneficios: {
      titulo: 'Beneficios del convenio con Fundamenta',
      items: [
        { valor: '24 meses', texto: 'de arriendo garantizado' },
        { valor: '230 UF', texto: 'de devolución, como máximo' },
        { valor: '30 UF', texto: 'para gastos operacionales, como máximo' },
        { valor: '48 cuotas', texto: 'para pagar el pie, como máximo' },
      ],
      nota: 'Beneficios de Inmobiliaria Fundamenta, sujetos a la unidad y a sus condiciones vigentes. Te confirmamos cuáles aplican antes de reservar.',
    },
    cuotasPie: 48,
    recorridos: [
      { titulo: '1 dormitorio · 1 baño', url: 'https://my.matterport.com/show/?m=eUDzY3pT6pH' },
      { titulo: '2 dormitorios · 1 baño', url: 'https://my.matterport.com/show/?m=pTzUqVdKeYv' },
      { titulo: '2 dormitorios · 2 baños', url: 'https://my.matterport.com/show/?m=zUX8NedhjaG' },
    ],
    distancias: [
      { lugar: 'Metro San Alberto Hurtado, Línea 1', distancia: '500 m' },
      { lugar: 'Supermercado', distancia: '600 m' },
      { lugar: 'Universidad de Santiago', distancia: '800 m' },
      { lugar: 'Terminal de buses', distancia: '1,5 km' },
    ],
  },
};

export const extrasDe = (slug: string): ExtrasProyecto | undefined => EXTRAS[slug];
