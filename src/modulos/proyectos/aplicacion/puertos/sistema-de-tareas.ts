/**
 * Puerto hacia el sistema de tareas mensuales (Mis Tareas). Cada tarea de un proyecto tiene allí
 * una copia: la crea, actualiza y elimina Proyectos; desde allí vuelve solo el estado.
 */

export type EstadoRemoto = 'todo' | 'in_progress' | 'done';
export type PrioridadRemota = 'low' | 'medium' | 'high';

/** Lo que Proyectos envía de cada tarea. */
export interface CargaDeTareaRemota {
  title: string;
  description: string | null;
  dueDate: string | null;
  priority: PrioridadRemota;
  status: EstadoRemoto;
  sourceGroup: string;
  /** Id y color del proyecto, para que el calendario lo reconozca desde ambos sistemas. */
  sourceGroupId: string;
  sourceGroupColor: string;
  /** Un hito no llega al calendario desde Mis Tareas: lo entrega Proyectos. */
  kind: 'task' | 'milestone';
  externalUrl: string | null;
}

/** Lo que Proyectos lee de una tarea remota. */
export interface TareaRemota {
  id: string;
  externalId: string;
  status: EstadoRemoto;
  updatedAt: string;
}

export type FalloRemoto =
  /** La tarea ya no existe allí (la eliminaron en Mis Tareas). */
  | { ok: false; tipo: 'no_existe'; mensaje: string }
  /** Mis Tareas rechazó los datos (400): reintentarlo igual no sirve. */
  | { ok: false; tipo: 'rechazada'; mensaje: string }
  /** Sin conexión, clave inválida o error del servidor: se reintenta más tarde. */
  | { ok: false; tipo: 'no_disponible'; mensaje: string };

export type RespuestaRemota<T> = { ok: true; valor: T } | FalloRemoto;

export interface SistemaDeTareas {
  /** Idempotente por `externalId`: si ya existía, la devuelve sin cambiarla (`creada: false`). */
  crear(
    externalId: string,
    carga: CargaDeTareaRemota,
  ): Promise<RespuestaRemota<{ tarea: TareaRemota; creada: boolean }>>;
  actualizar(id: string, carga: CargaDeTareaRemota): Promise<RespuestaRemota<TareaRemota>>;
  eliminar(id: string): Promise<RespuestaRemota<null>>;
  /** Tareas de Proyectos modificadas desde ese instante (incluido), todas las páginas. */
  cambiosDesde(instante: string | null): Promise<RespuestaRemota<TareaRemota[]>>;
}

/** Qué se sabe de la copia remota de cada tarea. */
export interface CopiaRemota {
  tareaId: string;
  /** `null` si ahora no hay copia: la tarea se archivó o la eliminaron en Mis Tareas. */
  idRemoto: string | null;
  /** La última carga enviada (JSON). Si no cambia, no se vuelve a enviar. */
  carga: string | null;
  /** El último rechazo de Mis Tareas, para diagnosticar. */
  error: string | null;
  actualizadoEn: Date;
}

export interface RegistroDeCopiasRemotas {
  todas(): Promise<CopiaRemota[]>;
  guardar(copia: CopiaRemota): Promise<void>;
  /** El `updatedAt` más reciente recibido de Mis Tareas. */
  cursor(): Promise<string | null>;
  guardarCursor(cursor: string): Promise<void>;
}
