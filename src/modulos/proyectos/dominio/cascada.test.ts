import { describe, expect, it } from 'vitest';
import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { dependenciasIncumplidas, planificarFechas } from './cascada';
import { crearDependencia, type Dependencia } from './dependencia';
import { crearTarea, type CambiosDeTarea, type Tarea } from './tarea';

const f = (texto: string) => texto as FechaLocal;
const ahora = new Date('2026-12-21T15:00:00Z');

function tarea(id: string, inicio: string, fin: string, datos: CambiosDeTarea = {}): Tarea {
  const r = crearTarea(
    { id, proyectoId: 'p1', orden: 1, hoy: f('2026-12-21') },
    { titulo: id.toUpperCase(), fechaInicio: inicio, fechaFin: fin, ...datos },
    ahora,
  );
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor;
}

const dep = (previa: string, siguiente: string): Dependencia => ({
  id: `${previa}-${siguiente}`,
  proyectoId: 'p1',
  tareaPreviaId: previa,
  tareaSiguienteId: siguiente,
  creadoEn: ahora,
  actualizadoEn: ahora,
  archivadoEn: null,
});

const mover = (tareaId: string, inicio: string, fin: string) => ({
  manual: { tareaId, fechas: { inicio: f(inicio), fin: f(fin) } },
});

describe('dependencias', () => {
  const a = tarea('a', '2026-12-01', '2026-12-05');
  const b = tarea('b', '2026-12-06', '2026-12-08');
  const c = tarea('c', '2026-12-09', '2026-12-10');

  it('rechaza enlazar una tarea consigo misma', () => {
    const r = crearDependencia('d', a, a, [], ahora);
    expect(!r.ok && r.error.codigo).toBe('dependencia_consigo_misma');
  });

  it('rechaza las duplicadas', () => {
    const r = crearDependencia('d', a, b, [dep('a', 'b')], ahora);
    expect(!r.ok && r.error.codigo).toBe('dependencia_duplicada');
  });

  it('rechaza los ciclos, también indirectos', () => {
    expect(crearDependencia('d', b, a, [dep('a', 'b')], ahora)).toMatchObject({
      ok: false,
      error: { codigo: 'dependencia_circular' },
    });
    expect(crearDependencia('d', c, a, [dep('a', 'b'), dep('b', 'c')], ahora)).toMatchObject({
      ok: false,
      error: { codigo: 'dependencia_circular' },
    });
  });

  it('ignora las dependencias archivadas al buscar ciclos y duplicadas', () => {
    const archivada = { ...dep('a', 'b'), archivadoEn: ahora };
    expect(crearDependencia('d', b, a, [archivada], ahora).ok).toBe(true);
  });

  it('solo enlaza tareas del mismo proyecto', () => {
    const otra = { ...tarea('x', '2026-12-01', '2026-12-01'), proyectoId: 'p2' };
    const r = crearDependencia('d', a, otra, [], ahora);
    expect(!r.ok && r.error.codigo).toBe('dependencia_entre_proyectos');
  });
});

describe('cascada', () => {
  const a = tarea('a', '2026-12-01', '2026-12-05');
  const b = tarea('b', '2026-12-06', '2026-12-08');
  const c = tarea('c', '2026-12-09', '2026-12-10');
  const libre = tarea('libre', '2026-12-20', '2026-12-25');
  const deps = [dep('a', 'b'), dep('b', 'c')];

  it('desplaza las siguientes conservando su duración', () => {
    const r = planificarFechas([a, b, c, libre], deps, mover('a', '2026-12-03', '2026-12-07'));
    expect(r.ok && r.valor.map((x) => [x.tareaId, x.despues])).toEqual([
      ['a', { inicio: '2026-12-03', fin: '2026-12-07' }],
      ['b', { inicio: '2026-12-08', fin: '2026-12-10' }],
      ['c', { inicio: '2026-12-11', fin: '2026-12-12' }],
    ]);
  });

  it('adelantar una tarea no adelanta las siguientes', () => {
    const r = planificarFechas([a, b, c], deps, mover('a', '2026-11-28', '2026-11-30'));
    expect(r.ok && r.valor.map((x) => x.tareaId)).toEqual(['a']);
  });

  it('solo mueve lo necesario cuando hay holgura', () => {
    const holgada = tarea('h', '2026-12-15', '2026-12-16');
    const r = planificarFechas(
      [a, holgada],
      [dep('a', 'h')],
      mover('a', '2026-12-01', '2026-12-10'),
    );
    expect(r.ok && r.valor.map((x) => x.tareaId)).toEqual(['a']);
  });

  it('con varias previas, manda la que termina más tarde', () => {
    const otra = tarea('o', '2026-12-01', '2026-12-02');
    const r = planificarFechas(
      [a, otra, b],
      [dep('a', 'b'), dep('o', 'b')],
      mover('o', '2026-12-05', '2026-12-09'),
    );
    expect(r.ok && r.valor.find((x) => x.tareaId === 'b')?.despues).toEqual({
      inicio: '2026-12-10',
      fin: '2026-12-12',
    });
  });

  it('un hito sigue siendo de un día al desplazarse', () => {
    const hito = tarea('m', '2026-12-06', '2026-12-06', { tipo: 'hito' });
    const r = planificarFechas([a, hito], [dep('a', 'm')], mover('a', '2026-12-01', '2026-12-09'));
    expect(r.ok && r.valor[1]?.despues).toEqual({ inicio: '2026-12-10', fin: '2026-12-10' });
  });

  it('una tarea hecha bloquea la cascada y se explica por qué', () => {
    const hecha = tarea('b', '2026-12-06', '2026-12-08', { estado: 'hecha' });
    const r = planificarFechas([a, hecha, c], deps, mover('a', '2026-12-03', '2026-12-07'));
    expect(!r.ok && r.error.codigo).toBe('hecha_bloquea_cascada');
    expect(!r.ok && r.error.mensaje).toContain('«B» está hecha');
  });

  it('una tarea hecha sí se puede mover a mano', () => {
    const hecha = tarea('c', '2026-12-09', '2026-12-10', { estado: 'hecha' });
    const r = planificarFechas([a, b, hecha], deps, mover('c', '2026-12-12', '2026-12-13'));
    expect(r.ok).toBe(true);
  });

  it('rechaza mover una tarea antes del fin de su previa', () => {
    const r = planificarFechas([a, b], [dep('a', 'b')], mover('b', '2026-12-05', '2026-12-07'));
    expect(!r.ok && r.error.codigo).toBe('empieza_antes_de_previa');
    expect(!r.ok && r.error.mensaje).toContain('puede empezar desde el 6 dic');
  });

  it('al crear una dependencia, desplaza la siguiente si hace falta', () => {
    const temprana = tarea('t', '2026-12-03', '2026-12-04');
    const r = planificarFechas([a, temprana], [dep('a', 't')], { desde: ['a'] });
    expect(r.ok && r.valor[0]?.despues).toEqual({ inicio: '2026-12-06', fin: '2026-12-07' });
  });

  it('cuenta días corridos al cruzar fin de mes y un año bisiesto', () => {
    const x = tarea('x', '2028-02-27', '2028-02-28');
    const y = tarea('y', '2028-02-29', '2028-03-02');
    const r = planificarFechas([x, y], [dep('x', 'y')], mover('x', '2028-02-28', '2028-02-29'));
    expect(r.ok && r.valor[1]?.despues).toEqual({ inicio: '2028-03-01', fin: '2028-03-03' });
  });

  it('cambia de año sin perder días', () => {
    const x = tarea('x', '2026-12-28', '2026-12-31');
    const y = tarea('y', '2027-01-01', '2027-01-05');
    const r = planificarFechas([x, y], [dep('x', 'y')], mover('x', '2026-12-29', '2027-01-01'));
    expect(r.ok && r.valor[1]?.despues).toEqual({ inicio: '2027-01-02', fin: '2027-01-06' });
  });

  it('detecta dependencias incumplidas', () => {
    const temprana = tarea('t', '2026-12-03', '2026-12-04');
    expect(dependenciasIncumplidas([a, temprana], [dep('a', 't')])).toHaveLength(1);
    expect(dependenciasIncumplidas([a, b], [dep('a', 'b')])).toHaveLength(0);
  });
});
