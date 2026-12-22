import {
  fechaMaxima,
  fechaMinima,
  inicioDeSemana,
  sumarDias,
  type FechaLocal,
} from '@/compartido/dominio/fecha-local';
import { hoy } from '@/compartido/dominio/reloj';
import { avanceDelProyecto } from '../dominio/avance';
import type { Dependencia } from '../dominio/dependencia';
import { rangoDeFase, type Fase } from '../dominio/fase';
import { estaEnMarcha, type Proyecto } from '../dominio/proyecto';
import {
  estaAtrasada,
  estaProgramada,
  superaFechaLimite,
  type Tarea,
  type TareaProgramada,
} from '../dominio/tarea';
import type { EstadoDeProyecto, TipoDeProyecto } from '../dominio/valores';
import type { DependenciasDeProyectos } from './dependencias';

/** Días hacia adelante que cubre «Próximas entregas». */
export const DIAS_DE_PROXIMAS_ENTREGAS = 14;

export interface ResumenDeProyecto {
  proyecto: Proyecto;
  avance: number | null;
  tareasAtrasadas: number;
}

export interface FiltroDeProyectos {
  /** `en_marcha` (por defecto): propuesta, activo y en pausa. */
  estado?: EstadoDeProyecto | 'en_marcha' | 'todos';
  tipo?: TipoDeProyecto;
  clienteId?: string;
  archivados?: boolean;
}

export async function listarProyectos(
  deps: DependenciasDeProyectos,
  filtro: FiltroDeProyectos = {},
): Promise<ResumenDeProyecto[]> {
  const estado = filtro.estado ?? 'en_marcha';
  const proyectos = (
    await deps.proyectos.listar({
      incluirArchivados: filtro.archivados ?? false,
      clienteId: filtro.clienteId,
    })
  ).filter(
    (p) =>
      (filtro.archivados ? p.archivadoEn !== null : p.archivadoEn === null) &&
      (estado === 'todos' ||
        (estado === 'en_marcha'
          ? ['propuesta', 'activo', 'en_pausa'].includes(p.estado)
          : p.estado === estado)) &&
      (filtro.tipo === undefined || p.tipo === filtro.tipo),
  );
  const tareas = await deps.tareas.deProyectos(proyectos.map((p) => p.id));
  const dia = hoy(deps.reloj);
  return proyectos.map((proyecto) => {
    const propias = tareas.filter((t) => t.proyectoId === proyecto.id);
    return {
      proyecto,
      avance: avanceDelProyecto(propias),
      tareasAtrasadas: propias.filter((t) => estaAtrasada(t, dia)).length,
    };
  });
}

export interface GrupoDeFase {
  fase: Fase | null;
  rango: { inicio: FechaLocal; fin: FechaLocal } | null;
  avance: number | null;
  tareas: Tarea[];
}

export interface DetalleDeProyecto {
  proyecto: Proyecto;
  hoy: FechaLocal;
  avance: number | null;
  fases: Fase[];
  /** Tareas agrupadas por fase, en orden; al final, las que no tienen fase (si hay). */
  grupos: GrupoDeFase[];
  /** Ids de tareas que terminan después de la fecha límite del proyecto. */
  fueraDePlazo: string[];
  atrasadas: string[];
  /** Dependencias vigentes (fin → inicio). */
  dependencias: Dependencia[];
}

export async function obtenerDetalleDeProyecto(
  deps: DependenciasDeProyectos,
  id: string,
): Promise<DetalleDeProyecto | null> {
  const proyecto = await deps.proyectos.buscar(id);
  if (!proyecto) return null;
  const [fases, tareas, dependencias] = await Promise.all([
    deps.fases.deProyecto(id),
    deps.tareas.deProyectos([id]),
    deps.dependencias.deProyecto(id),
  ]);
  const dia = hoy(deps.reloj);
  const grupo = (fase: Fase | null): GrupoDeFase => {
    const propias = tareas.filter((t) => t.faseId === (fase?.id ?? null));
    return {
      fase,
      rango: rangoDeFase(propias),
      avance: avanceDelProyecto(propias),
      tareas: propias,
    };
  };
  const sinFase = grupo(null);
  return {
    proyecto,
    hoy: dia,
    avance: avanceDelProyecto(tareas),
    fases,
    grupos: [
      ...fases.map(grupo),
      ...(sinFase.tareas.length > 0 || fases.length === 0 ? [sinFase] : []),
    ],
    fueraDePlazo: tareas.filter((t) => superaFechaLimite(t, proyecto.fechaLimite)).map((t) => t.id),
    atrasadas: tareas.filter((t) => estaAtrasada(t, dia)).map((t) => t.id),
    dependencias,
  };
}

export interface TareaDeHoy {
  tarea: Tarea;
  proyecto: Proyecto;
  atrasada: boolean;
}

export type Entrega =
  | { tipo: 'hito'; fecha: FechaLocal; tarea: Tarea; proyecto: Proyecto }
  | { tipo: 'fecha_limite'; fecha: FechaLocal; proyecto: Proyecto };

export interface PanelDeHoy {
  hoy: FechaLocal;
  /** Atrasadas primero, luego en curso y las que ya empezaron, por fecha de fin. */
  tareas: TareaDeHoy[];
  /** Hitos y fechas límite de hoy a 14 días, más las fechas límite vencidas de proyectos sin terminar. */
  entregas: Entrega[];
}

/** «Hoy»: qué me toca ahora y qué entrego pronto, de los proyectos en marcha. */
export async function obtenerPanelDeHoy(deps: DependenciasDeProyectos): Promise<PanelDeHoy> {
  const dia = hoy(deps.reloj);
  const hasta = sumarDias(dia, DIAS_DE_PROXIMAS_ENTREGAS);
  const proyectos = (await deps.proyectos.listar()).filter(estaEnMarcha);
  const porId = new Map(proyectos.map((p) => [p.id, p]));
  const tareas = await deps.tareas.deProyectos(proyectos.map((p) => p.id));

  const deHoy: TareaDeHoy[] = tareas
    .filter(
      (t) =>
        t.tipo === 'tarea' &&
        t.estado !== 'hecha' &&
        // Del backlog, solo las que ya están en curso
        (t.estado === 'en_curso' || (t.fechaInicio !== null && t.fechaInicio <= dia)),
    )
    .map((tarea) => ({
      tarea,
      proyecto: porId.get(tarea.proyectoId)!,
      atrasada: estaAtrasada(tarea, dia),
    }))
    .sort(
      (a, b) =>
        Number(b.atrasada) - Number(a.atrasada) ||
        // Las del backlog (sin fin) van después
        (a.tarea.fechaFin ?? '9999').localeCompare(b.tarea.fechaFin ?? '9999') ||
        a.tarea.orden - b.tarea.orden,
    );

  const entregas: Entrega[] = [
    ...tareas
      .filter(estaProgramada)
      .filter((t) => t.tipo === 'hito' && t.estado !== 'hecha' && t.fechaInicio <= hasta)
      .map((tarea) => ({
        tipo: 'hito' as const,
        fecha: tarea.fechaInicio,
        tarea,
        proyecto: porId.get(tarea.proyectoId)!,
      })),
    ...proyectos
      .filter((p) => p.fechaLimite !== null && p.fechaLimite <= hasta)
      .map((proyecto) => ({
        tipo: 'fecha_limite' as const,
        fecha: proyecto.fechaLimite!,
        proyecto,
      })),
  ].sort((a, b) => a.fecha.localeCompare(b.fecha));

  return { hoy: dia, tareas: deHoy, entregas };
}

/** Proyectos de un cliente, para su ficha. */
export async function proyectosDeCliente(deps: DependenciasDeProyectos, clienteId: string) {
  return listarProyectos(deps, { clienteId, estado: 'todos' });
}

export interface FilaDeLineaDeTiempo {
  proyecto: Proyecto;
  /** Desde el inicio del proyecto (o su primera tarea) hasta su fecha límite (o su última tarea). */
  inicio: FechaLocal;
  fin: FechaLocal;
  avance: number | null;
  /** Hitos pendientes. */
  hitos: TareaProgramada[];
}

export interface EntregaDeLaSemana {
  fecha: FechaLocal;
  proyecto: Proyecto;
  /** Título del hito, o `null` si es la fecha límite del proyecto. */
  hito: string | null;
}

export interface LineaDeTiempo {
  hoy: FechaLocal;
  desde: FechaLocal;
  hasta: FechaLocal;
  filas: FilaDeLineaDeTiempo[];
  /** Semanas (desde la actual) con entregas de dos o más proyectos. */
  cruces: { semana: FechaLocal; entregas: EntregaDeLaSemana[] }[];
}

/** Todos los proyectos en marcha en una sola línea de tiempo, para ver cruces de entregas. */
export async function obtenerLineaDeTiempo(deps: DependenciasDeProyectos): Promise<LineaDeTiempo> {
  const dia = hoy(deps.reloj);
  const proyectos = (await deps.proyectos.listar()).filter(estaEnMarcha);
  const tareas = await deps.tareas.deProyectos(proyectos.map((p) => p.id));

  const filas = proyectos.map((proyecto): FilaDeLineaDeTiempo => {
    const propias = tareas.filter((t) => t.proyectoId === proyecto.id);
    const rango = rangoDeFase(propias);
    const inicio = rango ? fechaMinima(proyecto.fechaInicio, rango.inicio) : proyecto.fechaInicio;
    const finDeTareas = rango?.fin ?? inicio;
    const fin = proyecto.fechaLimite ? fechaMaxima(proyecto.fechaLimite, finDeTareas) : finDeTareas;
    return {
      proyecto,
      inicio,
      fin,
      avance: avanceDelProyecto(propias),
      hitos: propias
        .filter(estaProgramada)
        .filter((t) => t.tipo === 'hito' && t.estado !== 'hecha'),
    };
  });

  const entregas: EntregaDeLaSemana[] = filas.flatMap(({ proyecto, hitos }) => [
    ...hitos.map((h) => ({ fecha: h.fechaInicio, proyecto, hito: h.titulo })),
    ...(proyecto.fechaLimite ? [{ fecha: proyecto.fechaLimite, proyecto, hito: null }] : []),
  ]);
  const estaSemana = inicioDeSemana(dia);
  const porSemana = new Map<FechaLocal, EntregaDeLaSemana[]>();
  for (const entrega of entregas) {
    const semana = inicioDeSemana(entrega.fecha);
    if (semana < estaSemana) continue;
    porSemana.set(semana, [...(porSemana.get(semana) ?? []), entrega]);
  }
  const cruces = [...porSemana.entries()]
    .filter(([, lista]) => new Set(lista.map((e) => e.proyecto.id)).size >= 2)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([semana, lista]) => ({
      semana,
      entregas: lista.sort((a, b) => a.fecha.localeCompare(b.fecha)),
    }));

  const desde = filas.reduce((m, f) => fechaMinima(m, f.inicio), dia);
  const hasta = filas.reduce((m, f) => fechaMaxima(m, f.fin), dia);
  return {
    hoy: dia,
    desde,
    hasta,
    filas: filas.sort((a, b) => a.inicio.localeCompare(b.inicio)),
    cruces,
  };
}
