// Textos de fechas para personas (en español). Puro: lo usan el dominio y la interfaz.
import { diasEntre, partesDe, type FechaLocal } from './fecha-local';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const DIAS_LARGOS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// Sin `Date` con zona: el día de la semana se calcula sobre la fecha local (2001-01-01 fue lunes)
const diaDeSemana = (fecha: FechaLocal) =>
  ((diasEntre('2001-01-01' as FechaLocal, fecha) % 7) + 7) % 7;

/** «21 dic» (con año si no es el de `hoy`). */
export function fechaCorta(fecha: FechaLocal, hoy?: FechaLocal): string {
  const { anio, mes, dia } = partesDe(fecha);
  const conAnio = hoy !== undefined && partesDe(hoy).anio !== anio;
  return `${dia} ${MESES[mes - 1]}${conAnio ? ` ${anio}` : ''}`;
}

/** «lun 21 dic». */
export function fechaConDia(fecha: FechaLocal, hoy?: FechaLocal): string {
  return `${DIAS[diaDeSemana(fecha)]} ${fechaCorta(fecha, hoy)}`;
}

/** «Lunes 21 de diciembre». */
export function fechaLarga(fecha: FechaLocal): string {
  const { mes, dia } = partesDe(fecha);
  return `${DIAS_LARGOS[diaDeSemana(fecha)]} ${dia} de ${MESES_LARGOS[mes - 1]}`;
}

/** «18–23 dic», «28 dic – 3 ene» o un solo día. */
export function rangoDeFechas(inicio: FechaLocal, fin: FechaLocal, hoy?: FechaLocal): string {
  if (inicio === fin) return fechaCorta(inicio, hoy);
  const a = partesDe(inicio);
  const b = partesDe(fin);
  if (a.anio === b.anio && a.mes === b.mes) return `${a.dia}–${fechaCorta(fin, hoy)}`;
  return `${fechaCorta(inicio, hoy)} – ${fechaCorta(fin, hoy)}`;
}

/** «hoy», «mañana», «en 3 días», «hace 2 días». */
export function relativo(fecha: FechaLocal, hoy: FechaLocal): string {
  const dias = diasEntre(hoy, fecha);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  if (dias === -1) return 'ayer';
  return dias > 0 ? `en ${dias} días` : `hace ${-dias} días`;
}
