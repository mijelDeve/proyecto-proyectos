import { exito, fallo, type Resultado } from './resultado';

export const MONEDAS = ['PEN', 'USD'] as const;
export type Moneda = (typeof MONEDAS)[number];

/** Monto en la unidad mínima (céntimos o centavos), siempre entero, con su moneda. */
export interface Dinero {
  readonly centimos: number;
  readonly moneda: Moneda;
}

export type ErrorDeDinero = 'monto_no_entero' | 'monedas_distintas';

export function dinero(centimos: number, moneda: Moneda): Resultado<Dinero, ErrorDeDinero> {
  return Number.isSafeInteger(centimos) ? exito({ centimos, moneda }) : fallo('monto_no_entero');
}

/** No se suman monedas distintas. */
export function sumar(a: Dinero, b: Dinero): Resultado<Dinero, ErrorDeDinero> {
  if (a.moneda !== b.moneda) return fallo('monedas_distintas');
  return exito({ centimos: a.centimos + b.centimos, moneda: a.moneda });
}

export function restar(a: Dinero, b: Dinero): Resultado<Dinero, ErrorDeDinero> {
  return sumar(a, { centimos: -b.centimos, moneda: b.moneda });
}
