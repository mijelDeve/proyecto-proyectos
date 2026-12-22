import { describe, expect, it } from 'vitest';
import { RelojFijo } from './pruebas';
import { hoy } from './reloj';

describe('hoy', () => {
  it('usa la zona horaria del reloj, no la de la máquina', () => {
    const reloj = new RelojFijo(new Date('2027-01-01T04:30:00Z'));
    expect(hoy(reloj)).toBe('2026-12-31'); // 23:30 en Lima
    reloj.fijar('2027-01-01T05:00:00Z');
    expect(hoy(reloj)).toBe('2027-01-01');
  });
});
