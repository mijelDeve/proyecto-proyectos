import { sql } from 'drizzle-orm';
import { baseDeDatos } from '../base-de-datos';

/** Vacía las tablas entre pruebas de integración (solo la base *_test). */
export async function limpiarBaseDeDatos() {
  await baseDeDatos().execute(
    sql`truncate dependencias, tareas, fases, proyectos, clientes cascade`,
  );
}
