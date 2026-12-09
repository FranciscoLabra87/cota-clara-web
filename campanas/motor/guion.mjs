/**
 * El guión del video: qué se ve en cada segundo.
 *
 * Son 28 segundos a 30 cuadros, verticales. La estructura es la misma que va a
 * usar cada proyecto: gancho, presentación, beneficios, experiencia, llamado a
 * la acción y cierre institucional.
 *
 * Todo lo que se dice está escrito en pantalla: el video tiene que entenderse
 * con el sonido apagado, que es como lo ve la mayoría en Meta.
 */

export const FPS = 30;
export const DURACION = 28;
export const ANCHO = 1080;
export const ALTO = 1920;

/** Lo que tapa la interfaz de Reels: nada importante fuera de esta franja. */
export const SEGURO = { arriba: 250, abajo: 340 };

export function escenas(p, c) {
  // Las fotos las elige el copy de cada proyecto; el fallback es por si falta.
  const fachada = c.impacto.foto ?? (p.imagenes.fachada ?? p.imagenes.arquitectura[0]).archivo;
  const entorno = c.ubicacion.foto ?? (p.imagenes.entorno[0] ?? p.imagenes.arquitectura[0]).archivo;
  const vistas = c.arquitectura.fotos ?? p.imagenes.arquitectura.map((i) => i.archivo);
  const planos = c.arquitectura.planos ?? [
    { foto: vistas[1], rotulo: 'Interiores' },
    { foto: vistas[2], rotulo: 'Gimnasio y pista de trote' },
    { foto: vistas[3], rotulo: 'Dormitorios' },
    { foto: vistas[4], rotulo: 'Quinchos y piscina' },
  ];

  return [
    {
      id: 'gancho',
      desde: 0,
      hasta: 7,
      foto: fachada,
      // Un solo plano para los siete primeros segundos: el texto cambia, la
      // fachada no. Un corte acá partiría el reconocimiento del proyecto.
      zoom: [1.0, 1.08],
      centro: [0.5, 0.42],
      textos: [
        { desde: 0.3, hasta: 3.0, tipo: 'gancho', rotulo: c.impacto.rotulo, titular: c.impacto.dato },
        {
          desde: 3.0,
          hasta: 7.0,
          tipo: 'presentacion',
          titular: c.impacto.titular,
          bajada: c.impacto.bajada,
        },
      ],
    },
    {
      id: 'beneficios',
      desde: 7,
      hasta: 13,
      foto: c.beneficios.foto ?? vistas[0],
      recorte: 'banda',
      zoom: [1.04, 1.0],
      textos: [{ desde: 7.2, hasta: 13, tipo: 'beneficios', items: p.beneficios }],
    },
    {
      id: 'experiencia',
      desde: 13,
      hasta: 20,
      planos,
    },
    {
      id: 'llamado',
      desde: 20,
      hasta: 25,
      foto: entorno,
      zoom: [1.06, 1.0],
      centro: [0.5, 0.38],
      textos: [
        {
          desde: 20.3,
          hasta: 25,
          tipo: 'llamado',
          titular: c.ubicacion.titular,
          cuerpo: 'Te mandamos los valores y las unidades disponibles.',
          boton: c.conversion.boton,
        },
      ],
    },
    { id: 'cierre', desde: 25, hasta: 28, tipo: 'cierre' },
  ];
}

/** Suavizado: entra rápido y frena. */
export function suave(t) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
}

/** Opacidad de un texto que entra y sale. */
export function aparecer(t, desde, hasta, entrada = 0.45, salida = 0.3) {
  if (t < desde || t > hasta) return 0;
  const dentro = Math.min(1, (t - desde) / entrada);
  const fuera = Math.min(1, (hasta - t) / salida);
  return Math.min(dentro, fuera);
}
