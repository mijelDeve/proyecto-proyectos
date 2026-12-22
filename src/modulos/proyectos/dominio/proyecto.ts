import { textoOpcional } from '@/compartido/dominio/error-de-validacion';
import { esFechaLocal, type FechaLocal } from '@/compartido/dominio/fecha-local';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { error, type ErrorDeProyectos } from './errores';
import {
  COLORES_DE_PROYECTO,
  ESTADOS_DE_PROYECTO,
  PRIORIDADES,
  TIPOS_DE_PROYECTO,
  esUnoDe,
  type ColorDeProyecto,
  type EstadoDeProyecto,
  type Prioridad,
  type TipoDeProyecto,
} from './valores';

export const NOMBRE_DE_PROYECTO_MAXIMO = 120;

export interface Proyecto {
  readonly id: string;
  readonly nombre: string;
  readonly tipo: TipoDeProyecto;
  readonly clienteId: string | null;
  readonly estado: EstadoDeProyecto;
  readonly prioridad: Prioridad;
  readonly fechaInicio: FechaLocal;
  readonly fechaLimite: FechaLocal | null;
  readonly color: ColorDeProyecto;
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
  readonly archivadoEn: Date | null;
}

/** Datos que escribe la persona. Lo que falta toma su valor por defecto. */
export interface DatosDeProyecto {
  nombre: string;
  tipo?: string;
  clienteId?: string | null;
  estado?: string;
  prioridad?: string;
  fechaInicio?: string | null;
  fechaLimite?: string | null;
  color?: string;
}

/** Valores por defecto que dependen del contexto (fecha de hoy y proyectos existentes). */
export interface ContextoDeProyecto {
  hoy: FechaLocal;
  colorPorDefecto: ColorDeProyecto;
}

type Campos = Omit<Proyecto, 'id' | 'creadoEn' | 'actualizadoEn' | 'archivadoEn'>;

function validar(datos: DatosDeProyecto, base: Campos): Resultado<Campos, ErrorDeProyectos> {
  const nombre = datos.nombre.trim();
  if (nombre === '')
    return fallo(error('nombre_requerido', 'Escribe el nombre del proyecto.', 'nombre'));
  if (nombre.length > NOMBRE_DE_PROYECTO_MAXIMO) {
    return fallo(
      error(
        'nombre_muy_largo',
        `El nombre admite hasta ${NOMBRE_DE_PROYECTO_MAXIMO} caracteres.`,
        'nombre',
      ),
    );
  }
  const tipo = datos.tipo ?? base.tipo;
  const estado = datos.estado ?? base.estado;
  const prioridad = datos.prioridad ?? base.prioridad;
  const color = datos.color ?? base.color;
  if (!esUnoDe(TIPOS_DE_PROYECTO, tipo))
    return fallo(error('valor_no_permitido', 'Tipo no válido.', 'tipo'));
  if (!esUnoDe(ESTADOS_DE_PROYECTO, estado))
    return fallo(error('valor_no_permitido', 'Estado no válido.', 'estado'));
  if (!esUnoDe(PRIORIDADES, prioridad)) {
    return fallo(error('valor_no_permitido', 'Prioridad no válida.', 'prioridad'));
  }
  if (!esUnoDe(COLORES_DE_PROYECTO, color))
    return fallo(error('valor_no_permitido', 'Color no válido.', 'color'));

  const clienteId = datos.clienteId === undefined ? base.clienteId : textoOpcional(datos.clienteId);
  if (tipo === 'freelance' && clienteId === null) {
    return fallo(
      error('cliente_requerido', 'Un proyecto freelance necesita un cliente.', 'clienteId'),
    );
  }

  const inicio =
    datos.fechaInicio === undefined || datos.fechaInicio === null || datos.fechaInicio === ''
      ? base.fechaInicio
      : datos.fechaInicio;
  if (!esFechaLocal(inicio))
    return fallo(error('fecha_invalida', 'Fecha de inicio no válida.', 'fechaInicio'));
  const limite =
    datos.fechaLimite === undefined ? base.fechaLimite : textoOpcional(datos.fechaLimite);
  if (limite !== null && !esFechaLocal(limite)) {
    return fallo(error('fecha_invalida', 'Fecha límite no válida.', 'fechaLimite'));
  }
  if (limite !== null && limite < inicio) {
    return fallo(
      error('fechas_invertidas', 'La fecha límite no puede ser anterior al inicio.', 'fechaLimite'),
    );
  }
  return exito({
    nombre,
    tipo,
    clienteId,
    estado,
    prioridad,
    fechaInicio: inicio,
    fechaLimite: limite,
    color,
  });
}

export function crearProyecto(
  id: string,
  datos: DatosDeProyecto,
  contexto: ContextoDeProyecto,
  ahora: Date,
): Resultado<Proyecto, ErrorDeProyectos> {
  const base: Campos = {
    nombre: '',
    tipo: 'personal',
    clienteId: null,
    estado: 'activo',
    prioridad: 'media',
    fechaInicio: contexto.hoy,
    fechaLimite: null,
    color: contexto.colorPorDefecto,
  };
  const campos = validar(datos, base);
  if (!campos.ok) return campos;
  return exito({ id, ...campos.valor, creadoEn: ahora, actualizadoEn: ahora, archivadoEn: null });
}

export function editarProyecto(
  proyecto: Proyecto,
  datos: DatosDeProyecto,
  ahora: Date,
): Resultado<Proyecto, ErrorDeProyectos> {
  const campos = validar(datos, proyecto);
  if (!campos.ok) return campos;
  return exito({ ...proyecto, ...campos.valor, actualizadoEn: ahora });
}

export const archivarProyecto = (proyecto: Proyecto, ahora: Date): Proyecto => ({
  ...proyecto,
  archivadoEn: proyecto.archivadoEn ?? ahora,
  actualizadoEn: ahora,
});

export const restaurarProyecto = (proyecto: Proyecto, ahora: Date): Proyecto => ({
  ...proyecto,
  archivadoEn: null,
  actualizadoEn: ahora,
});

/** Proyectos que siguen en marcha: los que se muestran por defecto y en «Hoy». */
export const estaEnMarcha = (proyecto: Proyecto) =>
  proyecto.archivadoEn === null &&
  (proyecto.estado === 'activo' ||
    proyecto.estado === 'propuesta' ||
    proyecto.estado === 'en_pausa');
