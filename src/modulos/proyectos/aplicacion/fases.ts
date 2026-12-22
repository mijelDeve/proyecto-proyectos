import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import {
  faseNoEncontrada,
  proyectoArchivado,
  proyectoNoEncontrado,
  type ErrorDeProyectos,
} from '../dominio/errores';
import { crearFase, renombrarFase, type Fase } from '../dominio/fase';
import type { DependenciasDeProyectos } from './dependencias';

export async function agregarFase(
  deps: DependenciasDeProyectos,
  proyectoId: string,
  nombre: string,
): Promise<Resultado<Fase, ErrorDeProyectos>> {
  const proyecto = await deps.proyectos.buscar(proyectoId);
  if (!proyecto) return fallo(proyectoNoEncontrado());
  if (proyecto.archivadoEn) return fallo(proyectoArchivado());
  const fases = await deps.fases.deProyecto(proyectoId);
  const orden = Math.max(0, ...fases.map((f) => f.orden)) + 1;
  const fase = crearFase(deps.nuevoId(), proyectoId, nombre, orden, deps.reloj.ahora());
  if (fase.ok) await deps.fases.guardar(fase.valor);
  return fase;
}

export async function cambiarNombreDeFase(
  deps: DependenciasDeProyectos,
  id: string,
  nombre: string,
): Promise<Resultado<Fase, ErrorDeProyectos>> {
  const fase = await deps.fases.buscar(id);
  if (!fase || fase.archivadoEn) return fallo(faseNoEncontrada());
  const renombrada = renombrarFase(fase, nombre, deps.reloj.ahora());
  if (renombrada.ok) await deps.fases.guardar(renombrada.valor);
  return renombrada;
}

/** Sube o baja una fase un puesto, intercambiando su orden con la vecina. */
export async function moverFase(
  deps: DependenciasDeProyectos,
  id: string,
  direccion: 'arriba' | 'abajo',
): Promise<Resultado<null, ErrorDeProyectos>> {
  const fase = await deps.fases.buscar(id);
  if (!fase || fase.archivadoEn) return fallo(faseNoEncontrada());
  const fases = await deps.fases.deProyecto(fase.proyectoId);
  const indice = fases.findIndex((f) => f.id === id);
  const vecina = fases[direccion === 'arriba' ? indice - 1 : indice + 1];
  if (!vecina) return exito(null);
  const ahora = deps.reloj.ahora();
  await deps.fases.guardar({ ...fase, orden: vecina.orden, actualizadoEn: ahora });
  await deps.fases.guardar({ ...vecina, orden: fase.orden, actualizadoEn: ahora });
  return exito(null);
}

/** Archiva la fase. Sus tareas se conservan y quedan sin fase. */
export async function archivarFase(
  deps: DependenciasDeProyectos,
  id: string,
): Promise<Resultado<null, ErrorDeProyectos>> {
  const fase = await deps.fases.buscar(id);
  if (!fase || fase.archivadoEn) return fallo(faseNoEncontrada());
  const ahora = deps.reloj.ahora();
  const tareas = await deps.tareas.deProyectos([fase.proyectoId]);
  await deps.tareas.guardarVarias(
    tareas
      .filter((t) => t.faseId === id)
      .map((t) => ({ ...t, faseId: null, actualizadoEn: ahora })),
  );
  await deps.fases.guardar({ ...fase, archivadoEn: ahora, actualizadoEn: ahora });
  return exito(null);
}
