import type { ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import type { Resultado } from '@/compartido/dominio/resultado';

/** Respuesta de una Server Action: el valor, o un mensaje y los errores por campo. */
export type ResultadoDeAccion<T = null> =
  { ok: true; valor: T } | { ok: false; mensaje: string; campos?: Record<string, string> };

export function desdeResultado<T, U = T>(
  resultado: Resultado<T, ErrorDeNegocio>,
  mapear: (valor: T) => U = (v) => v as unknown as U,
): ResultadoDeAccion<U> {
  if (resultado.ok) return { ok: true, valor: mapear(resultado.valor) };
  const { mensaje, campo } = resultado.error;
  return { ok: false, mensaje, ...(campo && { campos: { [campo]: mensaje } }) };
}

/** Errores de validación de la entrada (Zod), por el último segmento de la ruta. */
export function entradaInvalida(
  problemas: readonly { path: readonly PropertyKey[]; message: string }[],
): ResultadoDeAccion<never> {
  const campos: Record<string, string> = {};
  for (const problema of problemas) {
    const campo = String(problema.path.at(-1) ?? '');
    if (campo && !campos[campo]) campos[campo] = problema.message;
  }
  return { ok: false, mensaje: 'Revisa los datos marcados.', campos };
}

/** Un fallo inesperado se registra y se muestra con un mensaje genérico. */
export async function protegida<T>(
  accion: () => Promise<ResultadoDeAccion<T>>,
): Promise<ResultadoDeAccion<T>> {
  try {
    return await accion();
  } catch (error) {
    console.error(error);
    return { ok: false, mensaje: 'No se pudo guardar. Inténtalo de nuevo.' };
  }
}
