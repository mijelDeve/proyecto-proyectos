import type { Dependencia } from '../dominio/dependencia';
import type { Fase } from '../dominio/fase';
import type { Proyecto } from '../dominio/proyecto';
import type { Tarea } from '../dominio/tarea';
import type { DirectorioDeClientes } from './puertos/directorio-de-clientes';
import type {
  RepositorioDeDependencias,
  RepositorioDeFases,
  RepositorioDeProyectos,
  RepositorioDeTareas,
} from './puertos/repositorios';

export class ProyectosEnMemoria implements RepositorioDeProyectos {
  readonly filas = new Map<string, Proyecto>();
  async buscar(id: string) {
    return this.filas.get(id) ?? null;
  }
  async listar({
    incluirArchivados = false,
    clienteId,
  }: { incluirArchivados?: boolean; clienteId?: string } = {}) {
    return [...this.filas.values()]
      .filter(
        (p) =>
          (incluirArchivados || p.archivadoEn === null) &&
          (clienteId === undefined || p.clienteId === clienteId),
      )
      .sort(
        (a, b) =>
          (a.fechaLimite ?? '9999').localeCompare(b.fechaLimite ?? '9999') ||
          a.nombre.localeCompare(b.nombre, 'es'),
      );
  }
  async contar() {
    return this.filas.size;
  }
  async guardar(proyecto: Proyecto) {
    this.filas.set(proyecto.id, proyecto);
  }
}

export class FasesEnMemoria implements RepositorioDeFases {
  readonly filas = new Map<string, Fase>();
  async buscar(id: string) {
    return this.filas.get(id) ?? null;
  }
  async deProyecto(proyectoId: string) {
    return [...this.filas.values()]
      .filter((f) => f.proyectoId === proyectoId && f.archivadoEn === null)
      .sort((a, b) => a.orden - b.orden);
  }
  async guardar(fase: Fase) {
    this.filas.set(fase.id, fase);
  }
}

export class TareasEnMemoria implements RepositorioDeTareas {
  readonly filas = new Map<string, Tarea>();
  async buscar(id: string) {
    return this.filas.get(id) ?? null;
  }
  async deProyectos(ids: readonly string[]) {
    return [...this.filas.values()]
      .filter((t) => ids.includes(t.proyectoId) && t.archivadoEn === null)
      .sort((a, b) => a.orden - b.orden);
  }
  async siguienteOrden(proyectoId: string) {
    return (
      Math.max(
        0,
        ...[...this.filas.values()].filter((t) => t.proyectoId === proyectoId).map((t) => t.orden),
      ) + 1
    );
  }
  async guardar(tarea: Tarea) {
    this.filas.set(tarea.id, tarea);
  }
  async guardarVarias(tareas: readonly Tarea[]) {
    for (const t of tareas) this.filas.set(t.id, t);
  }
}

export class ClientesConocidos implements DirectorioDeClientes {
  constructor(readonly ids = new Set<string>(['c1'])) {}
  async existe(id: string) {
    return this.ids.has(id);
  }
}

export class DependenciasEnMemoria implements RepositorioDeDependencias {
  readonly filas = new Map<string, Dependencia>();
  constructor(private readonly tareas: TareasEnMemoria) {}
  async buscar(id: string) {
    return this.filas.get(id) ?? null;
  }
  async deProyecto(proyectoId: string) {
    return [...this.filas.values()].filter(
      (d) => d.proyectoId === proyectoId && d.archivadoEn === null,
    );
  }
  async guardarJunto({
    dependencias = [],
    tareas = [],
  }: {
    dependencias?: readonly Dependencia[];
    tareas?: readonly Tarea[];
  }) {
    await this.tareas.guardarVarias(tareas);
    for (const d of dependencias) this.filas.set(d.id, d);
  }
}
