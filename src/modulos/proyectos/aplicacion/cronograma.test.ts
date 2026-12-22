import { describe, expect, it } from 'vitest';
import type { DependenciasDeProyectos } from './dependencias';
import {
  actualizarTarea,
  crearNuevaDependencia,
  deshacerCambiosDeFechas,
  planearCambioDeTarea,
  planearDependencia,
  quitarDependencia,
} from './cronograma';
import { obtenerDetalleDeProyecto, obtenerLineaDeTiempo } from './consultas';
import { crearNuevoProyecto } from './proyectos';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import {
  ClientesConocidos,
  DependenciasEnMemoria,
  FasesEnMemoria,
  ProyectosEnMemoria,
  TareasEnMemoria,
} from './pruebas';
import { cambiarArchivoDeTarea, crearNuevaTarea } from './tareas';

function preparar() {
  let n = 0;
  const tareas = new TareasEnMemoria();
  return {
    proyectos: new ProyectosEnMemoria(),
    fases: new FasesEnMemoria(),
    tareas,
    dependencias: new DependenciasEnMemoria(tareas),
    clientes: new ClientesConocidos(),
    reloj: new RelojFijo(),
    nuevoId: () => `id${++n}`,
  } satisfies DependenciasDeProyectos;
}

async function escenario() {
  const deps = preparar();
  const p = await crearNuevoProyecto(deps, { nombre: 'Web' });
  if (!p.ok) throw new Error(p.error.mensaje);
  const nueva = async (titulo: string, fechaInicio: string, fechaFin: string) => {
    const r = await crearNuevaTarea(deps, p.valor.id, { titulo, fechaInicio, fechaFin });
    if (!r.ok) throw new Error(r.error.mensaje);
    return r.valor;
  };
  const a = await nueva('Diseño', '2026-12-21', '2026-12-23');
  const b = await nueva('Maqueta', '2026-12-24', '2026-12-28');
  const c = await nueva('Entrega', '2026-12-29', '2026-12-29');
  for (const [x, y] of [
    [a, b],
    [b, c],
  ] as const) {
    const r = await crearNuevaDependencia(deps, x.id, y.id);
    if (!r.ok) throw new Error(r.error.mensaje);
  }
  return { deps, proyecto: p.valor, a, b, c };
}

describe('cronograma', () => {
  it('avisa cuántas tareas moverá una cascada antes de aplicarla', async () => {
    const { deps, a, b } = await escenario();
    const plan = await planearCambioDeTarea(deps, a.id, { fechaFin: '2026-12-25' });
    expect(plan.ok && plan.valor.map((c) => c.titulo)).toEqual(['Diseño', 'Maqueta', 'Entrega']);
    // Nada cambió todavía
    expect((await deps.tareas.buscar(b.id))?.fechaInicio).toBe('2026-12-24');
  });

  it('aplica la cascada y la deshace', async () => {
    const { deps, a, b, c } = await escenario();
    const r = await actualizarTarea(deps, a.id, { fechaFin: '2026-12-25' });
    expect(r.ok).toBe(true);
    expect((await deps.tareas.buscar(b.id))?.fechaInicio).toBe('2026-12-26');
    expect((await deps.tareas.buscar(c.id))?.fechaInicio).toBe('2026-12-31');

    const deshecho = await deshacerCambiosDeFechas(deps, r.ok ? r.valor.cambios : []);
    expect(deshecho.ok).toBe(true);
    expect((await deps.tareas.buscar(a.id))?.fechaFin).toBe('2026-12-23');
    expect((await deps.tareas.buscar(c.id))?.fechaInicio).toBe('2026-12-29');
  });

  it('no deshace si las fechas cambiaron después', async () => {
    const { deps, a, c } = await escenario();
    const r = await actualizarTarea(deps, a.id, { fechaFin: '2026-12-25' });
    await actualizarTarea(deps, c.id, { fechaInicio: '2027-01-05', fechaFin: '2027-01-05' });
    const deshecho = await deshacerCambiosDeFechas(deps, r.ok ? r.valor.cambios : []);
    expect(!deshecho.ok && deshecho.error.codigo).toBe('deshacer_no_disponible');
  });

  it('una tarea hecha bloquea la cascada y no se guarda nada', async () => {
    const { deps, a, b } = await escenario();
    await actualizarTarea(deps, b.id, { estado: 'hecha' });
    const r = await actualizarTarea(deps, a.id, { fechaFin: '2026-12-25' });
    expect(!r.ok && r.error.codigo).toBe('hecha_bloquea_cascada');
    expect((await deps.tareas.buscar(a.id))?.fechaFin).toBe('2026-12-23');
  });

  it('crear una dependencia desplaza la siguiente si empieza antes', async () => {
    const { deps, proyecto, a } = await escenario();
    const temprana = await crearNuevaTarea(deps, proyecto.id, {
      titulo: 'Fotos',
      fechaInicio: '2026-12-22',
      fechaFin: '2026-12-22',
    });
    if (!temprana.ok) throw new Error();
    const plan = await planearDependencia(deps, a.id, temprana.valor.id);
    expect(plan.ok && plan.valor).toHaveLength(1);
    await crearNuevaDependencia(deps, a.id, temprana.valor.id);
    expect((await deps.tareas.buscar(temprana.valor.id))?.fechaInicio).toBe('2026-12-24');
  });

  it('deshacer una dependencia nueva la quita y devuelve las fechas', async () => {
    const { deps, proyecto, a } = await escenario();
    const temprana = await crearNuevaTarea(deps, proyecto.id, {
      titulo: 'Fotos',
      fechaInicio: '2026-12-22',
      fechaFin: '2026-12-22',
    });
    if (!temprana.ok) throw new Error();
    const creada = await crearNuevaDependencia(deps, a.id, temprana.valor.id);
    if (!creada.ok) throw new Error(creada.error.mensaje);

    // Sin quitar la dependencia, las fechas anteriores la incumplirían
    const soloFechas = await deshacerCambiosDeFechas(deps, creada.valor.cambios);
    expect(!soloFechas.ok && soloFechas.error.codigo).toBe('deshacer_no_disponible');

    const r = await deshacerCambiosDeFechas(deps, creada.valor.cambios, creada.valor.valor.id);
    expect(r.ok).toBe(true);
    expect((await deps.tareas.buscar(temprana.valor.id))?.fechaInicio).toBe('2026-12-22');
    expect((await deps.dependencias.buscar(creada.valor.valor.id))?.archivadoEn).not.toBeNull();
  });

  it('las tareas del backlog no se enlazan ni entran en la cascada', async () => {
    const { deps, proyecto, a, b } = await escenario();
    const idea = await crearNuevaTarea(deps, proyecto.id, {
      titulo: 'Idea',
      fechaInicio: null,
      fechaFin: null,
    });
    if (!idea.ok) throw new Error(idea.error.mensaje);
    const enlace = await crearNuevaDependencia(deps, a.id, idea.valor.id);
    expect(!enlace.ok && enlace.error.codigo).toBe('dependencia_en_backlog');

    // Una tarea con dependencias no pasa al backlog
    const aBacklog = await actualizarTarea(deps, b.id, { fechaInicio: null, fechaFin: null });
    expect(!aBacklog.ok && aBacklog.error.codigo).toBe('dependencia_en_backlog');

    // Planificar una del backlog no mueve a nadie
    const plan = await planearCambioDeTarea(deps, idea.valor.id, {
      fechaInicio: '2026-12-21',
      fechaFin: '2026-12-21',
    });
    expect(plan.ok && plan.valor).toEqual([]);
    const r = await actualizarTarea(deps, idea.valor.id, {
      fechaInicio: '2026-12-21',
      fechaFin: '2026-12-21',
    });
    expect(r.ok && r.valor.valor.fechaInicio).toBe('2026-12-21');
  });

  it('rechaza los ciclos al crear dependencias', async () => {
    const { deps, a, c } = await escenario();
    const r = await crearNuevaDependencia(deps, c.id, a.id);
    expect(!r.ok && r.error.codigo).toBe('dependencia_circular');
  });

  it('quitar una dependencia libera a la siguiente', async () => {
    const { deps, proyecto, a, b } = await escenario();
    const detalle = await obtenerDetalleDeProyecto(deps, proyecto.id);
    const ab = detalle!.dependencias.find((d) => d.tareaPreviaId === a.id)!;
    expect((await quitarDependencia(deps, ab.id)).ok).toBe(true);
    const r = await actualizarTarea(deps, b.id, { fechaInicio: '2026-12-21' });
    expect(r.ok).toBe(true);
  });

  it('archivar una tarea archiva sus dependencias', async () => {
    const { deps, proyecto, b } = await escenario();
    await cambiarArchivoDeTarea(deps, b.id, true);
    const detalle = await obtenerDetalleDeProyecto(deps, proyecto.id);
    expect(detalle!.dependencias).toHaveLength(0);
  });

  it('la línea de tiempo marca las semanas con entregas de varios proyectos', async () => {
    const deps = preparar();
    await crearNuevoProyecto(deps, { nombre: 'A', fechaLimite: '2026-12-24' });
    await crearNuevoProyecto(deps, { nombre: 'B', fechaLimite: '2026-12-27' });
    await crearNuevoProyecto(deps, { nombre: 'C', fechaLimite: '2027-01-15' });
    const linea = await obtenerLineaDeTiempo(deps);
    expect(linea.filas).toHaveLength(3);
    expect(linea.cruces.map((c) => [c.semana, c.entregas.map((e) => e.proyecto.nombre)])).toEqual([
      ['2026-12-21', ['A', 'B']],
    ]);
  });
});
