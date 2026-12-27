import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { autorizaClave } from './clave-de-api';

const hash = createHash('sha256').update('secreta').digest('hex');

describe('clave de la API', () => {
  it('acepta solo la clave cuyo hash está configurado', () => {
    expect(autorizaClave('Bearer secreta', hash)).toBe(true);
    for (const cabecera of [null, '', 'secreta', 'Bearer otra', `Bearer ${hash}`, 'Basic secreta'])
      expect(autorizaClave(cabecera, hash)).toBe(false);
  });

  it('sin hash configurado no entra nadie', () => {
    expect(autorizaClave('Bearer secreta', undefined)).toBe(false);
  });
});
