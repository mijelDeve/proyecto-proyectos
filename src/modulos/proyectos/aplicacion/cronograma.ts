import { esFechaLocal, type FechaLocal } from '@/compartido/dominio/fecha-local';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { dependenciasIncumplidas, planificarFechas, type CambioDeFechas } from '../dominio/cascada';
import { archivarDependencia, crearDependencia, type Dependencia } from '../dominio/dependencia';
import {
  dependenciaNoEncontrada,
  error,
  proyectoArchivado,
  tareaNoEncontrada,
  type ErrorDeProyectos,
} from '../dominio/errores';
import { editarTarea, estaProgramada, type CambiosDeTarea, type Tarea } from '../dominio/tarea';
import type { DependenciasDeProyectos } from './dependencias';

export type { CambioDeFechas } from '../dominio/cascada';

/** Resultado de un cambio: la tarea editada y todas las fechas que cambiaron (para deshacer). */
export interface CambioAplicado<T> {
  valor: T;
  cambios: CambioDeFechas[];
}

async function cronogramaDe(deps: DependenciasDeProyectos, proyectoId: string) {
  const [tareas, dependencias] = await Promise.all([
    deps.tareas.deProyectos([proyectoId]),
    deps.dependencias.deProyecto(proyectoId),
  ]);
  return { tareas, dependencias };
}

const conFechas = (tarea: Tarea, cambio: CambioDeFechas, ahora: Date): Tarea => ({
  ...tarea,
  fechaInicio: cambio.despues.inicio,
  fechaFin: cambio.despues.fin,
  actualizadoEn: ahora,
});

async function comprobarProyecto(deps: DependenciasDeProyectos, proyectoId: string) {
  const proyecto = await deps.proyectos.buscar(proyectoId);
  return proyecto?.archivadoEn ? proyectoArchivado() : null;
}

/** Edita una tarea y calcula la cascada, sin guardar. */
async function prepararEdicion(
  deps: DependenciasDeProyectos,
  id: string,
  cambios: CambiosDeTarea,
): Promise<
  Resultado<{ editada: Tarea; movidas: Tarea[]; plan: CambioDeFechas[] }, ErrorDeProyectos>
> {
  const tarea = await deps.tareas.buscar(id);
  if (!tarea || tarea.archivadoEn) return fallo(tareaNoEncontrada());
  const archivado = await comprobarProyecto(deps, tarea.proyectoId);
  if (archivado) return fallo(archivado);
  const ahora = deps.reloj.ahora();
  const editada = editarTarea(tarea, cambios, ahora);
  if (!editada.ok) return editada;

  const mismasFechas =
    editada.valor.fechaInicio === tarea.fechaInicio && editada.valor.fechaFin === tarea.fechaFin;
  if (mismasFechas) return exito({ editada: editada.valor, movidas: [], plan: [] });

  const { tareas, dependencias } = await cronogramaDe(deps, tarea.proyectoId);
  const nueva = editada.valor;
  if (!estaProgramada(nueva) || !estaProgramada(tarea)) {
    // Entrar o salir del backlog no mueve a nadie: una tarea del backlog no tiene dependencias
    const enlazada = dependencias.some((d) => d.tareaPreviaId === id || d.tareaSiguienteId === id);
    if (enlazada) {
      return fallo(
        error(
          'dependencia_en_backlog',
          `«${tarea.titulo}» tiene dependencias: quítalas antes de pasarla al backlog.`,
          'fechaInicio',
        ),
      );
    }
    return exito({ editada: nueva, movidas: [], plan: [] });
  }
  const plan = planificarFechas(tareas, dependencias, {
    manual: { tareaId: id, fechas: { inicio: nueva.fechaInicio, fin: nueva.fechaFin } },
  });
  if (!plan.ok) return plan;
  const porId = new Map(tareas.map((t) => [t.id, t]));
  const movidas = plan.valor
    .filter((c) => c.tareaId !== id)
    .map((c) => conFechas(porId.get(c.tareaId)!, c, ahora));
  return exito({ editada: editada.valor, movidas, plan: plan.valor });
}

/** Qué fechas cambiarían con esta edición. La interfaz lo muestra antes de aplicar una cascada. */
export async function planearCambioDeTarea(
  deps: DependenciasDeProyectos,
  id: string,
  cambios: CambiosDeTarea,
): Promise<Resultado<CambioDeFechas[], ErrorDeProyectos>> {
  const preparada = await prepararEdicion(deps, id, cambios);
  return preparada.ok ? exito(preparada.valor.plan) : preparada;
}

export async function actualizarTarea(
  deps: DependenciasDeProyectos,
  id: string,
  cambios: CambiosDeTarea,
): Promise<Resultado<CambioAplicado<Tarea>, ErrorDeProyectos>> {
  const preparada = await prepararEdicion(deps, id, cambios);
  if (!preparada.ok) return preparada;
  const { editada, movidas, plan } = preparada.valor;
  await deps.dependencias.guardarJunto({ tareas: [editada, ...movidas] });
  return exito({ valor: editada, cambios: plan });
}

async function prepararDependencia(
  deps: DependenciasDeProyectos,
  previaId: string,
  siguienteId: string,
): Promise<
  Resultado<
    { dependencia: Dependencia; movidas: Tarea[]; plan: CambioDeFechas[] },
    ErrorDeProyectos
  >
> {
  const [previa, siguiente] = await Promise.all([
    deps.tareas.buscar(previaId),
    deps.tareas.buscar(siguienteId),
  ]);
  if (!previa || !siguiente) return fallo(tareaNoEncontrada());
  const archivado = await comprobarProyecto(deps, previa.proyectoId);
  if (archivado) return fallo(archivado);
  const { tareas, dependencias } = await cronogramaDe(deps, previa.proyectoId);
  const ahora = deps.reloj.ahora();
  const dependencia = crearDependencia(deps.nuevoId(), previa, siguiente, dependencias, ahora);
  if (!dependencia.ok) return dependencia;
  const plan = planificarFechas(tareas, [...dependencias, dependencia.valor], {
    desde: [previa.id],
  });
  if (!plan.ok) return plan;
  const porId = new Map(tareas.map((t) => [t.id, t]));
  const movidas = plan.valor.map((c) => conFechas(porId.get(c.tareaId)!, c, ahora));
  return exito({ dependencia: dependencia.valor, movidas, plan: plan.valor });
}

export async function planearDependencia(
  deps: DependenciasDeProyectos,
  previaId: string,
  siguienteId: string,
): Promise<Resultado<CambioDeFechas[], ErrorDeProyectos>> {
  const preparada = await prepararDependencia(deps, previaId, siguienteId);
  return preparada.ok ? exito(preparada.valor.plan) : preparada;
}

export async function crearNuevaDependencia(
  deps: DependenciasDeProyectos,
  previaId: string,
  siguienteId: string,
): Promise<Resultado<CambioAplicado<Dependencia>, ErrorDeProyectos>> {
  const preparada = await prepararDependencia(deps, previaId, siguienteId);
  if (!preparada.ok) return preparada;
  const { dependencia, movidas, plan } = preparada.valor;
  await deps.dependencias.guardarJunto({ dependencias: [dependencia], tareas: movidas });
  return exito({ valor: dependencia, cambios: plan });
}

export async function quitarDependencia(
  deps: DependenciasDeProyectos,
  id: string,
): Promise<Resultado<null, ErrorDeProyectos>> {
  const dependencia = await deps.dependencias.buscar(id);
  if (!dependencia || dependencia.archivadoEn) return fallo(dependenciaNoEncontrada());
  const archivado = await comprobarProyecto(deps, dependencia.proyectoId);
  if (archivado) return fallo(archivado);
  await deps.dependencias.guardarJunto({
    dependencias: [archivarDependencia(dependencia, deps.reloj.ahora())],
  });
  return exito(null);
}

export interface FechasParaDeshacer {
  tareaId: string;
  antes: { inicio: string; fin: string };
  despues: { inicio: string; fin: string };
}

const noSePuedeDeshacer = (motivo: string) =>
  error('deshacer_no_disponible', `No se puede deshacer: ${motivo}`);

/**
 * Devuelve las fechas a como estaban. Solo si nada cambió desde entonces y el resultado
 * respeta todas las dependencias vigentes. Si el cambio vino de crear una dependencia, se
 * indica su id: se quita junto con las fechas, en la misma transacción.
 */
export async function deshacerCambiosDeFechas(
  deps: DependenciasDeProyectos,
  cambios: readonly FechasParaDeshacer[],
  dependenciaId?: string,
): Promise<Resultado<null, ErrorDeProyectos>> {
  if (cambios.length === 0) return exito(null);
  const actuales = await Promise.all(cambios.map((c) => deps.tareas.buscar(c.tareaId)));
  if (actuales.some((t) => !t || t.archivadoEn)) {
    return fallo(noSePuedeDeshacer('una de las tareas ya no existe.'));
  }
  const tareas = actuales as Tarea[];
  const proyectoId = tareas[0]!.proyectoId;
  if (tareas.some((t) => t.proyectoId !== proyectoId)) return fallo(tareaNoEncontrada());
  const ahora = deps.reloj.ahora();

  const restauradas: Tarea[] = [];
  for (const [i, cambio] of cambios.entries()) {
    const tarea = tareas[i]!;
    if (tarea.fechaInicio !== cambio.despues.inicio || tarea.fechaFin !== cambio.despues.fin) {
      return fallo(noSePuedeDeshacer(`las fechas de «${tarea.titulo}» cambiaron después.`));
    }
    if (!esFechaLocal(cambio.antes.inicio) || !esFechaLocal(cambio.antes.fin)) {
      return fallo(noSePuedeDeshacer('las fechas anteriores no son válidas.'));
    }
    const restaurada = editarTarea(
      tarea,
      { fechaInicio: cambio.antes.inicio as FechaLocal, fechaFin: cambio.antes.fin as FechaLocal },
      ahora,
    );
    if (!restaurada.ok) return restaurada;
    restauradas.push(restaurada.valor);
  }

  const { tareas: delProyecto, dependencias } = await cronogramaDe(deps, proyectoId);
  const quitada = dependenciaId ? dependencias.find((d) => d.id === dependenciaId) : undefined;
  if (dependenciaId && !quitada) {
    return fallo(noSePuedeDeshacer('la dependencia ya no existe.'));
  }
  const vigentes = dependencias.filter((d) => d !== quitada);
  const porId = new Map(restauradas.map((t) => [t.id, t]));
  const resultado = delProyecto.map((t) => porId.get(t.id) ?? t);
  if (dependenciasIncumplidas(resultado, vigentes).length > 0) {
    return fallo(noSePuedeDeshacer('una dependencia añadida después ya no se cumpliría.'));
  }
  await deps.dependencias.guardarJunto({
    tareas: restauradas,
    ...(quitada && { dependencias: [archivarDependencia(quitada, ahora)] }),
  });
  return exito(null);
}
