import { z } from 'zod';
import { esFechaLocal } from '@/compartido/dominio/fecha-local';
import { autorizaAlCalendario, proyectos } from '@/composicion/contenedor';

const dia = z.string().refine(esFechaLocal);
const consulta = z
  .object({ desde: dia, hasta: dia, cursor: z.string().max(100).optional() })
  .refine((c) => c.desde <= c.hasta);

const responder = (cuerpo: unknown, status = 200) =>
  Response.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } });
const error = (status: number, code: string, message: string) =>
  responder({ error: { code, message } }, status);

/** GET /api/v1/eventos?desde&hasta&cursor — hitos y entregas para el calendario. Solo lectura. */
export async function GET(peticion: Request) {
  if (!autorizaAlCalendario(peticion)) return error(401, 'unauthorized', 'Clave no válida.');
  const datos = consulta.safeParse(Object.fromEntries(new URL(peticion.url).searchParams));
  if (!datos.success)
    return error(400, 'invalid_request', 'Envía desde y hasta (AAAA-MM-DD, en orden).');
  try {
    return responder(await proyectos.listarEventos(datos.data));
  } catch (e) {
    console.error('[api] error inesperado', e);
    return error(500, 'internal', 'Error interno. Inténtalo más tarde.');
  }
}
