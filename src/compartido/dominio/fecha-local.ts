import { exito, fallo, type Resultado } from './resultado';

/**
 * Día del calendario sin hora ni zona horaria, en formato `YYYY-MM-DD`.
 * Nunca se convierte a `Date` con zona: los cálculos se hacen en días julianos enteros.
 */
export type FechaLocal = string & { readonly __marca: 'FechaLocal' };

const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function esBisiesto(anio: number): boolean {
  return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
}

export function diasDelMes(anio: number, mes: number): number {
  if (mes === 2) return esBisiesto(anio) ? 29 : 28;
  return [4, 6, 9, 11].includes(mes) ? 30 : 31;
}

export function esFechaLocal(valor: string): valor is FechaLocal {
  const partes = FORMATO.exec(valor);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  return anio >= 1 && mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasDelMes(anio, mes);
}

export function fechaLocal(valor: string): Resultado<FechaLocal, 'fecha_invalida'> {
  return esFechaLocal(valor) ? exito(valor) : fallo('fecha_invalida');
}

export function partesDe(fecha: FechaLocal): { anio: number; mes: number; dia: number } {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  return { anio, mes, dia };
}

export function desdePartes(anio: number, mes: number, dia: number): FechaLocal {
  const texto = `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  if (!esFechaLocal(texto)) throw new RangeError(`Fecha imposible: ${texto}`);
  return texto;
}

/** Número de día juliano (algoritmo de Fliegel y Van Flandern): permite sumar y restar días sin `Date`. */
function aDiaJuliano(fecha: FechaLocal): number {
  const { anio, mes, dia } = partesDe(fecha);
  const a = Math.floor((14 - mes) / 12);
  const y = anio + 4800 - a;
  const m = mes + 12 * a - 3;
  return (
    dia +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

function desdeDiaJuliano(jd: number): FechaLocal {
  const a = jd + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const dia = e - Math.floor((153 * m + 2) / 5) + 1;
  const mes = m + 3 - 12 * Math.floor(m / 10);
  const anio = 100 * b + d - 4800 + Math.floor(m / 10);
  return desdePartes(anio, mes, dia);
}

export function sumarDias(fecha: FechaLocal, dias: number): FechaLocal {
  return desdeDiaJuliano(aDiaJuliano(fecha) + dias);
}

/** Días corridos de `desde` a `hasta` (negativo si `hasta` es anterior). */
export function diasEntre(desde: FechaLocal, hasta: FechaLocal): number {
  return aDiaJuliano(hasta) - aDiaJuliano(desde);
}

/** Las cadenas `YYYY-MM-DD` se ordenan igual que las fechas. */
export function compararFechas(a: FechaLocal, b: FechaLocal): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export const fechaMaxima = (a: FechaLocal, b: FechaLocal): FechaLocal => (a >= b ? a : b);
export const fechaMinima = (a: FechaLocal, b: FechaLocal): FechaLocal => (a <= b ? a : b);

/** Día de la semana: 1 = lunes … 7 = domingo. */
export function diaDeLaSemana(fecha: FechaLocal): number {
  return (aDiaJuliano(fecha) % 7) + 1;
}

/** Lunes de la semana de la fecha. */
export function inicioDeSemana(fecha: FechaLocal): FechaLocal {
  return sumarDias(fecha, 1 - diaDeLaSemana(fecha));
}

/** Mes en formato `YYYY-MM`. */
export type MesLocal = string & { readonly __marca: 'MesLocal' };

export function esMesLocal(valor: string): valor is MesLocal {
  const partes = /^(\d{4})-(\d{2})$/.exec(valor);
  return (
    partes !== null && Number(partes[1]) >= 1 && Number(partes[2]) >= 1 && Number(partes[2]) <= 12
  );
}

export function rangoDelMes(mes: MesLocal): { desde: FechaLocal; hasta: FechaLocal } {
  const [anio, numero] = mes.split('-').map(Number) as [number, number];
  return {
    desde: desdePartes(anio, numero, 1),
    hasta: desdePartes(anio, numero, diasDelMes(anio, numero)),
  };
}

/** ¿Se cruzan los rangos cerrados [inicioA, finA] y [inicioB, finB]? */
export function rangosSeCruzan(
  inicioA: FechaLocal,
  finA: FechaLocal,
  inicioB: FechaLocal,
  finB: FechaLocal,
): boolean {
  return inicioA <= finB && inicioB <= finA;
}
