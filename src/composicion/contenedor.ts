import 'server-only';
import { baseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { entorno } from '@/compartido/infraestructura/entorno';
import { RelojDelSistema } from '@/compartido/infraestructura/reloj-del-sistema';
import { nuevoUuid } from '@/compartido/infraestructura/uuid';
import * as casosDeClientes from '@/modulos/clientes/aplicacion/casos-de-uso';
import { RepositorioDrizzleDeClientes } from '@/modulos/clientes/infraestructura/repositorio-drizzle';
import { autorizaClave } from '@/compartido/infraestructura/clave-de-api';
import * as consultasDeProyectos from '@/modulos/proyectos/aplicacion/consultas';
import type { DependenciasDeProyectos } from '@/modulos/proyectos/aplicacion/dependencias';
import * as casosDeFases from '@/modulos/proyectos/aplicacion/fases';
import * as casosDeProyectos from '@/modulos/proyectos/aplicacion/proyectos';
import * as casosDeTareas from '@/modulos/proyectos/aplicacion/tareas';
import * as cronograma from '@/modulos/proyectos/aplicacion/cronograma';
import { listarEventos } from '@/modulos/proyectos/aplicacion/eventos';
import { DirectorioDrizzleDeClientes } from '@/modulos/proyectos/infraestructura/directorio-de-clientes';
import {
  RepositorioDrizzleDeDependencias,
  RepositorioDrizzleDeFases,
  RepositorioDrizzleDeProyectos,
  RepositorioDrizzleDeTareas,
} from '@/modulos/proyectos/infraestructura/repositorios-drizzle';

/**
 * Conecta los puertos con sus adaptadores. Las páginas, Server Actions y rutas de API
 * obtienen de aquí los casos de uso ya armados.
 */

export const reloj = () => new RelojDelSistema(entorno().APP_TIMEZONE);

const dependenciasDeClientes = () => ({
  clientes: new RepositorioDrizzleDeClientes(baseDeDatos()),
  reloj: reloj(),
  nuevoId: nuevoUuid,
});

const dependenciasDeProyectos = (): DependenciasDeProyectos => {
  const bd = baseDeDatos();
  return {
    proyectos: new RepositorioDrizzleDeProyectos(bd),
    fases: new RepositorioDrizzleDeFases(bd),
    tareas: new RepositorioDrizzleDeTareas(bd),
    dependencias: new RepositorioDrizzleDeDependencias(bd),
    clientes: new DirectorioDrizzleDeClientes(bd),
    reloj: reloj(),
    nuevoId: nuevoUuid,
  };
};

/** Une cada caso de uso con sus dependencias, que se crean en cada llamada. */
type Enlazados<T> = {
  [K in keyof T]: T[K] extends (deps: infer _D, ...args: infer A) => infer R
    ? (...args: A) => R
    : never;
};

function enlazar<D, T extends Record<string, unknown>>(
  dependencias: () => D,
  casos: T,
): Enlazados<T> {
  return Object.fromEntries(
    Object.entries(casos)
      .filter(([, caso]) => typeof caso === 'function')
      .map(([nombre, caso]) => [
        nombre,
        (...args: unknown[]) =>
          (caso as (d: D, ...a: unknown[]) => unknown)(dependencias(), ...args),
      ]),
  ) as Enlazados<T>;
}

export const clientes = enlazar(dependenciasDeClientes, casosDeClientes);

export const proyectos = enlazar(dependenciasDeProyectos, {
  ...casosDeProyectos,
  ...casosDeFases,
  ...casosDeTareas,
  ...cronograma,
  listarProyectos: consultasDeProyectos.listarProyectos,
  obtenerDetalleDeProyecto: consultasDeProyectos.obtenerDetalleDeProyecto,
  obtenerPanelDeHoy: consultasDeProyectos.obtenerPanelDeHoy,
  proyectosDeCliente: consultasDeProyectos.proyectosDeCliente,
  obtenerLineaDeTiempo: consultasDeProyectos.obtenerLineaDeTiempo,
  listarEventos,
});

/** ¿La petición trae la clave de solo lectura del calendario? */
export const autorizaAlCalendario = (peticion: Request) =>
  autorizaClave(peticion.headers.get('authorization'), entorno().CALENDARIO_CLAVE_HASH);
