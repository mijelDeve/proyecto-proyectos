import { describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { listarProyectos, obtenerDetalleDeProyecto, obtenerPanelDeHoy } from './consultas';
import type { DependenciasDeProyectos } from './dependencias';
import { agregarFase, archivarFase, moverFase } from './fases';
import { actualizarProyecto, cambiarArchivoDeProyecto, crearNuevoProyecto } from './proyectos';
import { actualizarTarea } from './cronograma';
import {
  ClientesConocidos,
  DependenciasEnMemoria,
  FasesEnMemoria,
  ProyectosEnMemoria,
  TareasEnMemoria,
} from './pruebas';
import { cambiarArchivoDeTarea, crearNuevaTarea, moverTareaEnLista } from './tareas';

function preparar() {
  let n = 0;
  const tareas = new TareasEnMemoria();
  const deps = {
    proyectos: new ProyectosEnMemoria(),
    fases: new FasesEnMemoria(),
    tareas,
    dependencias: new DependenciasEnMemoria(tareas),
    clientes: new ClientesConocidos(),
    reloj: new RelojFijo(), // lunes 21 dic 2026 en Lima
    nuevoId: () => `id${++n}`,
  } satisfies DependenciasDeProyectos;
  return deps;
}

async function proyecto(deps: DependenciasDeProyectos, datos = {}) {
  const r = await crearNuevoProyecto(deps, { nombre: 'Proyecto', ...datos });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor;
}

async function tarea(deps: DependenciasDeProyectos, proyectoId: string, datos = {}) {
  const r = await crearNuevaTarea(deps, proyectoId, { titulo: 'Tarea', ...datos });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor;
}

describe('proyectos', () => {
  it('asigna los colores en orden', async () => {
    const deps = preparar();
    expect((await proyecto(deps)).color).toBe('naranja');
    expect((await proyecto(deps)).color).toBe('aguamarina');
  });

  it('rechaza un cliente que no existe', async () => {
    const deps = preparar();
    expect(
      await crearNuevoProyecto(deps, { nombre: 'Web', tipo: 'freelance', clienteId: 'otro' }),
    ).toMatchObject({
      ok: false,
      error: { codigo: 'cliente_no_encontrado', campo: 'clienteId' },
    });
    expect(
      (await crearNuevoProyecto(deps, { nombre: 'Web', tipo: 'freelance', clienteId: 'c1' })).ok,
    ).toBe(true);
  });

  it('conserva el cliente aunque se archive después', async () => {
    const deps = preparar();
    const p = await proyecto(deps, { tipo: 'freelance', clienteId: 'c1' });
    deps.clientes.ids.delete('c1');
    expect((await actualizarProyecto(deps, p.id, { nombre: 'Otro nombre' })).ok).toBe(true);
  });

  it('archivar oculta el proyecto del listado y restaurar lo devuelve', async () => {
    const deps = preparar();
    const p = await proyecto(deps);
    await cambiarArchivoDeProyecto(deps, p.id, true);
    expect(await listarProyectos(deps)).toHaveLength(0);
    expect(await listarProyectos(deps, { archivados: true })).toHaveLength(1);
    expect(await crearNuevaTarea(deps, p.id, { titulo: 'X' })).toMatchObject({
      ok: false,
      error: { codigo: 'proyecto_archivado' },
    });
    await cambiarArchivoDeProyecto(deps, p.id, false);
    expect(await listarProyectos(deps)).toHaveLength(1);
  });

  it('filtra por estado, tipo y cliente', async () => {
    const deps = preparar();
    await proyecto(deps, { nombre: 'A' });
    await proyecto(deps, { nombre: 'B', estado: 'terminado' });
    await proyecto(deps, { nombre: 'C', tipo: 'freelance', clienteId: 'c1' });
    const nombres = async (filtro = {}) =>
      (await listarProyectos(deps, filtro)).map((r) => r.proyecto.nombre);
    expect(await nombres()).toEqual(['A', 'C']);
    expect(await nombres({ estado: 'terminado' })).toEqual(['B']);
    expect(await nombres({ estado: 'todos', tipo: 'freelance' })).toEqual(['C']);
    expect(await nombres({ estado: 'todos', clienteId: 'c1' })).toEqual(['C']);
  });
});

describe('tareas y fases', () => {
  it('crea tareas con solo el título, en orden', async () => {
    const deps = preparar();
    const p = await proyecto(deps);
    const a = await tarea(deps, p.id);
    const b = await tarea(deps, p.id);
    expect([a.fechaInicio, a.fechaFin]).toEqual(['2026-12-21', '2026-12-21']);
    expect(b.orden).toBeGreaterThan(a.orden);
  });

  it('solo acepta fases del mismo proyecto', async () => {
    const deps = preparar();
    const p1 = await proyecto(deps);
    const p2 = await proyecto(deps);
    const fase = await agregarFase(deps, p2.id, 'Diseño');
    if (!fase.ok) throw new Error();
    expect(
      await crearNuevaTarea(deps, p1.id, { titulo: 'X', faseId: fase.valor.id }),
    ).toMatchObject({
      ok: false,
      error: { codigo: 'fase_no_encontrada' },
    });
  });

  it('agrupa por fase, calcula sus fechas y deja las tareas sin fase al final', async () => {
    const deps = preparar();
    const p = await proyecto(deps);
    const diseno = await agregarFase(deps, p.id, 'Diseño');
    if (!diseno.ok) throw new Error();
    await tarea(deps, p.id, {
      faseId: diseno.valor.id,
      fechaInicio: '2027-01-04',
      fechaFin: '2027-01-08',
    });
    await tarea(deps, p.id, {
      faseId: diseno.valor.id,
      fechaInicio: '2027-01-02',
      fechaFin: '2027-01-05',
    });
    await tarea(deps, p.id, { titulo: 'Suelta' });
    const detalle = await obtenerDetalleDeProyecto(deps, p.id);
    expect(detalle?.grupos.map((g) => g.fase?.nombre ?? null)).toEqual(['Diseño', null]);
    expect(detalle?.grupos[0]?.rango).toEqual({ inicio: '2027-01-02', fin: '2027-01-08' });
  });

  it('archivar una fase conserva sus tareas, sin fase', async () => {
    const deps = preparar();
    const p = await proyecto(deps);
    const fase = await agregarFase(deps, p.id, 'Diseño');
    if (!fase.ok) throw new Error();
    const t = await tarea(deps, p.id, { faseId: fase.valor.id });
    await archivarFase(deps, fase.valor.id);
    expect((await deps.tareas.buscar(t.id))?.faseId).toBeNull();
    expect(await deps.fases.deProyecto(p.id)).toHaveLength(0);
  });

  it('mueve fases y tareas un puesto', async () => {
    const deps = preparar();
    const p = await proyecto(deps);
    const a = await agregarFase(deps, p.id, 'A');
    const b = await agregarFase(deps, p.id, 'B');
    if (!a.ok || !b.ok) throw new Error();
    await moverFase(deps, b.valor.id, 'arriba');
    expect((await deps.fases.deProyecto(p.id)).map((f) => f.nombre)).toEqual(['B', 'A']);

    const t1 = await tarea(deps, p.id, { titulo: 'uno' });
    await tarea(deps, p.id, { titulo: 'dos' });
    await moverTareaEnLista(deps, t1.id, 'abajo');
    expect((await deps.tareas.deProyectos([p.id])).map((t) => t.titulo)).toEqual(['dos', 'uno']);
    // En el borde no hace nada
    expect((await moverTareaEnLista(deps, t1.id, 'abajo')).ok).toBe(true);
  });

  it('marca atrasos y tareas que pasan la fecha límite', async () => {
    const deps = preparar();
    const p = await proyecto(deps, { fechaInicio: '2026-12-01', fechaLimite: '2026-12-31' });
    const atrasada = await tarea(deps, p.id, { fechaInicio: '2026-12-10', fechaFin: '2026-12-18' });
    const larga = await tarea(deps, p.id, { fechaFin: '2027-01-10' });
    const detalle = await obtenerDetalleDeProyecto(deps, p.id);
    expect(detalle?.atrasadas).toEqual([atrasada.id]);
    expect(detalle?.fueraDePlazo).toEqual([larga.id]);
  });

  it('archivar una tarea la saca del avance', async () => {
    const deps = preparar();
    const p = await proyecto(deps);
    const a = await tarea(deps, p.id);
    await tarea(deps, p.id, { estado: 'hecha' });
    expect((await obtenerDetalleDeProyecto(deps, p.id))?.avance).toBe(50);
    await cambiarArchivoDeTarea(deps, a.id, true);
    expect((await obtenerDetalleDeProyecto(deps, p.id))?.avance).toBe(100);
  });
});

describe('panel de hoy', () => {
  it('muestra atrasadas, en curso y las que ya empezaron; y las entregas de 14 días', async () => {
    const deps = preparar();
    const p = await proyecto(deps, { nombre: 'Activo', fechaLimite: '2027-01-02' });
    const pausado = await proyecto(deps, {
      nombre: 'Terminado',
      estado: 'terminado',
      fechaLimite: '2026-12-22',
    });
    await tarea(deps, pausado.id, { titulo: 'De un proyecto terminado' });

    await tarea(deps, p.id, { titulo: 'Futura', fechaInicio: '2026-12-28' });
    await tarea(deps, p.id, {
      titulo: 'Futura en curso',
      fechaInicio: '2026-12-28',
      estado: 'en_curso',
    });
    await tarea(deps, p.id, { titulo: 'De hoy' });
    await tarea(deps, p.id, {
      titulo: 'Atrasada',
      fechaInicio: '2026-12-10',
      fechaFin: '2026-12-15',
    });
    await tarea(deps, p.id, { titulo: 'Hecha', estado: 'hecha' });
    await tarea(deps, p.id, { titulo: 'Entrega beta', tipo: 'hito', fechaInicio: '2026-12-30' });
    await tarea(deps, p.id, { titulo: 'Hito lejano', tipo: 'hito', fechaInicio: '2027-02-01' });

    const panel = await obtenerPanelDeHoy(deps);
    expect(panel.tareas.map((t) => [t.tarea.titulo, t.atrasada])).toEqual([
      ['Atrasada', true],
      ['De hoy', false],
      ['Futura en curso', false],
    ]);
    expect(
      panel.entregas.map((e) =>
        e.tipo === 'hito' ? e.tarea.titulo : `límite ${e.proyecto.nombre}`,
      ),
    ).toEqual(['Entrega beta', 'límite Activo']);
  });

  it('sigue siendo hoy a las 23:30 en Lima', async () => {
    const deps = preparar();
    const p = await proyecto(deps);
    await tarea(deps, p.id, { titulo: 'De hoy' });
    deps.reloj.fijar('2026-12-22T04:30:00Z');
    const panel = await obtenerPanelDeHoy(deps);
    expect(panel.hoy).toBe('2026-12-21');
    expect(panel.tareas[0]?.atrasada).toBe(false);
  });
});

describe('reabrir desde la aplicación', () => {
  it('pide el avance al reabrir', async () => {
    const deps = preparar();
    const p = await proyecto(deps);
    const t = await tarea(deps, p.id, { estado: 'hecha' });
    expect((await actualizarTarea(deps, t.id, { estado: 'por_hacer' })).ok).toBe(false);
    expect((await actualizarTarea(deps, t.id, { estado: 'por_hacer', avance: 20 })).ok).toBe(true);
  });
});
