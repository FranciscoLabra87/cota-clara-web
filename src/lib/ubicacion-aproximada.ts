/**
 * Ubicación aproximada para el mapa público.
 *
 * Regla del dueño: una ficha nunca publica calle, número ni rol, y el mapa
 * muestra solo la comuna o un área aproximada. Un pin exacto es la dirección
 * escrita de otra forma: con el callejero de OpenStreetMap debajo, basta
 * acercar para leer el nombre de la calle y el número.
 *
 * Por eso las coordenadas se redondean a una cuadrícula de ~1 km y lo que se
 * dibuja es un círculo, no un punto. El redondeo se hace en el servidor: así
 * la coordenada exacta no viaja al navegador ni queda en el HTML, que es
 * donde cualquiera puede leerla. El panel y las fichas en PDF siguen usando
 * la coordenada real, que es del equipo.
 */

/** Alto de la celda en grados: 0,009° ≈ 1,0 km. */
const PASO_LAT = 0.009;
/** Ancho de la celda en grados, a la latitud de Chile central: 0,011° ≈ 1,0 km. */
const PASO_LON = 0.011;

/**
 * Radio del círculo, en metros. Tiene que cubrir la media diagonal de la celda
 * (~0,71 km) para que el punto real quede siempre dentro de lo dibujado; si no,
 * el borde del círculo acotaría la búsqueda en vez de ensancharla.
 */
export const RADIO_APROXIMADO_M = 750;

const alCentro = (valor: number, paso: number) => Math.round(valor / paso) * paso;

/** La coordenada llevada al centro de su celda, con los decimales justos. */
export function aproximarUbicacion(latitud: number, longitud: number): { latitud: number; longitud: number } {
  return {
    latitud: Number(alCentro(latitud, PASO_LAT).toFixed(5)),
    longitud: Number(alCentro(longitud, PASO_LON).toFixed(5)),
  };
}
