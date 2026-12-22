import 'server-only';
import { and, asc, count, eq, inArray, isNull, max, sql } from 'drizzle-orm';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { esUuid } from '@/compartido/infraestructura/uuid';
import type {
  RepositorioDeDependencias,
  RepositorioDeFases,
  RepositorioDeProyectos,
  RepositorioDeTareas,
} from '../aplicacion/puertos/repositorios';
import type { Dependencia } from '../dominio/dependencia';
import type { Fase } from '../dominio/fase';
import type { Proyecto } from '../dominio/proyecto';
import type { Tarea } from '../dominio/tarea';
import { aDependencia, aFase, aProyecto, aTarea } from './mapeadores';
import {
  tablaDeDependencias,
  tablaDeFases,
  tablaDeProyectos,
  tablaDeTareas,
} from './proyectos.esquema';

export class RepositorioDrizzleDeProyectos implements RepositorioDeProyectos {
  constructor(private readonly bd: BaseDeDatos) {}

  async buscar(id: string) {
    if (!esUuid(id)) return null;
    const [fila] = await this.bd.select().from(tablaDeProyectos).where(eq(tablaDeProyectos.id, id));
    return fila ? aProyecto(fila) : null;
  }

  async listar({
    incluirArchivados = false,
    clienteId,
  }: { incluirArchivados?: boolean; clienteId?: string } = {}) {
    const filas = await this.bd
      .select()
      .from(tablaDeProyectos)
      .where(
        and(
          incluirArchivados ? undefined : isNull(tablaDeProyectos.archivadoEn),
          clienteId === undefined ? undefined : eq(tablaDeProyectos.clienteId, clienteId),
        ),
      )
      .orderBy(
        sql`${tablaDeProyectos.fechaLimite} asc nulls last`,
        asc(sql`lower(${tablaDeProyectos.nombre})`),
      );
    return filas.map(aProyecto);
  }

  async contar() {
    const [fila] = await this.bd.select({ total: count() }).from(tablaDeProyectos);
    return fila?.total ?? 0;
  }

  async guardar(proyecto: Proyecto) {
    await this.bd
      .insert(tablaDeProyectos)
      .values(proyecto)
      .onConflictDoUpdate({ target: tablaDeProyectos.id, set: { ...proyecto } });
  }
}

export class RepositorioDrizzleDeFases implements RepositorioDeFases {
  constructor(private readonly bd: BaseDeDatos) {}

  async buscar(id: string) {
    if (!esUuid(id)) return null;
    const [fila] = await this.bd.select().from(tablaDeFases).where(eq(tablaDeFases.id, id));
    return fila ? aFase(fila) : null;
  }

  async deProyecto(proyectoId: string) {
    const filas = await this.bd
      .select()
      .from(tablaDeFases)
      .where(and(eq(tablaDeFases.proyectoId, proyectoId), isNull(tablaDeFases.archivadoEn)))
      .orderBy(asc(tablaDeFases.orden));
    return filas.map(aFase);
  }

  async guardar(fase: Fase) {
    await this.bd
      .insert(tablaDeFases)
      .values(fase)
      .onConflictDoUpdate({ target: tablaDeFases.id, set: { ...fase } });
  }
}

export class RepositorioDrizzleDeTareas implements RepositorioDeTareas {
  constructor(private readonly bd: BaseDeDatos) {}

  async buscar(id: string) {
    if (!esUuid(id)) return null;
    const [fila] = await this.bd.select().from(tablaDeTareas).where(eq(tablaDeTareas.id, id));
    return fila ? aTarea(fila) : null;
  }

  async deProyectos(proyectoIds: readonly string[]) {
    if (proyectoIds.length === 0) return [];
    const filas = await this.bd
      .select()
      .from(tablaDeTareas)
      .where(
        and(inArray(tablaDeTareas.proyectoId, [...proyectoIds]), isNull(tablaDeTareas.archivadoEn)),
      )
      .orderBy(asc(tablaDeTareas.orden));
    return filas.map(aTarea);
  }

  async todas() {
    const filas = await this.bd.select().from(tablaDeTareas).orderBy(asc(tablaDeTareas.orden));
    return filas.map(aTarea);
  }

  async siguienteOrden(proyectoId: string) {
    const [fila] = await this.bd
      .select({ mayor: max(tablaDeTareas.orden) })
      .from(tablaDeTareas)
      .where(eq(tablaDeTareas.proyectoId, proyectoId));
    return (fila?.mayor ?? 0) + 1;
  }

  async guardar(tarea: Tarea) {
    await this.bd
      .insert(tablaDeTareas)
      .values(tarea)
      .onConflictDoUpdate({ target: tablaDeTareas.id, set: { ...tarea } });
  }

  async guardarVarias(tareas: readonly Tarea[]) {
    if (tareas.length === 0) return;
    await this.bd.transaction(async (tx) => {
      for (const tarea of tareas) {
        await tx
          .insert(tablaDeTareas)
          .values(tarea)
          .onConflictDoUpdate({ target: tablaDeTareas.id, set: { ...tarea } });
      }
    });
  }
}

export class RepositorioDrizzleDeDependencias implements RepositorioDeDependencias {
  constructor(private readonly bd: BaseDeDatos) {}

  async buscar(id: string) {
    if (!esUuid(id)) return null;
    const [fila] = await this.bd
      .select()
      .from(tablaDeDependencias)
      .where(eq(tablaDeDependencias.id, id));
    return fila ? aDependencia(fila) : null;
  }

  async deProyecto(proyectoId: string) {
    if (!esUuid(proyectoId)) return [];
    const filas = await this.bd
      .select()
      .from(tablaDeDependencias)
      .where(
        and(
          eq(tablaDeDependencias.proyectoId, proyectoId),
          isNull(tablaDeDependencias.archivadoEn),
        ),
      )
      .orderBy(asc(tablaDeDependencias.creadoEn));
    return filas.map(aDependencia);
  }

  async guardarJunto({
    dependencias = [],
    tareas = [],
  }: {
    dependencias?: readonly Dependencia[];
    tareas?: readonly Tarea[];
  }) {
    if (dependencias.length === 0 && tareas.length === 0) return;
    await this.bd.transaction(async (tx) => {
      // Primero las tareas: así una dependencia nueva nunca queda incumplida a medias
      for (const tarea of tareas) {
        await tx
          .insert(tablaDeTareas)
          .values(tarea)
          .onConflictDoUpdate({ target: tablaDeTareas.id, set: { ...tarea } });
      }
      for (const dependencia of dependencias) {
        await tx
          .insert(tablaDeDependencias)
          .values(dependencia)
          .onConflictDoUpdate({ target: tablaDeDependencias.id, set: { ...dependencia } });
      }
    });
  }
}
