import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { limpiarBaseDeDatos } from '@/compartido/infraestructura/pruebas/limpiar-bd';
import { nuevoUuid } from '@/compartido/infraestructura/uuid';
import {
  crearNuevoCliente,
  cambiarArchivoDeCliente,
  listarClientes,
} from '@/modulos/clientes/aplicacion/casos-de-uso';
import { RepositorioDrizzleDeClientes } from '@/modulos/clientes/infraestructura/repositorio-drizzle';
import {
  listarProyectos,
  obtenerDetalleDeProyecto,
  obtenerPanelDeHoy,
} from '../aplicacion/consultas';
import type { DependenciasDeProyectos } from '../aplicacion/dependencias';
import { agregarFase, archivarFase, moverFase } from '../aplicacion/fases';
import { crearNuevoProyecto } from '../aplicacion/proyectos';
import {
  actualizarTarea,
  crearNuevaDependencia,
  deshacerCambiosDeFechas,
} from '../aplicacion/cronograma';
import { crearNuevaTarea, moverTareaEnLista } from '../aplicacion/tareas';
import { DirectorioDrizzleDeClientes } from './directorio-de-clientes';
import {
  RepositorioDrizzleDeDependencias,
  RepositorioDrizzleDeFases,
  RepositorioDrizzleDeProyectos,
  RepositorioDrizzleDeTareas,
} from './repositorios-drizzle';

const reloj = new RelojFijo();
const bd = () => baseDeDatos();
const depsClientes = () => ({
  clientes: new RepositorioDrizzleDeClientes(bd()),
  reloj,
  nuevoId: nuevoUuid,
});
const deps = (): DependenciasDeProyectos => ({
  proyectos: new RepositorioDrizzleDeProyectos(bd()),
  fases: new RepositorioDrizzleDeFases(bd()),
  tareas: new RepositorioDrizzleDeTareas(bd()),
  dependencias: new RepositorioDrizzleDeDependencias(bd()),
  clientes: new DirectorioDrizzleDeClientes(bd()),
  reloj,
  nuevoId: nuevoUuid,
});

beforeEach(() => limpiarBaseDeDatos());
afterAll(() => cerrarBaseDeDatos());

async function cliente(nombre = 'Alma Café') {
  const r = await crearNuevoCliente(depsClientes(), { nombre });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor;
}

describe('repositorios de PostgreSQL', () => {
  it('guarda y lee clientes, por nombre sin distinguir mayúsculas', async () => {
    await cliente('zeta');
    const alfa = await cliente('Alfa');
    await crearNuevoCliente(depsClientes(), { nombre: 'beta', correo: 'b@b.pe' });
    expect((await listarClientes(depsClientes())).map((c) => c.nombre)).toEqual([
      'Alfa',
      'beta',
      'zeta',
    ]);
    await cambiarArchivoDeCliente(depsClientes(), alfa.id, true);
    expect(await listarClientes(depsClientes())).toHaveLength(2);
  });

  it('un proyecto freelance comprueba que el cliente exista y no esté archivado', async () => {
    const c = await cliente();
    expect(
      (await crearNuevoProyecto(deps(), { nombre: 'Web', tipo: 'freelance', clienteId: c.id })).ok,
    ).toBe(true);
    expect(
      await crearNuevoProyecto(deps(), {
        nombre: 'Web',
        tipo: 'freelance',
        clienteId: 'no-es-uuid',
      }),
    ).toMatchObject({
      ok: false,
      error: { codigo: 'cliente_no_encontrado' },
    });
    await cambiarArchivoDeCliente(depsClientes(), c.id, true);
    expect(
      (await crearNuevoProyecto(deps(), { nombre: 'Otro', tipo: 'freelance', clienteId: c.id })).ok,
    ).toBe(false);
  });

  it('crea tareas y fases, las ordena y calcula el detalle', async () => {
    const p = await crearNuevoProyecto(deps(), { nombre: 'Tienda', fechaLimite: '2026-12-31' });
    if (!p.ok) throw new Error();
    const a = await agregarFase(deps(), p.valor.id, 'Diseño');
    const b = await agregarFase(deps(), p.valor.id, 'Lanzamiento');
    if (!a.ok || !b.ok) throw new Error();
    await moverFase(deps(), b.valor.id, 'arriba');

    const t1 = await crearNuevaTarea(deps(), p.valor.id, {
      titulo: 'Bocetos',
      faseId: a.valor.id,
      minutosEstimados: 120,
    });
    const t2 = await crearNuevaTarea(deps(), p.valor.id, {
      titulo: 'Maqueta',
      faseId: a.valor.id,
      fechaFin: '2027-01-05',
      minutosEstimados: 360,
    });
    await crearNuevaTarea(deps(), p.valor.id, {
      titulo: 'Publicar',
      tipo: 'hito',
      faseId: b.valor.id,
      fechaInicio: '2026-12-30',
    });
    if (!t1.ok || !t2.ok) throw new Error();
    await actualizarTarea(deps(), t1.valor.id, { estado: 'hecha' });
    await moverTareaEnLista(deps(), t2.valor.id, 'arriba');

    const detalle = await obtenerDetalleDeProyecto(deps(), p.valor.id);
    expect(detalle?.grupos.map((g) => [g.fase?.nombre, g.tareas.map((t) => t.titulo)])).toEqual([
      ['Lanzamiento', ['Publicar']],
      ['Diseño', ['Maqueta', 'Bocetos']],
    ]);
    expect(detalle?.avance).toBe(25); // 120 de 480 minutos hechos
    expect(detalle?.fueraDePlazo).toEqual([t2.valor.id]);

    await archivarFase(deps(), a.valor.id);
    const despues = await obtenerDetalleDeProyecto(deps(), p.valor.id);
    expect(despues?.grupos.map((g) => g.fase?.nombre ?? null)).toEqual(['Lanzamiento', null]);
  });

  it('la base rechaza estados imposibles aunque se salte el dominio', async () => {
    const p = await crearNuevoProyecto(deps(), { nombre: 'X' });
    const t = p.ok ? await crearNuevaTarea(deps(), p.valor.id, { titulo: 'T' }) : null;
    if (!t?.ok) throw new Error();
    await expect(
      new RepositorioDrizzleDeTareas(bd()).guardar({ ...t.valor, estado: 'hecha', avance: 50 }),
    ).rejects.toThrow();
  });

  it('guarda tareas del backlog sin fechas y la base exige las dos o ninguna', async () => {
    const p = await crearNuevoProyecto(deps(), { nombre: 'X' });
    if (!p.ok) throw new Error();
    const t = await crearNuevaTarea(deps(), p.valor.id, {
      titulo: 'Idea',
      fechaInicio: null,
      fechaFin: null,
    });
    if (!t.ok) throw new Error(t.error.mensaje);
    const repositorio = new RepositorioDrizzleDeTareas(bd());
    expect(await repositorio.buscar(t.valor.id)).toMatchObject({
      fechaInicio: null,
      fechaFin: null,
    });
    await expect(
      repositorio.guardar({ ...t.valor, fechaFin: '2026-12-24' as never }),
    ).rejects.toThrow();
    await expect(repositorio.guardar({ ...t.valor, tipo: 'hito', avance: 0 })).rejects.toThrow();
    // Las del backlog no salen en «Hoy»
    const hoy = await obtenerPanelDeHoy(deps());
    expect(hoy.tareas.map((x) => x.tarea.titulo)).not.toContain('Idea');
  });

  it('lista proyectos con avance y arma el panel de hoy', async () => {
    const p = await crearNuevoProyecto(deps(), { nombre: 'Activo', fechaLimite: '2026-12-28' });
    if (!p.ok) throw new Error();
    await crearNuevaTarea(deps(), p.valor.id, { titulo: 'Hoy', estado: 'en_curso', avance: 40 });
    const lista = await listarProyectos(deps());
    expect(lista[0]).toMatchObject({ avance: 40, tareasAtrasadas: 0 });
    const panel = await obtenerPanelDeHoy(deps());
    expect(panel.tareas.map((t) => t.tarea.titulo)).toEqual(['Hoy']);
    expect(panel.entregas).toHaveLength(1);
  });

  it('un id que no es UUID no existe', async () => {
    expect(await obtenerDetalleDeProyecto(deps(), 'abc')).toBeNull();
  });
});

describe('dependencias en PostgreSQL', () => {
  it('guarda la cascada entera, la deshace y no admite pares vigentes duplicados', async () => {
    const p = await crearNuevoProyecto(deps(), { nombre: 'Cronograma' });
    if (!p.ok) throw new Error(p.error.mensaje);
    const nueva = async (titulo: string, fechaInicio: string, fechaFin: string) => {
      const r = await crearNuevaTarea(deps(), p.valor.id, { titulo, fechaInicio, fechaFin });
      if (!r.ok) throw new Error(r.error.mensaje);
      return r.valor;
    };
    const a = await nueva('A', '2026-12-21', '2026-12-22');
    const b = await nueva('B', '2026-12-23', '2026-12-24');
    expect((await crearNuevaDependencia(deps(), a.id, b.id)).ok).toBe(true);
    expect((await crearNuevaDependencia(deps(), a.id, b.id)).ok).toBe(false);

    const r = await actualizarTarea(deps(), a.id, { fechaFin: '2026-12-26' });
    if (!r.ok) throw new Error(r.error.mensaje);
    const tareas = new RepositorioDrizzleDeTareas(bd());
    expect((await tareas.buscar(b.id))?.fechaInicio).toBe('2026-12-27');

    expect((await deshacerCambiosDeFechas(deps(), r.valor.cambios)).ok).toBe(true);
    expect((await tareas.buscar(b.id))?.fechaInicio).toBe('2026-12-23');
    expect(await new RepositorioDrizzleDeDependencias(bd()).deProyecto(p.valor.id)).toHaveLength(1);
  });
});
