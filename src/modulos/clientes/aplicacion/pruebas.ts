import type { Cliente } from '../dominio/cliente';
import type { RepositorioDeClientes } from './puertos/repositorio-de-clientes';

export class ClientesEnMemoria implements RepositorioDeClientes {
  readonly filas = new Map<string, Cliente>();

  async buscar(id: string) {
    return this.filas.get(id) ?? null;
  }

  async listar({ incluirArchivados = false } = {}) {
    return [...this.filas.values()]
      .filter((c) => incluirArchivados || c.archivadoEn === null)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
  }

  async guardar(cliente: Cliente) {
    this.filas.set(cliente.id, cliente);
  }
}
