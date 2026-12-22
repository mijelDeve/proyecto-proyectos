import { sql } from 'drizzle-orm';
import { baseDeDatos } from '../base-de-datos';

/** Vacía las tablas entre pruebas de integración (solo la base *_test). */
export async function limpiarBaseDeDatos() {
  await baseDeDatos().execute(
    sql`truncate estado_de_sincronizacion, copias_en_mis_tareas, dependencias, tareas, fases, proyectos, clientes cascade`,
  );
}
