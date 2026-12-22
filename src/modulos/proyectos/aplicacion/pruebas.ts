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
import type {
  CargaDeTareaRemota,
  CopiaRemota,
  EstadoRemoto,
  RegistroDeCopiasRemotas,
  SistemaDeTareas,
  TareaRemota,
} from './puertos/sistema-de-tareas';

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
  async todas() {
    return [...this.filas.values()];
  }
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

/** Mis Tareas de mentira: guarda las copias y deja simular cambios, borrados y caídas. */
export class SistemaDeTareasEnMemoria implements SistemaDeTareas {
  readonly tareas = new Map<string, TareaRemota & { carga: CargaDeTareaRemota }>();
  disponible = true;
  private n = 0;
  private reloj = 0;
  private marca = () => new Date(Date.UTC(2026, 11, 21, 15, 0, this.reloj++)).toISOString();
  private caida = () => ({ ok: false, tipo: 'no_disponible', mensaje: 'Sin conexión.' }) as const;

  async crear(externalId: string, carga: CargaDeTareaRemota) {
    if (!this.disponible) return this.caida();
    const existente = [...this.tareas.values()].find((t) => t.externalId === externalId);
    if (existente) return { ok: true as const, valor: { tarea: existente, creada: false } };
    const tarea = {
      id: `r${++this.n}`,
      externalId,
      status: carga.status,
      updatedAt: this.marca(),
      carga,
    };
    this.tareas.set(tarea.id, tarea);
    return { ok: true as const, valor: { tarea, creada: true } };
  }

  async actualizar(id: string, carga: CargaDeTareaRemota) {
    if (!this.disponible) return this.caida();
    const tarea = this.tareas.get(id);
    if (!tarea) return { ok: false as const, tipo: 'no_existe' as const, mensaje: 'No existe.' };
    const nueva = { ...tarea, carga, status: carga.status, updatedAt: this.marca() };
    this.tareas.set(id, nueva);
    return { ok: true as const, valor: nueva };
  }

  async eliminar(id: string) {
    if (!this.disponible) return this.caida();
    if (!this.tareas.delete(id)) {
      return { ok: false as const, tipo: 'no_existe' as const, mensaje: 'No existe.' };
    }
    return { ok: true as const, valor: null };
  }

  async cambiosDesde(instante: string | null) {
    if (!this.disponible) return this.caida();
    return {
      ok: true as const,
      valor: [...this.tareas.values()].filter((t) => instante === null || t.updatedAt >= instante),
    };
  }

  /** Lo que haría la persona en la interfaz de Mis Tareas. */
  cambiarEstado(id: string, status: EstadoRemoto) {
    const tarea = this.tareas.get(id)!;
    this.tareas.set(id, { ...tarea, status, updatedAt: this.marca() });
  }
}

export class CopiasEnMemoria implements RegistroDeCopiasRemotas {
  readonly filas = new Map<string, CopiaRemota>();
  private ultimo: string | null = null;
  async todas() {
    return [...this.filas.values()];
  }
  async guardar(copia: CopiaRemota) {
    this.filas.set(copia.tareaId, copia);
  }
  async cursor() {
    return this.ultimo;
  }
  async guardarCursor(cursor: string) {
    this.ultimo = cursor;
  }
}
