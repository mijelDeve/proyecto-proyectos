import { describe, expect, it } from 'vitest';
import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { fechaConDia, fechaLarga, rangoDeFechas, relativo } from './fechas';

const f = (t: string) => t as FechaLocal;

describe('formato de fechas', () => {
  it('nombra el día sin depender de la zona horaria', () => {
    expect(fechaConDia(f('2026-12-21'))).toBe('lun 21 dic');
    expect(fechaLarga(f('2027-01-03'))).toBe('Domingo 3 de enero');
    expect(fechaConDia(f('2028-02-29'))).toBe('mar 29 feb');
  });

  it('muestra rangos compactos y el año solo si cambia', () => {
    const hoy = f('2026-12-21');
    expect(rangoDeFechas(f('2026-12-18'), f('2026-12-23'), hoy)).toBe('18–23 dic');
    expect(rangoDeFechas(f('2026-12-28'), f('2027-01-03'), hoy)).toBe('28 dic – 3 ene 2027');
    expect(rangoDeFechas(f('2026-12-21'), f('2026-12-21'), hoy)).toBe('21 dic');
  });

  it('describe fechas relativas', () => {
    const hoy = f('2026-12-31');
    expect(relativo(f('2027-01-01'), hoy)).toBe('mañana');
    expect(relativo(f('2027-01-03'), hoy)).toBe('en 3 días');
    expect(relativo(f('2026-12-29'), hoy)).toBe('hace 2 días');
  });
});
