import { desdePartes, type FechaLocal } from './fecha-local';

/** Puerto para la fecha y hora actuales: permite probar el dominio con un reloj fijo. */
export interface Reloj {
  ahora(): Date;
  /** Zona IANA con la que se calcula «hoy», por ejemplo `America/Lima`. */
  readonly zonaHoraria: string;
}

/** Día del calendario que corresponde a un instante en una zona IANA. */
export function fechaLocalEn(instante: Date, zonaHoraria: string): FechaLocal {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zonaHoraria,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instante);
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  return desdePartes(valor('year'), valor('month'), valor('day'));
}

export function hoy(reloj: Reloj): FechaLocal {
  return fechaLocalEn(reloj.ahora(), reloj.zonaHoraria);
}
