import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  pgTable,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { listaSql, marcasDeTiempo } from '@/compartido/infraestructura/esquema';
import { tablaDeClientes } from '@/modulos/clientes';
import {
  COLORES_DE_PROYECTO,
  ESTADOS_DE_PROYECTO,
  ESTADOS_DE_TAREA,
  PRIORIDADES,
  TIPOS_DE_PROYECTO,
  TIPOS_DE_TAREA,
} from '../dominio/valores';

export const tablaDeProyectos = pgTable(
  'proyectos',
  {
    id: uuid('id').primaryKey(),
    nombre: text('nombre').notNull(),
    tipo: text('tipo').notNull(),
    clienteId: uuid('cliente_id').references(() => tablaDeClientes.id, { onDelete: 'restrict' }),
    estado: text('estado').notNull(),
    prioridad: text('prioridad').notNull(),
    fechaInicio: date('fecha_inicio', { mode: 'string' }).notNull(),
    fechaLimite: date('fecha_limite', { mode: 'string' }),
    color: text('color').notNull(),
    ...marcasDeTiempo(),
  },
  (t) => [
    check('proyectos_tipo_check', sql`${t.tipo} in (${listaSql(TIPOS_DE_PROYECTO)})`),
    check('proyectos_estado_check', sql`${t.estado} in (${listaSql(ESTADOS_DE_PROYECTO)})`),
    check('proyectos_prioridad_check', sql`${t.prioridad} in (${listaSql(PRIORIDADES)})`),
    check('proyectos_color_check', sql`${t.color} in (${listaSql(COLORES_DE_PROYECTO)})`),
    check(
      'proyectos_freelance_con_cliente_check',
      sql`${t.tipo} <> 'freelance' or ${t.clienteId} is not null`,
    ),
    check(
      'proyectos_fechas_check',
      sql`${t.fechaLimite} is null or ${t.fechaLimite} >= ${t.fechaInicio}`,
    ),
    index('proyectos_cliente_idx').on(t.clienteId),
  ],
);

export const tablaDeFases = pgTable(
  'fases',
  {
    id: uuid('id').primaryKey(),
    proyectoId: uuid('proyecto_id')
      .notNull()
      .references(() => tablaDeProyectos.id, { onDelete: 'restrict' }),
    nombre: text('nombre').notNull(),
    orden: integer('orden').notNull(),
    ...marcasDeTiempo(),
  },
  (t) => [index('fases_proyecto_idx').on(t.proyectoId, t.orden)],
);

export const tablaDeTareas = pgTable(
  'tareas',
  {
    id: uuid('id').primaryKey(),
    proyectoId: uuid('proyecto_id')
      .notNull()
      .references(() => tablaDeProyectos.id, { onDelete: 'restrict' }),
    faseId: uuid('fase_id').references(() => tablaDeFases.id, { onDelete: 'set null' }),
    titulo: text('titulo').notNull(),
    descripcion: text('descripcion'),
    tipo: text('tipo').notNull(),
    estado: text('estado').notNull(),
    // Ambas nulas en las tareas del backlog
    fechaInicio: date('fecha_inicio', { mode: 'string' }),
    fechaFin: date('fecha_fin', { mode: 'string' }),
    avance: smallint('avance').notNull(),
    minutosEstimados: integer('minutos_estimados'),
    minutosReales: integer('minutos_reales').notNull().default(0),
    orden: integer('orden').notNull(),
    ...marcasDeTiempo(),
  },
  (t) => [
    check('tareas_tipo_check', sql`${t.tipo} in (${listaSql(TIPOS_DE_TAREA)})`),
    check('tareas_estado_check', sql`${t.estado} in (${listaSql(ESTADOS_DE_TAREA)})`),
    check('tareas_fechas_check', sql`${t.fechaFin} >= ${t.fechaInicio}`),
    check('tareas_backlog_check', sql`(${t.fechaInicio} is null) = (${t.fechaFin} is null)`),
    check('tareas_hito_con_fecha_check', sql`${t.tipo} <> 'hito' or ${t.fechaInicio} is not null`),
    check('tareas_hito_un_dia_check', sql`${t.tipo} <> 'hito' or ${t.fechaFin} = ${t.fechaInicio}`),
    check('tareas_avance_check', sql`${t.avance} between 0 and 100`),
    check('tareas_hecha_completa_check', sql`${t.estado} <> 'hecha' or ${t.avance} = 100`),
    check(
      'tareas_minutos_check',
      sql`${t.minutosReales} >= 0 and (${t.minutosEstimados} is null or ${t.minutosEstimados} >= 0)`,
    ),
    index('tareas_proyecto_orden_idx').on(t.proyectoId, t.orden),
    index('tareas_fechas_idx').on(t.fechaInicio, t.fechaFin),
    index('tareas_actualizado_idx').on(t.actualizadoEn),
  ],
);

export const tablaDeDependencias = pgTable(
  'dependencias',
  {
    id: uuid('id').primaryKey(),
    proyectoId: uuid('proyecto_id')
      .notNull()
      .references(() => tablaDeProyectos.id, { onDelete: 'restrict' }),
    tareaPreviaId: uuid('tarea_previa_id')
      .notNull()
      .references(() => tablaDeTareas.id, { onDelete: 'restrict' }),
    tareaSiguienteId: uuid('tarea_siguiente_id')
      .notNull()
      .references(() => tablaDeTareas.id, { onDelete: 'restrict' }),
    ...marcasDeTiempo(),
  },
  (t) => [
    check('dependencias_distintas_check', sql`${t.tareaPreviaId} <> ${t.tareaSiguienteId}`),
    // Una sola dependencia vigente por par; las archivadas quedan como historial
    uniqueIndex('dependencias_par_vigente_idx')
      .on(t.tareaPreviaId, t.tareaSiguienteId)
      .where(sql`${t.archivadoEn} is null`),
    index('dependencias_proyecto_idx').on(t.proyectoId),
  ],
);
