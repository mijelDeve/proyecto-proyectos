import { describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { EVENTOS_POR_PAGINA, listarEventos } from './eventos';
import { actualizarProyecto, cambiarArchivoDeProyecto, crearNuevoProyecto } from './proyectos';
import {
  ClientesConocidos,
  DependenciasEnMemoria,
  FasesEnMemoria,
  ProyectosEnMemoria,
  TareasEnMemoria,
} from './pruebas';
import { cambiarArchivoDeTarea, crearNuevaTarea } from './tareas';

const enero = { desde: '2027-01-01' as FechaLocal, hasta: '2027-01-31' as FechaLocal };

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
    nuevoId: () => `id${String(++n).padStart(4, '0')}`,
  };
  const p = await crearNuevoProyecto(deps, {
    nombre: 'Web',
    fechaInicio: '2026-12-01',
    fechaLimite: '2027-01-31',
  });
  if (!p.ok) throw new Error(p.error.mensaje);
  const nueva = async (titulo: string, dia: string, tipo = 'hito') => {
    const r = await crearNuevaTarea(deps, p.valor.id, { titulo, tipo, fechaInicio: dia });
    if (!r.ok) throw new Error(r.error.mensaje);
    return r.valor;
  };
  return { deps, proyecto: p.valor, nueva };
}

describe('eventos para el calendario', () => {
  it('entrega hitos y fechas límite del rango, ambos días incluidos, sin tareas comunes', async () => {
    const { deps, proyecto, nueva } = await preparar();
    const hito = await nueva('Demo', '2027-01-01');
    await nueva('Fuera', '2027-02-01');
    await nueva('Común', '2027-01-10', 'tarea');

    const { eventos, siguienteCursor } = await listarEventos(deps, enero);
    expect(siguienteCursor).toBeNull();
    expect(eventos).toEqual([
      {
        id: `entrega-${proyecto.id}`,
        origen: 'proyectos',
        tipo: 'entrega',
        titulo: 'Entrega de Web',
        todoElDia: true,
        inicio: '2027-01-31',
        fin: '2027-01-31',
        zonaHoraria: 'America/Lima',
        estado: 'programada',
        proyecto: { id: proyecto.id, nombre: 'Web', color: '#f47230' },
        enlace: `/proyectos/${proyecto.id}`,
        modificadoEn: expect.any(String),
      },
      expect.objectContaining({
        id: `hito-${hito.id}`,
        tipo: 'hito',
        titulo: 'Demo',
        inicio: '2027-01-01',
        enlace: `/proyectos/${proyecto.id}?vista=tareas&tarea=${hito.id}`,
      }),
    ]);
  });

  it('lo archivado no se envía y lo cancelado llega como cancelado', async () => {
    const { deps, proyecto, nueva } = await preparar();
    const hito = await nueva('Demo', '2027-01-05');
    await actualizarProyecto(deps, proyecto.id, { nombre: 'Web', estado: 'cancelado' });
    expect((await listarEventos(deps, enero)).eventos.map((e) => e.estado)).toEqual([
      'cancelada',
      'cancelada',
    ]);
    await cambiarArchivoDeTarea(deps, hito.id, true);
    expect((await listarEventos(deps, enero)).eventos).toHaveLength(1);
    await cambiarArchivoDeProyecto(deps, proyecto.id, true);
    expect((await listarEventos(deps, enero)).eventos).toHaveLength(0);
  });

  it('pagina sin repetir ni omitir', async () => {
    const { deps, nueva } = await preparar();
    for (let i = 0; i < EVENTOS_POR_PAGINA; i++) await nueva(`H${i}`, '2027-01-05');
    const primera = await listarEventos(deps, enero);
    const segunda = await listarEventos(deps, { ...enero, cursor: primera.siguienteCursor! });
    expect(segunda.siguienteCursor).toBeNull();
    const ids = [...primera.eventos, ...segunda.eventos].map((e) => e.id);
    expect(new Set(ids).size).toBe(EVENTOS_POR_PAGINA + 1);
    expect(ids).toHaveLength(EVENTOS_POR_PAGINA + 1);
  });
});
