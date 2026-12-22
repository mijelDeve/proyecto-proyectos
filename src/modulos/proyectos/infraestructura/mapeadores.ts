import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import type { Dependencia } from '../dominio/dependencia';
import type { Fase } from '../dominio/fase';
import type { Proyecto } from '../dominio/proyecto';
import type { Tarea } from '../dominio/tarea';
import type {
  ColorDeProyecto,
  EstadoDeProyecto,
  EstadoDeTarea,
  Prioridad,
  TipoDeProyecto,
  TipoDeTarea,
} from '../dominio/valores';
import type {
  tablaDeDependencias,
  tablaDeFases,
  tablaDeProyectos,
  tablaDeTareas,
} from './proyectos.esquema';

// Las restricciones CHECK de la base garantizan los valores; aquí solo se recuperan los tipos.

export const aProyecto = (fila: typeof tablaDeProyectos.$inferSelect): Proyecto => ({
  ...fila,
  tipo: fila.tipo as TipoDeProyecto,
  estado: fila.estado as EstadoDeProyecto,
  prioridad: fila.prioridad as Prioridad,
  color: fila.color as ColorDeProyecto,
  fechaInicio: fila.fechaInicio as FechaLocal,
  fechaLimite: fila.fechaLimite as FechaLocal | null,
});

export const aFase = (fila: typeof tablaDeFases.$inferSelect): Fase => ({ ...fila });

export const aTarea = (fila: typeof tablaDeTareas.$inferSelect): Tarea => ({
  ...fila,
  tipo: fila.tipo as TipoDeTarea,
  estado: fila.estado as EstadoDeTarea,
  fechaInicio: fila.fechaInicio as FechaLocal | null,
  fechaFin: fila.fechaFin as FechaLocal | null,
});

export const aDependencia = (fila: typeof tablaDeDependencias.$inferSelect): Dependencia => ({
  ...fila,
});
