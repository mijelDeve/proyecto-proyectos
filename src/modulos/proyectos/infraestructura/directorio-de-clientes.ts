import 'server-only';
import { and, eq, isNull } from 'drizzle-orm';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { esUuid } from '@/compartido/infraestructura/uuid';
import { tablaDeClientes } from '@/modulos/clientes';
import type { DirectorioDeClientes } from '../aplicacion/puertos/directorio-de-clientes';

export class DirectorioDrizzleDeClientes implements DirectorioDeClientes {
  constructor(private readonly bd: BaseDeDatos) {}

  async existe(id: string) {
    if (!esUuid(id)) return false;
    const filas = await this.bd
      .select({ id: tablaDeClientes.id })
      .from(tablaDeClientes)
      .where(and(eq(tablaDeClientes.id, id), isNull(tablaDeClientes.archivadoEn)));
    return filas.length > 0;
  }
}
