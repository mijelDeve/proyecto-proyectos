import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { baseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { limpiarBaseDeDatos } from '@/compartido/infraestructura/pruebas/limpiar-bd';
import type { CargaDeTareaRemota } from '../aplicacion/puertos/sistema-de-tareas';
import { RegistroDrizzleDeCopiasRemotas } from './registro-de-copias-drizzle';
import { SistemaDeTareasHttp } from './sistema-de-tareas-http';

const CLAVE = 'clave-de-pruebas-0123456789';
const carga: CargaDeTareaRemota = {
  title: 'Maqueta',
  description: null,
  dueDate: '2026-12-24',
  priority: 'high',
  status: 'todo',
  sourceGroup: 'Rediseño web',
  sourceGroupId: 'p-1',
  sourceGroupColor: '#f47230',
  kind: 'task',
  externalUrl: null,
};

/** Imita la API v1 de Mis Tareas: mismas rutas, códigos y formas de respuesta. */
function misTareasDePrueba() {
  const tareas = new Map<string, Record<string, unknown>>();
  const peticiones: { metodo: string; url: string; cuerpo: unknown }[] = [];
  let n = 0;
  const leer = async (req: IncomingMessage) => {
    let texto = '';
    for await (const trozo of req) texto += trozo;
    return texto ? (JSON.parse(texto) as Record<string, unknown>) : null;
  };
  const servidor = createServer(async (req, res) => {
    const cuerpo = await leer(req);
    peticiones.push({ metodo: req.method!, url: req.url!, cuerpo });
    const responder = (estado: number, json?: unknown) => {
      res.writeHead(estado, { 'Content-Type': 'application/json' });
      res.end(json === undefined ? undefined : JSON.stringify(json));
    };
    if (req.headers.authorization !== `Bearer ${CLAVE}`) {
      return responder(401, { error: { code: 'unauthorized', message: 'Clave no válida.' } });
    }
    const url = new URL(req.url!, 'http://x');
    const id = url.pathname.match(/^\/api\/v1\/tasks\/(.+)$/)?.[1];
    const ahora = new Date(Date.UTC(2026, 11, 21, 15, 0, n)).toISOString();
    if (req.method === 'POST' && url.pathname === '/api/v1/tasks') {
      if (typeof cuerpo?.title !== 'string' || cuerpo.title.length > 200) {
        return responder(400, {
          error: { code: 'invalid_request', message: 'El título es demasiado largo.' },
        });
      }
      const existente = [...tareas.values()].find((t) => t.externalId === cuerpo.externalId);
      if (existente) return responder(200, { data: existente });
      const tarea = { ...cuerpo, id: `r${++n}`, source: 'proyectos', updatedAt: ahora };
      tareas.set(tarea.id, tarea);
      return responder(201, { data: tarea });
    }
    if (req.method === 'GET' && url.pathname === '/api/v1/tasks') {
      // Una tarea por página, para recorrer el cursor
      const todas = [...tareas.values()];
      const desde = Number(url.searchParams.get('cursor') ?? 0);
      const siguiente = desde + 1 < todas.length ? String(desde + 1) : null;
      return responder(200, { data: todas.slice(desde, desde + 1), nextCursor: siguiente });
    }
    const tarea = id ? tareas.get(id) : undefined;
    if (!tarea) return responder(404, { error: { code: 'not_found', message: 'No existe.' } });
    if (req.method === 'PATCH') {
      const nueva = { ...tarea, ...cuerpo, updatedAt: ahora };
      tareas.set(id!, nueva);
      return responder(200, { data: nueva });
    }
    if (req.method === 'DELETE') {
      tareas.delete(id!);
      res.writeHead(204).end();
      return;
    }
    responder(405, { error: { code: 'invalid_request', message: 'Método no admitido.' } });
  });
  return { servidor, tareas, peticiones };
}

describe('adaptador HTTP de Mis Tareas', () => {
  const mis = misTareasDePrueba();
  let servidor: Server;
  let url: string;

  beforeAll(async () => {
    servidor = mis.servidor.listen(0, '127.0.0.1');
    await new Promise((listo) => servidor.once('listening', listo));
    url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/`;
  });
  afterAll(() => new Promise((listo) => servidor.close(listo)));

  it('crea de forma idempotente, actualiza, lista por páginas y elimina', async () => {
    const sistema = new SistemaDeTareasHttp(url, CLAVE);
    const creada = await sistema.crear('tarea-1', carga);
    expect(creada).toMatchObject({ ok: true, valor: { creada: true, tarea: { status: 'todo' } } });
    expect(mis.peticiones.at(-1)?.cuerpo).toMatchObject({ externalId: 'tarea-1', ...carga });
    const otraVez = await sistema.crear('tarea-1', carga);
    expect(otraVez).toMatchObject({ ok: true, valor: { creada: false } });
    await sistema.crear('tarea-2', carga);

    const id = creada.ok ? creada.valor.tarea.id : '';
    expect(await sistema.actualizar(id, { ...carga, status: 'done' })).toMatchObject({
      ok: true,
      valor: { status: 'done' },
    });

    const cambios = await sistema.cambiosDesde('2026-12-21T15:00:00.000Z');
    expect(cambios.ok && cambios.valor.map((t) => t.externalId)).toEqual(['tarea-1', 'tarea-2']);
    expect(mis.peticiones.at(-1)?.url).toContain('updatedSince=2026-12-21T15');

    expect(await sistema.eliminar(id)).toEqual({ ok: true, valor: null });
    expect(await sistema.eliminar(id)).toMatchObject({ ok: false, tipo: 'no_existe' });
  });

  it('distingue datos rechazados, clave inválida y servicio caído', async () => {
    const sistema = new SistemaDeTareasHttp(url, CLAVE);
    expect(await sistema.crear('tarea-x', { ...carga, title: 'a'.repeat(201) })).toMatchObject({
      ok: false,
      tipo: 'rechazada',
      mensaje: 'El título es demasiado largo.',
    });
    expect(
      await new SistemaDeTareasHttp(url, 'otra-clave-0123456789').crear('t', carga),
    ).toMatchObject({ ok: false, tipo: 'no_disponible', mensaje: 'Clave no válida.' });
    expect(
      await new SistemaDeTareasHttp('http://127.0.0.1:1', CLAVE).cambiosDesde(null),
    ).toMatchObject({ ok: false, tipo: 'no_disponible' });
  });
});

describe('registro de copias en PostgreSQL', () => {
  beforeEach(limpiarBaseDeDatos);

  it('guarda el cursor de la sincronización', async () => {
    const registro = new RegistroDrizzleDeCopiasRemotas(baseDeDatos());
    expect(await registro.cursor()).toBeNull();
    await registro.guardarCursor('2026-12-21T15:00:00.000Z');
    await registro.guardarCursor('2026-12-21T16:00:00.000Z');
    expect(await registro.cursor()).toBe('2026-12-21T16:00:00.000Z');
    expect(await registro.todas()).toEqual([]);
  });
});
