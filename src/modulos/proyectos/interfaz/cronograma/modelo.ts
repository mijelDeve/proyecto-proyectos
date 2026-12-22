import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { fechaMaxima, fechaMinima, sumarDias } from '@/compartido/dominio/fecha-local';
import type { DetalleDeProyecto } from '../../aplicacion/consultas';
import { estaProgramada } from '../../dominio/tarea';
import type { EstadoDeTarea } from '../../dominio/valores';

/**
 * Modelo propio del cronograma. El componente de Gantt (SVAR) solo recibe esto: si se
 * reemplaza la librería, nada más cambia.
 */
export interface FilaDelCronograma {
  id: string;
  titulo: string;
  tipo: 'fase' | 'tarea' | 'hito';
  faseId: string | null;
  inicio: FechaLocal;
  fin: FechaLocal;
  avance: number;
  estado: EstadoDeTarea | null;
}

export interface EnlaceDelCronograma {
  id: string;
  previaId: string;
  siguienteId: string;
}

export interface Cronograma {
  filas: FilaDelCronograma[];
  enlaces: EnlaceDelCronograma[];
  desde: FechaLocal;
  hasta: FechaLocal;
  hoy: FechaLocal;
  color: string;
}

/** Fases (con sus fechas calculadas) seguidas de sus tareas; al final, las tareas sin fase. */
export function cronogramaDe(detalle: DetalleDeProyecto): Cronograma {
  const filas: FilaDelCronograma[] = [];
  for (const grupo of detalle.grupos) {
    if (!grupo.tareas.some(estaProgramada)) continue;
    if (grupo.fase && grupo.rango) {
      filas.push({
        id: grupo.fase.id,
        titulo: grupo.fase.nombre,
        tipo: 'fase',
        faseId: null,
        inicio: grupo.rango.inicio,
        fin: grupo.rango.fin,
        avance: grupo.avance ?? 0,
        estado: null,
      });
    }
    // Las del backlog no tienen fechas: no entran en el cronograma
    for (const t of grupo.tareas.filter(estaProgramada)) {
      filas.push({
        id: t.id,
        titulo: t.titulo,
        tipo: t.tipo,
        faseId: t.faseId,
        inicio: t.fechaInicio,
        fin: t.fechaFin,
        avance: t.avance,
        estado: t.estado,
      });
    }
  }
  const { proyecto, hoy } = detalle;
  const inicio = filas.reduce(
    (m, f) => fechaMinima(m, f.inicio),
    fechaMinima(proyecto.fechaInicio, hoy),
  );
  const fin = filas.reduce(
    (m, f) => fechaMaxima(m, f.fin),
    fechaMaxima(proyecto.fechaLimite ?? hoy, hoy),
  );
  return {
    filas,
    enlaces: detalle.dependencias.map((d) => ({
      id: d.id,
      previaId: d.tareaPreviaId,
      siguienteId: d.tareaSiguienteId,
    })),
    // Margen para poder arrastrar más allá de los extremos
    desde: sumarDias(inicio, -7),
    hasta: sumarDias(fin, 21),
    hoy,
    color: proyecto.color,
  };
}
