import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { tablaDeTareas } from './proyectos.esquema';

/** La copia de cada tarea en Mis Tareas: su id allí y lo último que se le envió. */
export const tablaDeCopiasRemotas = pgTable('copias_en_mis_tareas', {
  tareaId: uuid('tarea_id')
    .primaryKey()
    .references(() => tablaDeTareas.id, { onDelete: 'cascade' }),
  idRemoto: text('id_remoto'),
  carga: text('carga'),
  error: text('error'),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull(),
});

/** Valores sueltos de la sincronización, como el último `updatedAt` recibido. */
export const tablaDeEstadoDeSincronizacion = pgTable('estado_de_sincronizacion', {
  clave: text('clave').primaryKey(),
  valor: text('valor').notNull(),
});
