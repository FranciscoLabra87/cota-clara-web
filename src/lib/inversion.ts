import { CREDITO_REFERENCIAL } from './ficha-comercial-contenido';

/**
 * Los números del inversionista de la ficha de un proyecto: pie, dividendo y,
 * si se conoce el arriendo, la rentabilidad bruta. Usa los mismos supuestos de
 * crédito que el simulador y la ficha comercial (`CREDITO_REFERENCIAL`), para
 * que los tres digan lo mismo. Todo en UF. Puro, para probarlo sin Next.
 */
export type NumerosInversion = {
  precio: number;
  porcentajePie: number;
  pie: number;
  plazo: number;
  tasa: number;
  /** Dividendo mensual del crédito por el resto del precio. */
  dividendo: number;
  arriendo?: number;
  /** Arriendo de un año sobre el precio, en porcentaje. */
  rentabilidadBruta?: number;
};

export function numerosInversion(precioUF: number, arriendoUF?: number): NumerosInversion | null {
  if (!Number.isFinite(precioUF) || precioUF <= 0) return null;
  const { pie: porcentajePie, plazo, tasa } = CREDITO_REFERENCIAL;
  const pie = (precioUF * porcentajePie) / 100;
  const mensual = tasa / 100 / 12;
  const dividendo = ((precioUF - pie) * mensual) / (1 - Math.pow(1 + mensual, -plazo * 12));
  const numeros: NumerosInversion = { precio: precioUF, porcentajePie, pie, plazo, tasa, dividendo };
  if (arriendoUF != null && Number.isFinite(arriendoUF) && arriendoUF > 0) {
    numeros.arriendo = arriendoUF;
    numeros.rentabilidadBruta = ((arriendoUF * 12) / precioUF) * 100;
  }
  return numeros;
}
