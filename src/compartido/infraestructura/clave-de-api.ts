import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * ¿La cabecera `Authorization: Bearer <clave>` corresponde al hash configurado? Compara en tiempo
 * constante y nunca registra la clave. Sin hash configurado, nadie entra.
 */
export function autorizaClave(cabecera: string | null, hashEsperado: string | undefined): boolean {
  const clave = /^Bearer\s+(\S+)$/i.exec(cabecera ?? '')?.[1];
  if (!clave || !hashEsperado) return false;
  return timingSafeEqual(
    createHash('sha256').update(clave).digest(),
    Buffer.from(hashEsperado, 'hex'),
  );
}
