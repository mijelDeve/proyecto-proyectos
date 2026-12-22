import 'server-only';
import { asc, eq, isNull, sql } from 'drizzle-orm';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { esUuid } from '@/compartido/infraestructura/uuid';
import type { RepositorioDeClientes } from '../aplicacion/puertos/repositorio-de-clientes';
import type { Cliente } from '../dominio/cliente';
import { tablaDeClientes } from './clientes.esquema';

type Fila = typeof tablaDeClientes.$inferSelect;

const aCliente = (fila: Fila): Cliente => ({ ...fila });

export class RepositorioDrizzleDeClientes implements RepositorioDeClientes {
  constructor(private readonly bd: BaseDeDatos) {}

  async buscar(id: string) {
    if (!esUuid(id)) return null;
    const [fila] = await this.bd.select().from(tablaDeClientes).where(eq(tablaDeClientes.id, id));
    return fila ? aCliente(fila) : null;
  }

  async listar({ incluirArchivados = false } = {}) {
    const filas = await this.bd
      .select()
      .from(tablaDeClientes)
      .where(incluirArchivados ? undefined : isNull(tablaDeClientes.archivadoEn))
      .orderBy(asc(sql`lower(${tablaDeClientes.nombre})`));
    return filas.map(aCliente);
  }

  async guardar(cliente: Cliente) {
    await this.bd
      .insert(tablaDeClientes)
      .values(cliente)
      .onConflictDoUpdate({ target: tablaDeClientes.id, set: { ...cliente } });
  }
}
