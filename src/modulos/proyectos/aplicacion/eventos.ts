import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import type { Reloj } from '@/compartido/dominio/reloj';
import type { Proyecto } from '../dominio/proyecto';
import { HEX_DE_COLOR } from '../dominio/valores';
import type { RepositorioDeProyectos, RepositorioDeTareas } from './puertos/repositorios';
import { rutaDeTarea } from './sincronizacion';

/** Lo que recibe el calendario (docs/decisiones.md, «API de eventos para el calendario»). */
export interface EventoDeCalendario {
  readonly id: string;
  readonly origen: 'proyectos';
  readonly tipo: 'hito' | 'entrega';
  readonly titulo: string;
  readonly todoElDia: true;
  readonly inicio: FechaLocal;
  /** Inclusivo. */
  readonly fin: FechaLocal;
  readonly zonaHoraria: string;
  readonly estado: 'programada' | 'realizada' | 'cancelada';
  readonly proyecto: { readonly id: string; readonly nombre: string; readonly color: string };
  /** Relativo a la dirección de Proyectos. */
  readonly enlace: string;
  readonly modificadoEn: string;
}

export interface PaginaDeEventos {
  readonly eventos: readonly EventoDeCalendario[];
  readonly siguienteCursor: string | null;
}

export const EVENTOS_POR_PAGINA = 200;

/**
 * Hitos y fechas límite entre dos días, ambos incluidos, ordenados por `id`. Las tareas comunes no
 * van aquí: el calendario las recibe de Mis Tareas.
 */
export async function listarEventos(
  deps: { proyectos: RepositorioDeProyectos; tareas: RepositorioDeTareas; reloj: Reloj },
  { desde, hasta, cursor }: { desde: FechaLocal; hasta: FechaLocal; cursor?: string },
): Promise<PaginaDeEventos> {
  const proyectos = new Map((await deps.proyectos.listar()).map((p) => [p.id, p]));
  const tareas = await deps.tareas.deProyectos([...proyectos.keys()]);
  const enRango = (dia: FechaLocal | null): dia is FechaLocal =>
    dia !== null && dia >= desde && dia <= hasta;

  const comun = (proyecto: Proyecto, dia: FechaLocal, terminado: boolean) => ({
    origen: 'proyectos' as const,
    todoElDia: true as const,
    inicio: dia,
    fin: dia,
    zonaHoraria: deps.reloj.zonaHoraria,
    estado: terminado
      ? ('realizada' as const)
      : proyecto.estado === 'cancelado'
        ? ('cancelada' as const)
        : ('programada' as const),
    proyecto: {
      id: proyecto.id,
      nombre: proyecto.nombre,
      color: HEX_DE_COLOR[proyecto.color],
    },
  });

  const eventos: EventoDeCalendario[] = [];
  for (const tarea of tareas) {
    const proyecto = proyectos.get(tarea.proyectoId)!;
    if (tarea.tipo !== 'hito' || !enRango(tarea.fechaFin)) continue;
    eventos.push({
      id: `hito-${tarea.id}`,
      tipo: 'hito',
      titulo: tarea.titulo,
      ...comun(proyecto, tarea.fechaFin, tarea.estado === 'hecha'),
      enlace: rutaDeTarea(tarea),
      // El nombre, el color y el estado del proyecto también son parte del evento
      modificadoEn: masReciente(tarea.actualizadoEn, proyecto.actualizadoEn),
    });
  }
  for (const proyecto of proyectos.values()) {
    if (!enRango(proyecto.fechaLimite)) continue;
    eventos.push({
      id: `entrega-${proyecto.id}`,
      tipo: 'entrega',
      titulo: `Entrega de ${proyecto.nombre}`,
      ...comun(proyecto, proyecto.fechaLimite, proyecto.estado === 'terminado'),
      enlace: `/proyectos/${proyecto.id}`,
      modificadoEn: proyecto.actualizadoEn.toISOString(),
    });
  }

  const pendientes = eventos
    .filter((e) => cursor === undefined || e.id > cursor)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const pagina = pendientes.slice(0, EVENTOS_POR_PAGINA);
  return {
    eventos: pagina,
    siguienteCursor: pendientes.length > pagina.length ? pagina.at(-1)!.id : null,
  };
}

const masReciente = (a: Date, b: Date) => (a > b ? a : b).toISOString();
