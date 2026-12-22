import { errorDeNegocio, type ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';

export type CodigoDeErrorDeProyectos =
  | 'nombre_requerido'
  | 'nombre_muy_largo'
  | 'titulo_requerido'
  | 'titulo_muy_largo'
  | 'descripcion_muy_larga'
  | 'cliente_requerido'
  | 'cliente_no_encontrado'
  | 'fecha_invalida'
  | 'fechas_invertidas'
  | 'avance_invalido'
  | 'avance_requerido_al_reabrir'
  | 'minutos_invalidos'
  | 'valor_no_permitido'
  | 'proyecto_no_encontrado'
  | 'proyecto_archivado'
  | 'fase_no_encontrada'
  | 'tarea_no_encontrada'
  | 'dependencia_consigo_misma'
  | 'dependencia_entre_proyectos'
  | 'dependencia_duplicada'
  | 'dependencia_circular'
  | 'dependencia_no_encontrada'
  | 'empieza_antes_de_previa'
  | 'hecha_bloquea_cascada'
  | 'deshacer_no_disponible'
  | 'hito_sin_fecha'
  | 'dependencia_en_backlog';

export type ErrorDeProyectos = ErrorDeNegocio<CodigoDeErrorDeProyectos>;

export const error = (
  codigo: CodigoDeErrorDeProyectos,
  mensaje: string,
  campo?: string,
): ErrorDeProyectos => errorDeNegocio(codigo, mensaje, campo);

export const proyectoNoEncontrado = () => error('proyecto_no_encontrado', 'El proyecto no existe.');
export const proyectoArchivado = () =>
  error('proyecto_archivado', 'El proyecto está archivado. Restáuralo para cambiarlo.');
export const faseNoEncontrada = () =>
  error('fase_no_encontrada', 'La fase no existe en este proyecto.', 'faseId');
export const tareaNoEncontrada = () => error('tarea_no_encontrada', 'La tarea no existe.');
export const dependenciaNoEncontrada = () =>
  error('dependencia_no_encontrada', 'La dependencia no existe.');
