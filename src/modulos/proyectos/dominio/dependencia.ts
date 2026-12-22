import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { error, tareaNoEncontrada, type ErrorDeProyectos } from './errores';
import { estaProgramada, type Tarea } from './tarea';

/** Fin → inicio: la siguiente empieza, como mínimo, el día posterior al fin de la previa. */
export interface Dependencia {
  readonly id: string;
  readonly proyectoId: string;
  readonly tareaPreviaId: string;
  readonly tareaSiguienteId: string;
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
  readonly archivadoEn: Date | null;
}

export const estaVigente = (d: Dependencia) => d.archivadoEn === null;

/** Siguientes de cada tarea, solo con dependencias vigentes. */
export function siguientesPorTarea(dependencias: readonly Dependencia[]): Map<string, string[]> {
  const mapa = new Map<string, string[]>();
  for (const d of dependencias) {
    if (!estaVigente(d)) continue;
    mapa.set(d.tareaPreviaId, [...(mapa.get(d.tareaPreviaId) ?? []), d.tareaSiguienteId]);
  }
  return mapa;
}

function alcanza(desde: string, hasta: string, siguientes: Map<string, string[]>): boolean {
  const pendientes = [desde];
  const vistas = new Set<string>();
  while (pendientes.length > 0) {
    const actual = pendientes.pop()!;
    if (actual === hasta) return true;
    if (vistas.has(actual)) continue;
    vistas.add(actual);
    pendientes.push(...(siguientes.get(actual) ?? []));
  }
  return false;
}

export function crearDependencia(
  id: string,
  previa: Tarea,
  siguiente: Tarea,
  existentes: readonly Dependencia[],
  ahora: Date,
): Resultado<Dependencia, ErrorDeProyectos> {
  if (previa.archivadoEn || siguiente.archivadoEn) return fallo(tareaNoEncontrada());
  if (previa.id === siguiente.id) {
    return fallo(error('dependencia_consigo_misma', 'Una tarea no puede depender de sí misma.'));
  }
  if (previa.proyectoId !== siguiente.proyectoId) {
    return fallo(
      error('dependencia_entre_proyectos', 'Solo se enlazan tareas del mismo proyecto.'),
    );
  }
  if (!estaProgramada(previa) || !estaProgramada(siguiente)) {
    const sinFechas = estaProgramada(previa) ? siguiente : previa;
    return fallo(
      error(
        'dependencia_en_backlog',
        `«${sinFechas.titulo}» está en el backlog: ponle fechas antes de enlazarla.`,
      ),
    );
  }
  const vigentes = existentes.filter(estaVigente);
  if (vigentes.some((d) => d.tareaPreviaId === previa.id && d.tareaSiguienteId === siguiente.id)) {
    return fallo(
      error('dependencia_duplicada', `«${siguiente.titulo}» ya depende de «${previa.titulo}».`),
    );
  }
  if (alcanza(siguiente.id, previa.id, siguientesPorTarea(vigentes))) {
    return fallo(
      error(
        'dependencia_circular',
        `«${previa.titulo}» ya depende, directa o indirectamente, de «${siguiente.titulo}»: se formaría un círculo.`,
      ),
    );
  }
  return exito({
    id,
    proyectoId: previa.proyectoId,
    tareaPreviaId: previa.id,
    tareaSiguienteId: siguiente.id,
    creadoEn: ahora,
    actualizadoEn: ahora,
    archivadoEn: null,
  });
}

export const archivarDependencia = (d: Dependencia, ahora: Date): Dependencia => ({
  ...d,
  archivadoEn: ahora,
  actualizadoEn: ahora,
});
