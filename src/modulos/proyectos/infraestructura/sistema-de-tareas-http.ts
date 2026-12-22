import 'server-only';
import { z } from 'zod';
import type {
  CargaDeTareaRemota,
  FalloRemoto,
  RespuestaRemota,
  SistemaDeTareas,
  TareaRemota,
} from '../aplicacion/puertos/sistema-de-tareas';

/** Tiempo máximo de cada petición: la sincronización corre en segundo plano y no debe colgarse. */
const ESPERA_MS = 10_000;
/** Tope de páginas por sincronización (100 tareas cada una). */
const PAGINAS_MAX = 50;

const tareaRemota = z.object({
  id: z.string(),
  externalId: z.string(),
  status: z.enum(['todo', 'in_progress', 'done']),
  updatedAt: z.string(),
});
const unaTarea = z.object({ data: tareaRemota });
const pagina = z.object({ data: z.array(tareaRemota), nextCursor: z.string().nullable() });
const error = z.object({ error: z.object({ message: z.string() }) });

/**
 * Adaptador de la API v1 de Mis Tareas (docs/api.md de ese repositorio). La clave Bearer
 * identifica al servicio: las tareas quedan con el origen «proyectos».
 */
export class SistemaDeTareasHttp implements SistemaDeTareas {
  private readonly base: string;

  constructor(
    url: string,
    private readonly clave: string,
  ) {
    this.base = `${url.replace(/\/+$/, '')}/api/v1`;
  }

  async crear(externalId: string, carga: CargaDeTareaRemota) {
    const r = await this.pedir('POST', '/tasks', { externalId, ...carga });
    if (!r.ok) return r;
    const datos = unaTarea.safeParse(r.valor.cuerpo);
    if (!datos.success) return invalida();
    return { ok: true as const, valor: { tarea: datos.data.data, creada: r.valor.estado === 201 } };
  }

  async actualizar(id: string, carga: CargaDeTareaRemota) {
    const r = await this.pedir('PATCH', `/tasks/${encodeURIComponent(id)}`, carga);
    if (!r.ok) return r;
    const datos = unaTarea.safeParse(r.valor.cuerpo);
    return datos.success ? { ok: true as const, valor: datos.data.data } : invalida();
  }

  async eliminar(id: string) {
    const r = await this.pedir('DELETE', `/tasks/${encodeURIComponent(id)}`);
    return r.ok ? { ok: true as const, valor: null } : r;
  }

  async cambiosDesde(instante: string | null): Promise<RespuestaRemota<TareaRemota[]>> {
    const todas: TareaRemota[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < PAGINAS_MAX; i++) {
      const parametros = new URLSearchParams({ limit: '100' });
      if (instante) parametros.set('updatedSince', instante);
      if (cursor) parametros.set('cursor', cursor);
      const r = await this.pedir('GET', `/tasks?${parametros}`);
      if (!r.ok) return r;
      const datos = pagina.safeParse(r.valor.cuerpo);
      if (!datos.success) return invalida();
      todas.push(...datos.data.data);
      cursor = datos.data.nextCursor;
      if (!cursor) break;
    }
    return { ok: true, valor: todas };
  }

  private async pedir(
    metodo: string,
    ruta: string,
    cuerpo?: unknown,
  ): Promise<RespuestaRemota<{ estado: number; cuerpo: unknown }>> {
    let respuesta: Response;
    try {
      respuesta = await fetch(`${this.base}${ruta}`, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${this.clave}`,
          ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
        },
        body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(ESPERA_MS),
        cache: 'no-store',
      });
    } catch {
      return { ok: false, tipo: 'no_disponible', mensaje: 'Mis Tareas no respondió.' };
    }
    const json: unknown =
      respuesta.status === 204 ? null : await respuesta.json().catch(() => null);
    if (respuesta.ok) return { ok: true, valor: { estado: respuesta.status, cuerpo: json } };

    const mensaje = error.safeParse(json).data?.error.message ?? `HTTP ${respuesta.status}`;
    if (respuesta.status === 404) return { ok: false, tipo: 'no_existe', mensaje };
    if (respuesta.status === 400) return { ok: false, tipo: 'rechazada', mensaje };
    // 401 (clave), 409, 429 y 5xx: se reintenta en la siguiente vuelta
    return { ok: false, tipo: 'no_disponible', mensaje };
  }
}

const invalida = (): FalloRemoto => ({
  ok: false,
  tipo: 'no_disponible',
  mensaje: 'Mis Tareas respondió algo inesperado.',
});
