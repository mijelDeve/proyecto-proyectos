import type { Reloj } from '@/compartido/dominio/reloj';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import {
  archivarCliente,
  clienteNoEncontrado,
  crearCliente,
  editarCliente,
  restaurarCliente,
  type Cliente,
  type DatosDeCliente,
  type ErrorDeCliente,
} from '../dominio/cliente';
import type { RepositorioDeClientes } from './puertos/repositorio-de-clientes';

export interface DependenciasDeClientes {
  clientes: RepositorioDeClientes;
  reloj: Reloj;
  nuevoId: () => string;
}

export async function crearNuevoCliente(
  { clientes, reloj, nuevoId }: DependenciasDeClientes,
  datos: DatosDeCliente,
): Promise<Resultado<Cliente, ErrorDeCliente>> {
  const cliente = crearCliente(nuevoId(), datos, reloj.ahora());
  if (cliente.ok) await clientes.guardar(cliente.valor);
  return cliente;
}

export async function actualizarCliente(
  { clientes, reloj }: DependenciasDeClientes,
  id: string,
  datos: DatosDeCliente,
): Promise<Resultado<Cliente, ErrorDeCliente>> {
  const actual = await clientes.buscar(id);
  if (!actual) return fallo(clienteNoEncontrado());
  const editado = editarCliente(actual, datos, reloj.ahora());
  if (editado.ok) await clientes.guardar(editado.valor);
  return editado;
}

export async function cambiarArchivoDeCliente(
  { clientes, reloj }: DependenciasDeClientes,
  id: string,
  archivar: boolean,
): Promise<Resultado<Cliente, ErrorDeCliente>> {
  const actual = await clientes.buscar(id);
  if (!actual) return fallo(clienteNoEncontrado());
  const cambiado = archivar
    ? archivarCliente(actual, reloj.ahora())
    : restaurarCliente(actual, reloj.ahora());
  await clientes.guardar(cambiado);
  return exito(cambiado);
}

export const listarClientes = ({ clientes }: DependenciasDeClientes, incluirArchivados = false) =>
  clientes.listar({ incluirArchivados });

export const obtenerCliente = ({ clientes }: DependenciasDeClientes, id: string) =>
  clientes.buscar(id);
