import 'server-only';
import { eq } from 'drizzle-orm';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type { CopiaRemota, RegistroDeCopiasRemotas } from '../aplicacion/puertos/sistema-de-tareas';
import { tablaDeCopiasRemotas, tablaDeEstadoDeSincronizacion } from './sincronizacion.esquema';

const CURSOR = 'mis_tareas_cursor';

export class RegistroDrizzleDeCopiasRemotas implements RegistroDeCopiasRemotas {
  constructor(private readonly bd: BaseDeDatos) {}

  async todas(): Promise<CopiaRemota[]> {
    return this.bd.select().from(tablaDeCopiasRemotas);
  }

  async guardar(copia: CopiaRemota) {
    await this.bd
      .insert(tablaDeCopiasRemotas)
      .values(copia)
      .onConflictDoUpdate({ target: tablaDeCopiasRemotas.tareaId, set: { ...copia } });
  }

  async cursor() {
    const [fila] = await this.bd
      .select()
      .from(tablaDeEstadoDeSincronizacion)
      .where(eq(tablaDeEstadoDeSincronizacion.clave, CURSOR));
    return fila?.valor ?? null;
  }

  async guardarCursor(cursor: string) {
    await this.bd
      .insert(tablaDeEstadoDeSincronizacion)
      .values({ clave: CURSOR, valor: cursor })
      .onConflictDoUpdate({ target: tablaDeEstadoDeSincronizacion.clave, set: { valor: cursor } });
  }
}
