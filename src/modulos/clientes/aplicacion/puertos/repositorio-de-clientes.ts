import type { Cliente } from '../../dominio/cliente';

export interface RepositorioDeClientes {
  buscar(id: string): Promise<Cliente | null>;
  /** Por nombre, sin distinguir mayúsculas. Sin archivados salvo que se pidan. */
  listar(opciones?: { incluirArchivados?: boolean }): Promise<Cliente[]>;
  guardar(cliente: Cliente): Promise<void>;
}
