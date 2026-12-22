import { describe, expect, it } from 'vitest';
import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { avanceDelProyecto } from './avance';
import { rangoDeFase } from './fase';
import { crearProyecto, editarProyecto } from './proyecto';
import {
  crearTarea,
  editarTarea,
  estaAtrasada,
  estaProgramada,
  superaFechaLimite,
  type CambiosDeTarea,
  type Tarea,
} from './tarea';

const f = (texto: string) => texto as FechaLocal;
const ahora = new Date('2026-12-21T15:00:00Z');
const hoy = f('2026-12-21');

function tarea(datos: CambiosDeTarea = {}, id = 't1'): Tarea {
  const r = crearTarea(
    { id, proyectoId: 'p1', orden: 1, hoy },
    { titulo: 'Tarea', ...datos },
    ahora,
  );
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor;
}

describe('proyecto', () => {
  const contexto = { hoy, colorPorDefecto: 'naranja' as const };

  it('se crea con solo el nombre y valores por defecto', () => {
    const r = crearProyecto('p1', { nombre: ' Libro ' }, contexto, ahora);
    expect(r.ok && r.valor).toMatchObject({
      nombre: 'Libro',
      tipo: 'personal',
      estado: 'activo',
      prioridad: 'media',
      fechaInicio: hoy,
      fechaLimite: null,
      color: 'naranja',
      clienteId: null,
    });
  });

  it('un proyecto freelance requiere cliente; uno personal no', () => {
    expect(
      crearProyecto('p1', { nombre: 'Web', tipo: 'freelance' }, contexto, ahora),
    ).toMatchObject({
      ok: false,
      error: { codigo: 'cliente_requerido', campo: 'clienteId' },
    });
    expect(
      crearProyecto('p1', { nombre: 'Web', tipo: 'freelance', clienteId: 'c1' }, contexto, ahora)
        .ok,
    ).toBe(true);
    const personal = crearProyecto('p1', { nombre: 'Web', clienteId: 'c1' }, contexto, ahora);
    expect(personal.ok && personal.valor.clienteId).toBe('c1');
  });

  it('pasar a freelance sin cliente se rechaza', () => {
    const r = crearProyecto('p1', { nombre: 'Web' }, contexto, ahora);
    if (!r.ok) throw new Error();
    expect(editarProyecto(r.valor, { nombre: 'Web', tipo: 'freelance' }, ahora)).toMatchObject({
      ok: false,
    });
  });

  it('la fecha límite no puede ser anterior al inicio', () => {
    expect(
      crearProyecto(
        'p1',
        { nombre: 'A', fechaInicio: '2027-01-10', fechaLimite: '2027-01-09' },
        contexto,
        ahora,
      ),
    ).toMatchObject({ ok: false, error: { codigo: 'fechas_invertidas' } });
    expect(
      crearProyecto('p1', { nombre: 'A', fechaLimite: '2027-02-30' }, contexto, ahora),
    ).toMatchObject({
      ok: false,
      error: { codigo: 'fecha_invalida' },
    });
  });
});

describe('tarea', () => {
  it('se crea con solo el título: hoy a hoy, por hacer, avance 0', () => {
    expect(tarea()).toMatchObject({
      tipo: 'tarea',
      estado: 'por_hacer',
      fechaInicio: hoy,
      fechaFin: hoy,
      avance: 0,
      minutosEstimados: null,
      minutosReales: 0,
    });
  });

  it('con solo inicio, el fin es el mismo día', () => {
    expect(tarea({ fechaInicio: '2027-01-05' })).toMatchObject({
      fechaInicio: '2027-01-05',
      fechaFin: '2027-01-05',
    });
  });

  it('rechaza un fin anterior al inicio', () => {
    const r = crearTarea(
      { id: 't', proyectoId: 'p', orden: 1, hoy },
      { titulo: 'A', fechaInicio: '2027-01-05', fechaFin: '2027-01-04' },
      ahora,
    );
    expect(r).toMatchObject({
      ok: false,
      error: { codigo: 'fechas_invertidas', campo: 'fechaFin' },
    });
  });

  it('un hito tiene inicio y fin iguales y avance 0 o 100', () => {
    const hito = tarea({
      tipo: 'hito',
      fechaInicio: '2027-01-10',
      fechaFin: '2027-01-20',
      avance: 40,
    });
    expect(hito).toMatchObject({ fechaInicio: '2027-01-10', fechaFin: '2027-01-10', avance: 0 });
    const hecho = editarTarea(hito, { estado: 'hecha' }, ahora);
    expect(hecho.ok && hecho.valor.avance).toBe(100);
  });

  it('una tarea hecha tiene avance 100', () => {
    const r = editarTarea(tarea({ avance: 30 }), { estado: 'hecha', avance: 50 }, ahora);
    expect(r.ok && r.valor).toMatchObject({ estado: 'hecha', avance: 100 });
  });

  it('al reabrir una tarea hecha, se exige el nuevo avance', () => {
    const hecha = tarea({ estado: 'hecha' });
    expect(editarTarea(hecha, { estado: 'en_curso' }, ahora)).toMatchObject({
      ok: false,
      error: { codigo: 'avance_requerido_al_reabrir', campo: 'avance' },
    });
    expect(editarTarea(hecha, { estado: 'en_curso', avance: 100 }, ahora)).toMatchObject({
      ok: false,
      error: { codigo: 'avance_invalido' },
    });
    const reabierta = editarTarea(hecha, { estado: 'en_curso', avance: 70 }, ahora);
    expect(reabierta.ok && reabierta.valor).toMatchObject({ estado: 'en_curso', avance: 70 });
  });

  it('valida el avance y los minutos', () => {
    expect(editarTarea(tarea(), { avance: 101 }, ahora)).toMatchObject({
      ok: false,
      error: { codigo: 'avance_invalido' },
    });
    expect(editarTarea(tarea(), { avance: 12.5 }, ahora)).toMatchObject({ ok: false });
    expect(editarTarea(tarea(), { minutosEstimados: -5 }, ahora)).toMatchObject({
      ok: false,
      error: { codigo: 'minutos_invalidos' },
    });
  });

  it('detecta atrasos y tareas que superan la fecha límite', () => {
    const t = tarea({ fechaInicio: '2026-12-10', fechaFin: '2026-12-20' });
    expect(estaAtrasada(t, hoy)).toBe(true);
    expect(estaAtrasada(t, f('2026-12-20'))).toBe(false);
    const hecha = editarTarea(t, { estado: 'hecha' }, ahora);
    expect(hecha.ok && estaAtrasada(hecha.valor, hoy)).toBe(false);
    expect(superaFechaLimite(t, f('2026-12-19'))).toBe(true);
    expect(superaFechaLimite(t, f('2026-12-20'))).toBe(false);
    expect(superaFechaLimite(t, null)).toBe(false);
  });

  it('en el backlog no tiene fechas, no se atrasa y se puede planificar después', () => {
    const t = tarea({ fechaInicio: null, fechaFin: null });
    expect(t).toMatchObject({ fechaInicio: null, fechaFin: null });
    expect(estaProgramada(t)).toBe(false);
    expect(estaAtrasada(t, hoy)).toBe(false);
    expect(superaFechaLimite(t, f('2026-01-01'))).toBe(false);
    const planificada = editarTarea(
      t,
      { fechaInicio: '2026-12-22', fechaFin: '2026-12-24' },
      ahora,
    );
    expect(planificada.ok && estaProgramada(planificada.valor)).toBe(true);
    const devuelta = editarTarea(t, { fechaInicio: null, fechaFin: null }, ahora);
    expect(devuelta.ok && devuelta.valor.fechaInicio).toBeNull();
  });

  it('las dos fechas van juntas y un hito siempre tiene fecha', () => {
    const soloUna = crearTarea(
      { id: 'x', proyectoId: 'p1', orden: 1, hoy },
      { titulo: 'a', fechaInicio: '2026-12-22', fechaFin: null },
      ahora,
    );
    expect(!soloUna.ok && soloUna.error.codigo).toBe('fecha_invalida');
    const hito = crearTarea(
      { id: 'x', proyectoId: 'p1', orden: 1, hoy },
      { titulo: 'a', tipo: 'hito', fechaInicio: null, fechaFin: null },
      ahora,
    );
    expect(!hito.ok && hito.error.codigo).toBe('hito_sin_fecha');
  });
});

describe('avance del proyecto', () => {
  it('sin tareas no hay avance', () => {
    expect(avanceDelProyecto([])).toBeNull();
  });

  it('pondera por minutos estimados', () => {
    const a = tarea({ minutosEstimados: 300, avance: 100 }, 'a');
    const b = tarea({ minutosEstimados: 100, avance: 0 }, 'b');
    expect(avanceDelProyecto([a, b])).toBe(75);
  });

  it('si alguna tarea no tiene estimación, todas pesan igual', () => {
    const a = tarea({ minutosEstimados: 300, avance: 100 }, 'a');
    const b = tarea({ avance: 0 }, 'b');
    expect(avanceDelProyecto([a, b])).toBe(50);
  });

  it('los hitos y las archivadas no cuentan', () => {
    const a = tarea({ avance: 40 }, 'a');
    const hito = tarea({ tipo: 'hito', estado: 'hecha' }, 'h');
    const archivada = { ...tarea({ avance: 100 }, 'x'), archivadoEn: ahora };
    expect(avanceDelProyecto([a, hito, archivada])).toBe(40);
    expect(avanceDelProyecto([hito])).toBeNull();
  });
});

describe('fase', () => {
  it('sus fechas van del primer inicio al último fin de sus tareas', () => {
    const a = tarea({ fechaInicio: '2027-01-10', fechaFin: '2027-01-15' }, 'a');
    const b = tarea({ fechaInicio: '2027-01-05', fechaFin: '2027-01-08' }, 'b');
    expect(rangoDeFase([a, b])).toEqual({ inicio: '2027-01-05', fin: '2027-01-15' });
    expect(rangoDeFase([])).toBeNull();
  });
});
