import { describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { actualizarTarea } from './cronograma';
import { actualizarProyecto, cambiarArchivoDeProyecto, crearNuevoProyecto } from './proyectos';
import {
  ClientesConocidos,
  CopiasEnMemoria,
  DependenciasEnMemoria,
  FasesEnMemoria,
  ProyectosEnMemoria,
  SistemaDeTareasEnMemoria,
  TareasEnMemoria,
} from './pruebas';
import { sincronizarConSistemaDeTareas } from './sincronizacion';
import { cambiarArchivoDeTarea, crearNuevaTarea } from './tareas';

async function preparar() {
  let n = 0;
  const tareas = new TareasEnMemoria();
  const deps = {
    proyectos: new ProyectosEnMemoria(),
    fases: new FasesEnMemoria(),
    tareas,
    dependencias: new DependenciasEnMemoria(tareas),
    clientes: new ClientesConocidos(),
    reloj: new RelojFijo(),
    nuevoId: () => `id${++n}`,
  };
  const sistema = new SistemaDeTareasEnMemoria();
  const sincronizacion = {
    proyectos: deps.proyectos,
    tareas,
    copias: new CopiasEnMemoria(),
    sistema,
    reloj: deps.reloj,
    urlPublica: 'https://proyectos.example.com/',
  };
  const p = await crearNuevoProyecto(deps, { nombre: 'Rediseño web', prioridad: 'alta' });
  if (!p.ok) throw new Error(p.error.mensaje);
  const nueva = async (datos: Parameters<typeof crearNuevaTarea>[2]) => {
    const r = await crearNuevaTarea(deps, p.valor.id, datos);
    if (!r.ok) throw new Error(r.error.mensaje);
    return r.valor;
  };
  const sincronizar = () => sincronizarConSistemaDeTareas(sincronizacion);
  const remota = (tareaId: string) =>
    [...sistema.tareas.values()].find((t) => t.externalId === `tarea-${tareaId}`);
  return { deps, sistema, proyecto: p.valor, nueva, sincronizar, remota };
}

describe('sincronización con Mis Tareas', () => {
  it('cada tarea nueva llega con el proyecto en su grupo y la fecha de fin', async () => {
    const { nueva, sincronizar, remota, proyecto } = await preparar();
    const t = await nueva({
      titulo: 'Maqueta',
      fechaInicio: '2026-12-22',
      fechaFin: '2026-12-24',
    });
    const idea = await nueva({ titulo: 'Idea', fechaInicio: null, fechaFin: null });

    expect(await sincronizar()).toMatchObject({ creadas: 2, sinConexion: null });
    expect(remota(t.id)?.carga).toEqual({
      title: 'Maqueta',
      description: null,
      dueDate: '2026-12-24',
      priority: 'high',
      status: 'todo',
      sourceGroup: 'Rediseño web',
      sourceGroupId: proyecto.id,
      sourceGroupColor: '#f47230',
      kind: 'task',
      externalUrl: `https://proyectos.example.com/proyectos/${proyecto.id}?vista=tareas&tarea=${t.id}`,
    });
    // Las del backlog van sin fecha
    expect(remota(idea.id)?.carga.dueDate).toBeNull();

    // Sin cambios, no se reenvía nada
    expect(await sincronizar()).toMatchObject({ creadas: 0, actualizadas: 0 });
  });

  it('un hito llega marcado, para que el calendario no lo reciba dos veces', async () => {
    const { nueva, sincronizar, remota } = await preparar();
    const hito = await nueva({ titulo: 'Entrega', tipo: 'hito', fechaInicio: '2026-12-24' });
    await sincronizar();
    expect(remota(hito.id)?.carga.kind).toBe('milestone');
  });

  it('envía los cambios de la tarea y el nuevo nombre del proyecto', async () => {
    const { deps, nueva, sincronizar, remota, proyecto } = await preparar();
    const t = await nueva({ titulo: 'Maqueta' });
    await sincronizar();

    await actualizarTarea(deps, t.id, { titulo: 'Maqueta final', estado: 'en_curso' });
    await actualizarProyecto(deps, proyecto.id, { nombre: 'Web nueva' });
    expect(await sincronizar()).toMatchObject({ actualizadas: 1 });
    expect(remota(t.id)?.carga).toMatchObject({
      title: 'Maqueta final',
      status: 'in_progress',
      sourceGroup: 'Web nueva',
    });
  });

  it('archivar la tarea o su proyecto la elimina de Mis Tareas; desarchivarla la vuelve a crear', async () => {
    const { deps, sistema, nueva, sincronizar, remota, proyecto } = await preparar();
    const t = await nueva({ titulo: 'Maqueta' });
    const otra = await nueva({ titulo: 'Textos' });
    await sincronizar();

    await cambiarArchivoDeTarea(deps, t.id, true);
    expect(await sincronizar()).toMatchObject({ eliminadas: 1 });
    expect(remota(t.id)).toBeUndefined();

    await cambiarArchivoDeTarea(deps, t.id, false);
    expect(await sincronizar()).toMatchObject({ creadas: 1 });

    await cambiarArchivoDeProyecto(deps, proyecto.id, true);
    expect(await sincronizar()).toMatchObject({ eliminadas: 2 });
    expect(sistema.tareas.size).toBe(0);
    expect(remota(otra.id)).toBeUndefined();
  });

  it('trae el estado cambiado en Mis Tareas; reabrir deja el avance en 0', async () => {
    const { deps, sistema, nueva, sincronizar, remota } = await preparar();
    const t = await nueva({ titulo: 'Maqueta' });
    await sincronizar();

    sistema.cambiarEstado(remota(t.id)!.id, 'done');
    expect(await sincronizar()).toMatchObject({ recibidas: 1, actualizadas: 0 });
    expect(await deps.tareas.buscar(t.id)).toMatchObject({ estado: 'hecha', avance: 100 });

    sistema.cambiarEstado(remota(t.id)!.id, 'todo');
    await sincronizar();
    expect(await deps.tareas.buscar(t.id)).toMatchObject({ estado: 'por_hacer', avance: 0 });
  });

  it('si el estado cambió en los dos lados, gana el de Proyectos', async () => {
    const { deps, sistema, nueva, sincronizar, remota } = await preparar();
    const t = await nueva({ titulo: 'Maqueta' });
    await sincronizar();

    sistema.cambiarEstado(remota(t.id)!.id, 'done');
    await actualizarTarea(deps, t.id, { estado: 'en_curso' });
    expect(await sincronizar()).toMatchObject({ recibidas: 0, actualizadas: 1 });
    expect(await deps.tareas.buscar(t.id)).toMatchObject({ estado: 'en_curso' });
    expect(remota(t.id)?.status).toBe('in_progress');
  });

  it('una tarea eliminada en Mis Tareas se vuelve a crear solo cuando cambia aquí', async () => {
    const { deps, sistema, nueva, sincronizar, remota } = await preparar();
    const t = await nueva({ titulo: 'Maqueta' });
    await sincronizar();
    sistema.tareas.delete(remota(t.id)!.id);

    await actualizarTarea(deps, t.id, { titulo: 'Maqueta 2' });
    await sincronizar();
    expect(remota(t.id)).toBeUndefined();
    expect(await sincronizar()).toMatchObject({ creadas: 0 });

    await actualizarTarea(deps, t.id, { titulo: 'Maqueta 3' });
    expect(await sincronizar()).toMatchObject({ creadas: 1 });
    expect(remota(t.id)?.carga.title).toBe('Maqueta 3');
  });

  it('sin conexión no registra nada y lo envía en la siguiente', async () => {
    const { sistema, nueva, sincronizar } = await preparar();
    await nueva({ titulo: 'Maqueta' });
    sistema.disponible = false;
    expect(await sincronizar()).toMatchObject({ creadas: 0, sinConexion: 'Sin conexión.' });
    sistema.disponible = true;
    expect(await sincronizar()).toMatchObject({ creadas: 1, sinConexion: null });
  });

  it('recorta la descripción a lo que admite Mis Tareas', async () => {
    const { nueva, sincronizar, remota } = await preparar();
    const t = await nueva({ titulo: 'Notas', descripcion: 'b'.repeat(3000) });
    await sincronizar();
    expect(remota(t.id)?.carga.description).toHaveLength(2000);
  });
});
