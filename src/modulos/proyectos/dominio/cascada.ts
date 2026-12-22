import { diasEntre, sumarDias, type FechaLocal } from '@/compartido/dominio/fecha-local';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { fechaCorta } from '@/compartido/dominio/texto-de-fecha';
import { estaVigente, type Dependencia } from './dependencia';
import { error, type ErrorDeProyectos } from './errores';
import { estaProgramada, type Tarea, type TareaProgramada } from './tarea';

export interface Fechas {
  inicio: FechaLocal;
  fin: FechaLocal;
}

/** Un cambio de fechas aplicado o por aplicar. Sirve también para deshacerlo. */
export interface CambioDeFechas {
  tareaId: string;
  titulo: string;
  antes: Fechas;
  despues: Fechas;
}

interface Grafo {
  tareas: Map<string, TareaProgramada>;
  previas: Map<string, string[]>;
  siguientes: Map<string, string[]>;
}

function grafo(tareas: readonly Tarea[], dependencias: readonly Dependencia[]): Grafo {
  // Las tareas del backlog no tienen fechas ni dependencias: quedan fuera del cronograma
  const porId = new Map(
    tareas
      .filter(estaProgramada)
      .filter((t) => t.archivadoEn === null)
      .map((t) => [t.id, t]),
  );
  const previas = new Map<string, string[]>();
  const siguientes = new Map<string, string[]>();
  for (const d of dependencias) {
    if (!estaVigente(d) || !porId.has(d.tareaPreviaId) || !porId.has(d.tareaSiguienteId)) continue;
    previas.set(d.tareaSiguienteId, [...(previas.get(d.tareaSiguienteId) ?? []), d.tareaPreviaId]);
    siguientes.set(d.tareaPreviaId, [
      ...(siguientes.get(d.tareaPreviaId) ?? []),
      d.tareaSiguienteId,
    ]);
  }
  return { tareas: porId, previas, siguientes };
}

/** Orden topológico (las dependencias vigentes nunca forman ciclos). */
function ordenTopologico({ tareas, previas, siguientes }: Grafo): string[] {
  const pendientes = new Map([...tareas.keys()].map((id) => [id, previas.get(id)?.length ?? 0]));
  const listas = [...tareas.keys()].filter((id) => pendientes.get(id) === 0);
  const orden: string[] = [];
  while (listas.length > 0) {
    const id = listas.shift()!;
    orden.push(id);
    for (const s of siguientes.get(id) ?? []) {
      const resto = pendientes.get(s)! - 1;
      pendientes.set(s, resto);
      if (resto === 0) listas.push(s);
    }
  }
  return orden;
}

function descendientes(desde: readonly string[], siguientes: Map<string, string[]>): Set<string> {
  const vistas = new Set<string>();
  const pendientes = [...desde];
  while (pendientes.length > 0) {
    const id = pendientes.pop()!;
    for (const s of siguientes.get(id) ?? []) {
      if (!vistas.has(s)) {
        vistas.add(s);
        pendientes.push(s);
      }
    }
  }
  return vistas;
}

/**
 * Calcula qué fechas cambian si una tarea toma `nuevas` fechas (o si se acaba de añadir una
 * dependencia desde `desde`). Las siguientes que quedan antes del fin de su previa se desplazan
 * conservando su duración en días corridos. Adelantar no arrastra a nadie. Una tarea hecha nunca
 * se mueve sola: si lo necesita, se rechaza todo.
 */
export function planificarFechas(
  tareas: readonly Tarea[],
  dependencias: readonly Dependencia[],
  opciones: { manual?: { tareaId: string; fechas: Fechas }; desde?: readonly string[] },
): Resultado<CambioDeFechas[], ErrorDeProyectos> {
  const g = grafo(tareas, dependencias);
  const fechas = new Map(
    [...g.tareas.values()].map((t) => [t.id, { inicio: t.fechaInicio, fin: t.fechaFin }]),
  );
  const { manual } = opciones;

  if (manual) {
    fechas.set(manual.tareaId, manual.fechas);
    const tarea = g.tareas.get(manual.tareaId)!;
    for (const p of g.previas.get(manual.tareaId) ?? []) {
      const finPrevia = fechas.get(p)!.fin;
      if (manual.fechas.inicio <= finPrevia) {
        return fallo(
          error(
            'empieza_antes_de_previa',
            `«${tarea.titulo}» depende de «${g.tareas.get(p)!.titulo}», que termina el ${fechaCorta(finPrevia)}: puede empezar desde el ${fechaCorta(sumarDias(finPrevia, 1))}.`,
            'fechaInicio',
          ),
        );
      }
    }
  }

  const origen = [...(opciones.desde ?? []), ...(manual ? [manual.tareaId] : [])];
  const afectables = descendientes(origen, g.siguientes);
  for (const id of ordenTopologico(g)) {
    if (!afectables.has(id) || id === manual?.tareaId) continue;
    const actual = fechas.get(id)!;
    const minimo = (g.previas.get(id) ?? [])
      .map((p) => sumarDias(fechas.get(p)!.fin, 1))
      .reduce((a, b) => (a > b ? a : b), actual.inicio);
    if (minimo === actual.inicio) continue;
    const tarea = g.tareas.get(id)!;
    if (tarea.estado === 'hecha') {
      return fallo(
        error(
          'hecha_bloquea_cascada',
          `«${tarea.titulo}» está hecha y no se mueve sola: tendría que empezar el ${fechaCorta(minimo)}. Cambia sus fechas a mano o quita la dependencia.`,
        ),
      );
    }
    const desplazamiento = diasEntre(actual.inicio, minimo);
    fechas.set(id, { inicio: minimo, fin: sumarDias(actual.fin, desplazamiento) });
  }

  const cambios: CambioDeFechas[] = [];
  const orden = manual
    ? [manual.tareaId, ...ordenTopologico(g).filter((id) => id !== manual.tareaId)]
    : ordenTopologico(g);
  for (const id of orden) {
    const t = g.tareas.get(id)!;
    const despues = fechas.get(id)!;
    if (despues.inicio !== t.fechaInicio || despues.fin !== t.fechaFin) {
      cambios.push({
        tareaId: id,
        titulo: t.titulo,
        antes: { inicio: t.fechaInicio, fin: t.fechaFin },
        despues,
      });
    }
  }
  return exito(cambios);
}

/** Dependencias vigentes que no se cumplen con las fechas actuales. */
export function dependenciasIncumplidas(
  tareas: readonly Tarea[],
  dependencias: readonly Dependencia[],
): Dependencia[] {
  const porId = new Map(
    tareas
      .filter(estaProgramada)
      .filter((t) => t.archivadoEn === null)
      .map((t) => [t.id, t]),
  );
  return dependencias.filter((d) => {
    const previa = porId.get(d.tareaPreviaId);
    const siguiente = porId.get(d.tareaSiguienteId);
    return estaVigente(d) && previa && siguiente && siguiente.fechaInicio <= previa.fechaFin;
  });
}
