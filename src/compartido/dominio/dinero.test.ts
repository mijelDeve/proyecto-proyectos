import { describe, expect, it } from 'vitest';
import { dinero, restar, sumar, type Dinero } from './dinero';

const soles = (centimos: number): Dinero => ({ centimos, moneda: 'PEN' });

describe('Dinero', () => {
  it('solo acepta enteros en la unidad mínima', () => {
    expect(dinero(150050, 'PEN').ok).toBe(true);
    expect(dinero(10.5, 'PEN')).toEqual({ ok: false, error: 'monto_no_entero' });
  });

  it('suma y resta en la misma moneda', () => {
    expect(sumar(soles(1000), soles(250))).toEqual({ ok: true, valor: soles(1250) });
    expect(restar(soles(1000), soles(250))).toEqual({ ok: true, valor: soles(750) });
  });

  it('no suma monedas distintas', () => {
    expect(sumar(soles(1000), { centimos: 100, moneda: 'USD' })).toEqual({
      ok: false,
      error: 'monedas_distintas',
    });
  });
});
