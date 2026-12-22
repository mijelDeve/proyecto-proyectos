import { textoOpcional } from '@/compartido/dominio/error-de-validacion';
import { esFechaLocal, type FechaLocal } from '@/compartido/dominio/fecha-local';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { error, type ErrorDeProyectos } from './errores';
import {
  ESTADOS_DE_TAREA,
  TIPOS_DE_TAREA,
  esUnoDe,
  type EstadoDeTarea,
  type TipoDeTarea,
} from './valores';

export const TITULO_MAXIMO = 200;
export const DESCRIPCION_MAXIMA = 4000;
/** Diez mil horas: un límite holgado para detectar errores de tipeo. */
export const MINUTOS_MAXIMOS = 600_000;

export interface Tarea {
  readonly id: string;
  readonly proyectoId: string;
  readonly faseId: string | null;
  readonly titulo: string;
  readonly descripcion: string | null;
  readonly tipo: TipoDeTarea;
  readonly estado: EstadoDeTarea;
  /** `null` en las tareas del backlog: aún sin fechas. Ambas fechas están o faltan juntas. */
  readonly fechaInicio: FechaLocal | null;
  /** En un hito es igual a `fechaInicio`. */
  readonly fechaFin: FechaLocal | null;
  /** 0 a 100. Una tarea `hecha` siempre tiene 100. */
  readonly avance: number;
  readonly minutosEstimados: number | null;
  /** Total acumulado que informa el sistema de tareas mensuales. */
  readonly minutosReales: number;
  readonly orden: number;
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
  readonly archivadoEn: Date | null;
}

/** Cambios que escribe la persona: solo se aplican los campos presentes. */
export interface CambiosDeTarea {
  titulo?: string;
  descripcion?: string | null;
  faseId?: string | null;
  tipo?: string;
  estado?: string;
  /** `null` en ambas fechas lleva la tarea al backlog. */
  fechaInicio?: string | null;
  fechaFin?: string | null;
  avance?: number;
  minutosEstimados?: number | null;
}

type Campos = Omit<
  Tarea,
  'id' | 'proyectoId' | 'orden' | 'minutosReales' | 'creadoEn' | 'actualizadoEn' | 'archivadoEn'
>;

const esEnteroEntre = (valor: number, min: number, max: number) =>
  Number.isInteger(valor) && valor >= min && valor <= max;

/** Ambas fechas o ninguna (backlog). Un hito siempre tiene su día. */
function fechasDe(
  base: Pick<Campos, 'fechaInicio' | 'fechaFin'>,
  cambios: CambiosDeTarea,
  tipo: TipoDeTarea,
): Resultado<Pick<Campos, 'fechaInicio' | 'fechaFin'>, ErrorDeProyectos> {
  const inicio = cambios.fechaInicio === undefined ? base.fechaInicio : cambios.fechaInicio;
  // En un hito, el fin es el inicio
  const fin =
    tipo === 'hito' ? inicio : cambios.fechaFin === undefined ? base.fechaFin : cambios.fechaFin;
  if (inicio === null && fin === null) {
    if (tipo === 'hito') {
      return fallo(error('hito_sin_fecha', 'Un hito necesita su fecha.', 'fechaInicio'));
    }
    return exito({ fechaInicio: null, fechaFin: null });
  }
  if (inicio === null || !esFechaLocal(inicio))
    return fallo(error('fecha_invalida', 'Fecha de inicio no válida.', 'fechaInicio'));
  if (fin === null || !esFechaLocal(fin))
    return fallo(error('fecha_invalida', 'Fecha de fin no válida.', 'fechaFin'));
  if (fin < inicio) {
    return fallo(error('fechas_invertidas', 'El fin no puede ser anterior al inicio.', 'fechaFin'));
  }
  return exito({ fechaInicio: inicio, fechaFin: fin });
}

function aplicar(
  base: Campos,
  cambios: CambiosDeTarea,
  reabriendo: boolean,
): Resultado<Campos, ErrorDeProyectos> {
  const titulo = (cambios.titulo ?? base.titulo).trim();
  if (titulo === '')
    return fallo(error('titulo_requerido', 'Escribe el título de la tarea.', 'titulo'));
  if (titulo.length > TITULO_MAXIMO) {
    return fallo(
      error('titulo_muy_largo', `El título admite hasta ${TITULO_MAXIMO} caracteres.`, 'titulo'),
    );
  }
  const descripcion =
    cambios.descripcion === undefined ? base.descripcion : textoOpcional(cambios.descripcion);
  if (descripcion !== null && descripcion.length > DESCRIPCION_MAXIMA) {
    return fallo(
      error(
        'descripcion_muy_larga',
        `La descripción admite hasta ${DESCRIPCION_MAXIMA} caracteres.`,
        'descripcion',
      ),
    );
  }
  const tipo = cambios.tipo ?? base.tipo;
  const estado = cambios.estado ?? base.estado;
  if (!esUnoDe(TIPOS_DE_TAREA, tipo))
    return fallo(error('valor_no_permitido', 'Tipo no válido.', 'tipo'));
  if (!esUnoDe(ESTADOS_DE_TAREA, estado))
    return fallo(error('valor_no_permitido', 'Estado no válido.', 'estado'));

  const fechas = fechasDe(base, cambios, tipo);
  if (!fechas.ok) return fechas;
  const { fechaInicio, fechaFin } = fechas.valor;

  const minutosEstimados =
    cambios.minutosEstimados === undefined ? base.minutosEstimados : cambios.minutosEstimados;
  if (minutosEstimados !== null && !esEnteroEntre(minutosEstimados, 0, MINUTOS_MAXIMOS)) {
    return fallo(
      error(
        'minutos_invalidos',
        'La estimación debe ser un número entero de minutos.',
        'minutosEstimados',
      ),
    );
  }

  let avance: number;
  if (estado === 'hecha') {
    avance = 100;
  } else if (reabriendo) {
    // Al reabrir, la persona indica el nuevo avance
    if (cambios.avance === undefined) {
      return fallo(
        error('avance_requerido_al_reabrir', 'Indica el avance de la tarea que reabres.', 'avance'),
      );
    }
    if (!esEnteroEntre(cambios.avance, 0, 99)) {
      return fallo(
        error('avance_invalido', 'Una tarea reabierta tiene un avance de 0 a 99 %.', 'avance'),
      );
    }
    avance = cambios.avance;
  } else {
    avance = cambios.avance ?? base.avance;
    if (!esEnteroEntre(avance, 0, 100))
      return fallo(error('avance_invalido', 'El avance va de 0 a 100 %.', 'avance'));
  }
  // Un hito no avanza por partes: está hecho o no
  if (tipo === 'hito') avance = estado === 'hecha' ? 100 : 0;

  const faseId = cambios.faseId === undefined ? base.faseId : cambios.faseId;
  return exito({
    titulo,
    descripcion,
    faseId,
    tipo,
    estado,
    fechaInicio,
    fechaFin,
    avance,
    minutosEstimados,
  });
}

export interface NuevaTarea {
  id: string;
  proyectoId: string;
  orden: number;
  /** Fecha por defecto: inicio y fin hoy (salvo que lleguen ambas en `null`: backlog). */
  hoy: FechaLocal;
}

export function crearTarea(
  nueva: NuevaTarea,
  datos: CambiosDeTarea,
  ahora: Date,
): Resultado<Tarea, ErrorDeProyectos> {
  const base: Campos = {
    titulo: '',
    descripcion: null,
    faseId: null,
    tipo: 'tarea',
    estado: 'por_hacer',
    fechaInicio: nueva.hoy,
    fechaFin:
      datos.fechaInicio !== undefined && datos.fechaFin === undefined
        ? (datos.fechaInicio as FechaLocal | null)
        : nueva.hoy,
    avance: 0,
    minutosEstimados: null,
  };
  const campos = aplicar(base, datos, false);
  if (!campos.ok) return campos;
  return exito({
    id: nueva.id,
    proyectoId: nueva.proyectoId,
    ...campos.valor,
    orden: nueva.orden,
    minutosReales: 0,
    creadoEn: ahora,
    actualizadoEn: ahora,
    archivadoEn: null,
  });
}

export function editarTarea(
  tarea: Tarea,
  cambios: CambiosDeTarea,
  ahora: Date,
): Resultado<Tarea, ErrorDeProyectos> {
  const reabriendo =
    tarea.estado === 'hecha' && cambios.estado !== undefined && cambios.estado !== 'hecha';
  const campos = aplicar(tarea, cambios, reabriendo);
  if (!campos.ok) return campos;
  return exito({ ...tarea, ...campos.valor, actualizadoEn: ahora });
}

export const archivarTarea = (tarea: Tarea, ahora: Date): Tarea => ({
  ...tarea,
  archivadoEn: tarea.archivadoEn ?? ahora,
  actualizadoEn: ahora,
});

export const restaurarTarea = (tarea: Tarea, ahora: Date): Tarea => ({
  ...tarea,
  archivadoEn: null,
  actualizadoEn: ahora,
});

export const moverAOrden = (tarea: Tarea, orden: number, ahora: Date): Tarea => ({
  ...tarea,
  orden,
  actualizadoEn: ahora,
});

/** Tarea con fechas: la que entra en el cronograma, la cascada y el Gantt. */
export type TareaProgramada = Tarea & {
  readonly fechaInicio: FechaLocal;
  readonly fechaFin: FechaLocal;
};

export const estaProgramada = (tarea: Tarea): tarea is TareaProgramada =>
  tarea.fechaInicio !== null && tarea.fechaFin !== null;

/** En el backlog: aún sin fechas. */
export const estaEnBacklog = (tarea: Tarea) => !estaProgramada(tarea);

/** Sin terminar y con el fin ya pasado. */
export const estaAtrasada = (tarea: Tarea, hoy: FechaLocal) =>
  tarea.estado !== 'hecha' && tarea.fechaFin !== null && tarea.fechaFin < hoy;

/** Termina después de la fecha límite del proyecto: se permite, con una advertencia visible. */
export const superaFechaLimite = (tarea: Tarea, fechaLimite: FechaLocal | null) =>
  fechaLimite !== null && tarea.fechaFin !== null && tarea.fechaFin > fechaLimite;
