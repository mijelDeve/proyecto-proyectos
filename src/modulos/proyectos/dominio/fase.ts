import { fechaMaxima, fechaMinima, type FechaLocal } from '@/compartido/dominio/fecha-local';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { error, type ErrorDeProyectos } from './errores';
import { estaProgramada, type Tarea } from './tarea';

export const NOMBRE_DE_FASE_MAXIMO = 80;

export interface Fase {
  readonly id: string;
  readonly proyectoId: string;
  readonly nombre: string;
  readonly orden: number;
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
  readonly archivadoEn: Date | null;
}

function validarNombre(nombre: string): Resultado<string, ErrorDeProyectos> {
  const limpio = nombre.trim();
  if (limpio === '')
    return fallo(error('nombre_requerido', 'Escribe el nombre de la fase.', 'nombre'));
  if (limpio.length > NOMBRE_DE_FASE_MAXIMO) {
    return fallo(
      error(
        'nombre_muy_largo',
        `El nombre admite hasta ${NOMBRE_DE_FASE_MAXIMO} caracteres.`,
        'nombre',
      ),
    );
  }
  return exito(limpio);
}

export function crearFase(
  id: string,
  proyectoId: string,
  nombre: string,
  orden: number,
  ahora: Date,
): Resultado<Fase, ErrorDeProyectos> {
  const valido = validarNombre(nombre);
  if (!valido.ok) return valido;
  return exito({
    id,
    proyectoId,
    nombre: valido.valor,
    orden,
    creadoEn: ahora,
    actualizadoEn: ahora,
    archivadoEn: null,
  });
}

export function renombrarFase(
  fase: Fase,
  nombre: string,
  ahora: Date,
): Resultado<Fase, ErrorDeProyectos> {
  const valido = validarNombre(nombre);
  if (!valido.ok) return valido;
  return exito({ ...fase, nombre: valido.valor, actualizadoEn: ahora });
}

/** Las fechas de una fase no se guardan: van del primer inicio al último fin de sus tareas. */
export function rangoDeFase(
  tareas: readonly Tarea[],
): { inicio: FechaLocal; fin: FechaLocal } | null {
  // Las del backlog no tienen fechas: no cuentan para el rango
  const vigentes = tareas.filter((t) => t.archivadoEn === null).filter(estaProgramada);
  if (vigentes.length === 0) return null;
  return vigentes.reduce(
    (rango, t) => ({
      inicio: fechaMinima(rango.inicio, t.fechaInicio),
      fin: fechaMaxima(rango.fin, t.fechaFin),
    }),
    { inicio: vigentes[0]!.fechaInicio, fin: vigentes[0]!.fechaFin },
  );
}
