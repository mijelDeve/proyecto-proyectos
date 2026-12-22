import { hoy } from '@/compartido/dominio/reloj';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import {
  faseNoEncontrada,
  proyectoArchivado,
  proyectoNoEncontrado,
  tareaNoEncontrada,
  type ErrorDeProyectos,
} from '../dominio/errores';
import {
  archivarTarea,
  crearTarea,
  editarTarea,
  moverAOrden,
  restaurarTarea,
  type CambiosDeTarea,
  type Tarea,
} from '../dominio/tarea';
import type { DependenciasDeProyectos } from './dependencias';

async function comprobarFase(
  deps: DependenciasDeProyectos,
  proyectoId: string,
  faseId: string | null | undefined,
): Promise<ErrorDeProyectos | null> {
  if (faseId === undefined || faseId === null) return null;
  const fase = await deps.fases.buscar(faseId);
  return fase && fase.proyectoId === proyectoId && fase.archivadoEn === null
    ? null
    : faseNoEncontrada();
}

export async function crearNuevaTarea(
  deps: DependenciasDeProyectos,
  proyectoId: string,
  datos: CambiosDeTarea,
): Promise<Resultado<Tarea, ErrorDeProyectos>> {
  const proyecto = await deps.proyectos.buscar(proyectoId);
  if (!proyecto) return fallo(proyectoNoEncontrado());
  if (proyecto.archivadoEn) return fallo(proyectoArchivado());
  const sinFase = await comprobarFase(deps, proyectoId, datos.faseId);
  if (sinFase) return fallo(sinFase);
  const nueva = {
    id: deps.nuevoId(),
    proyectoId,
    orden: await deps.tareas.siguienteOrden(proyectoId),
    hoy: hoy(deps.reloj),
  };
  const tarea = crearTarea(nueva, datos, deps.reloj.ahora());
  if (tarea.ok) await deps.tareas.guardar(tarea.valor);
  return tarea;
}

export async function actualizarTarea(
  deps: DependenciasDeProyectos,
  id: string,
  cambios: CambiosDeTarea,
): Promise<Resultado<Tarea, ErrorDeProyectos>> {
  const tarea = await deps.tareas.buscar(id);
  if (!tarea || tarea.archivadoEn) return fallo(tareaNoEncontrada());
  const sinFase = await comprobarFase(deps, tarea.proyectoId, cambios.faseId);
  if (sinFase) return fallo(sinFase);
  const editada = editarTarea(tarea, cambios, deps.reloj.ahora());
  if (editada.ok) await deps.tareas.guardar(editada.valor);
  return editada;
}

export async function cambiarArchivoDeTarea(
  deps: DependenciasDeProyectos,
  id: string,
  archivar: boolean,
): Promise<Resultado<Tarea, ErrorDeProyectos>> {
  const tarea = await deps.tareas.buscar(id);
  if (!tarea) return fallo(tareaNoEncontrada());
  const ahora = deps.reloj.ahora();
  const cambiada = archivar ? archivarTarea(tarea, ahora) : restaurarTarea(tarea, ahora);
  await deps.tareas.guardar(cambiada);
  return exito(cambiada);
}

/** Sube o baja una tarea un puesto dentro de su fase. */
export async function moverTareaEnLista(
  deps: DependenciasDeProyectos,
  id: string,
  direccion: 'arriba' | 'abajo',
): Promise<Resultado<null, ErrorDeProyectos>> {
  const tarea = await deps.tareas.buscar(id);
  if (!tarea || tarea.archivadoEn) return fallo(tareaNoEncontrada());
  const hermanas = (await deps.tareas.deProyectos([tarea.proyectoId])).filter(
    (t) => t.faseId === tarea.faseId,
  );
  const indice = hermanas.findIndex((t) => t.id === id);
  const vecina = hermanas[direccion === 'arriba' ? indice - 1 : indice + 1];
  if (!vecina) return exito(null);
  const ahora = deps.reloj.ahora();
  await deps.tareas.guardarVarias([
    moverAOrden(tarea, vecina.orden, ahora),
    moverAOrden(vecina, tarea.orden, ahora),
  ]);
  return exito(null);
}
