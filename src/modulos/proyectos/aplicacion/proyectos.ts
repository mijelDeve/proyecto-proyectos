import { hoy } from '@/compartido/dominio/reloj';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { error, proyectoNoEncontrado, type ErrorDeProyectos } from '../dominio/errores';
import {
  archivarProyecto,
  crearProyecto,
  editarProyecto,
  restaurarProyecto,
  type DatosDeProyecto,
  type Proyecto,
} from '../dominio/proyecto';
import { colorSiguiente } from '../dominio/valores';
import type { DependenciasDeProyectos } from './dependencias';

async function comprobarCliente(
  deps: DependenciasDeProyectos,
  proyecto: Proyecto,
  anterior: Proyecto | null,
): Promise<ErrorDeProyectos | null> {
  if (proyecto.clienteId === null || proyecto.clienteId === anterior?.clienteId) return null;
  return (await deps.clientes.existe(proyecto.clienteId))
    ? null
    : error('cliente_no_encontrado', 'Ese cliente no existe o está archivado.', 'clienteId');
}

export async function crearNuevoProyecto(
  deps: DependenciasDeProyectos,
  datos: DatosDeProyecto,
): Promise<Resultado<Proyecto, ErrorDeProyectos>> {
  const contexto = {
    hoy: hoy(deps.reloj),
    colorPorDefecto: colorSiguiente(await deps.proyectos.contar()),
  };
  const proyecto = crearProyecto(deps.nuevoId(), datos, contexto, deps.reloj.ahora());
  if (!proyecto.ok) return proyecto;
  const sinCliente = await comprobarCliente(deps, proyecto.valor, null);
  if (sinCliente) return fallo(sinCliente);
  await deps.proyectos.guardar(proyecto.valor);
  return proyecto;
}

export async function actualizarProyecto(
  deps: DependenciasDeProyectos,
  id: string,
  datos: DatosDeProyecto,
): Promise<Resultado<Proyecto, ErrorDeProyectos>> {
  const actual = await deps.proyectos.buscar(id);
  if (!actual) return fallo(proyectoNoEncontrado());
  const editado = editarProyecto(actual, datos, deps.reloj.ahora());
  if (!editado.ok) return editado;
  const sinCliente = await comprobarCliente(deps, editado.valor, actual);
  if (sinCliente) return fallo(sinCliente);
  await deps.proyectos.guardar(editado.valor);
  return editado;
}

export async function cambiarArchivoDeProyecto(
  deps: DependenciasDeProyectos,
  id: string,
  archivar: boolean,
): Promise<Resultado<Proyecto, ErrorDeProyectos>> {
  const actual = await deps.proyectos.buscar(id);
  if (!actual) return fallo(proyectoNoEncontrado());
  const ahora = deps.reloj.ahora();
  const cambiado = archivar ? archivarProyecto(actual, ahora) : restaurarProyecto(actual, ahora);
  await deps.proyectos.guardar(cambiado);
  return exito(cambiado);
}
