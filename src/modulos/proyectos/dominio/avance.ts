import type { Tarea } from './tarea';

/**
 * Avance del proyecto, de 0 a 100, o `null` si no tiene tareas.
 * Se pondera por `minutosEstimados`; si alguna tarea no tiene estimación, todas pesan igual.
 * Los hitos y las tareas archivadas no cuentan.
 */
export function avanceDelProyecto(tareas: readonly Tarea[]): number | null {
  const cuentan = tareas.filter((t) => t.tipo === 'tarea' && t.archivadoEn === null);
  if (cuentan.length === 0) return null;
  const todasEstimadas = cuentan.every(
    (t) => t.minutosEstimados !== null && t.minutosEstimados > 0,
  );
  const peso = (t: Tarea) => (todasEstimadas ? t.minutosEstimados! : 1);
  const total = cuentan.reduce((suma, t) => suma + peso(t), 0);
  const hecho = cuentan.reduce((suma, t) => suma + peso(t) * t.avance, 0);
  return Math.round(hecho / total);
}
