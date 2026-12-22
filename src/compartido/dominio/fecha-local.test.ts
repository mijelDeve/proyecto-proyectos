import { describe, expect, it } from 'vitest';
import {
  diaDeLaSemana,
  diasDelMes,
  diasEntre,
  esBisiesto,
  esFechaLocal,
  esMesLocal,
  inicioDeSemana,
  rangoDelMes,
  rangosSeCruzan,
  sumarDias,
  type FechaLocal,
  type MesLocal,
} from './fecha-local';

const f = (texto: string) => texto as FechaLocal;

describe('FechaLocal', () => {
  it('valida el formato y los días que existen', () => {
    expect(esFechaLocal('2027-01-31')).toBe(true);
    expect(esFechaLocal('2027-02-29')).toBe(false);
    expect(esFechaLocal('2028-02-29')).toBe(true);
    expect(esFechaLocal('2027-13-01')).toBe(false);
    expect(esFechaLocal('2027-1-01')).toBe(false);
    expect(esFechaLocal('2027-01-01T00:00')).toBe(false);
  });

  it('calcula los años bisiestos', () => {
    expect(esBisiesto(2028)).toBe(true);
    expect(esBisiesto(2027)).toBe(false);
    expect(esBisiesto(1900)).toBe(false);
    expect(esBisiesto(2000)).toBe(true);
    expect(diasDelMes(2028, 2)).toBe(29);
    expect(diasDelMes(2100, 2)).toBe(28);
  });

  it('suma días cruzando meses, años y febreros bisiestos', () => {
    expect(sumarDias(f('2027-01-31'), 1)).toBe('2027-02-01');
    expect(sumarDias(f('2026-12-31'), 1)).toBe('2027-01-01');
    expect(sumarDias(f('2028-02-28'), 1)).toBe('2028-02-29');
    expect(sumarDias(f('2027-02-28'), 1)).toBe('2027-03-01');
    expect(sumarDias(f('2028-03-01'), -1)).toBe('2028-02-29');
    expect(sumarDias(f('2027-01-15'), 365)).toBe('2028-01-15');
  });

  it('cuenta días corridos', () => {
    expect(diasEntre(f('2028-02-01'), f('2028-03-01'))).toBe(29);
    expect(diasEntre(f('2027-02-01'), f('2027-03-01'))).toBe(28);
    expect(diasEntre(f('2027-03-10'), f('2027-03-01'))).toBe(-9);
  });

  it('conoce el día de la semana y el lunes de cada semana', () => {
    expect(diaDeLaSemana(f('2026-12-21'))).toBe(1); // lunes
    expect(diaDeLaSemana(f('2027-01-03'))).toBe(7); // domingo
    expect(inicioDeSemana(f('2027-01-03'))).toBe('2026-12-28');
  });

  it('obtiene el rango de un mes', () => {
    expect(esMesLocal('2027-01')).toBe(true);
    expect(esMesLocal('2027-00')).toBe(false);
    expect(rangoDelMes('2028-02' as MesLocal)).toEqual({
      desde: '2028-02-01',
      hasta: '2028-02-29',
    });
    expect(rangoDelMes('2027-12' as MesLocal)).toEqual({
      desde: '2027-12-01',
      hasta: '2027-12-31',
    });
  });

  it('detecta rangos que se cruzan', () => {
    expect(rangosSeCruzan(f('2027-01-25'), f('2027-02-03'), f('2027-02-01'), f('2027-02-28'))).toBe(
      true,
    );
    expect(rangosSeCruzan(f('2027-01-01'), f('2027-01-31'), f('2027-02-01'), f('2027-02-28'))).toBe(
      false,
    );
  });
});
