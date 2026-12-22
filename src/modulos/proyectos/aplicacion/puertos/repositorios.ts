import type { Dependencia } from '../../dominio/dependencia';
import type { Fase } from '../../dominio/fase';
import type { Proyecto } from '../../dominio/proyecto';
import type { Tarea } from '../../dominio/tarea';

export interface RepositorioDeProyectos {
  buscar(id: string): Promise<Proyecto | null>;
  /** Por fecha límite (sin fecha al final) y nombre. */
  listar(opciones?: { incluirArchivados?: boolean; clienteId?: string }): Promise<Proyecto[]>;
  contar(): Promise<number>;
  guardar(proyecto: Proyecto): Promise<void>;
}

export interface RepositorioDeFases {
  buscar(id: string): Promise<Fase | null>;
  /** Fases vigentes del proyecto, por orden. */
  deProyecto(proyectoId: string): Promise<Fase[]>;
  guardar(fase: Fase): Promise<void>;
}

export interface RepositorioDeTareas {
  buscar(id: string): Promise<Tarea | null>;
  /** Tareas vigentes de los proyectos, por orden. */
  deProyectos(proyectoIds: readonly string[]): Promise<Tarea[]>;
  /** Todas, también las archivadas: para la sincronización con el sistema de tareas. */
  todas(): Promise<Tarea[]>;
  siguienteOrden(proyectoId: string): Promise<number>;
  guardar(tarea: Tarea): Promise<void>;
  guardarVarias(tareas: readonly Tarea[]): Promise<void>;
}

export interface RepositorioDeDependencias {
  buscar(id: string): Promise<Dependencia | null>;
  /** Dependencias vigentes del proyecto. */
  deProyecto(proyectoId: string): Promise<Dependencia[]>;
  /** Guarda dependencias y tareas en una sola transacción: una cascada se aplica entera o nada. */
  guardarJunto(cambios: {
    dependencias?: readonly Dependencia[];
    tareas?: readonly Tarea[];
  }): Promise<void>;
}
