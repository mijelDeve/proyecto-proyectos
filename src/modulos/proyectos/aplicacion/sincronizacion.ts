import type { Reloj } from '@/compartido/dominio/reloj';
import type { Proyecto } from '../dominio/proyecto';
import { editarTarea, type Tarea } from '../dominio/tarea';
import { HEX_DE_COLOR, type EstadoDeTarea, type Prioridad } from '../dominio/valores';
import type { RepositorioDeProyectos, RepositorioDeTareas } from './puertos/repositorios';
import type {
  CargaDeTareaRemota,
  CopiaRemota,
  EstadoRemoto,
  PrioridadRemota,
  RegistroDeCopiasRemotas,
  SistemaDeTareas,
  TareaRemota,
} from './puertos/sistema-de-tareas';

export interface DependenciasDeSincronizacion {
  proyectos: RepositorioDeProyectos;
  tareas: RepositorioDeTareas;
  copias: RegistroDeCopiasRemotas;
  sistema: SistemaDeTareas;
  reloj: Reloj;
  /** Dirección pública de Proyectos, para el enlace «Abrir en proyectos». */
  urlPublica: string | null;
}

export interface ResumenDeSincronizacion {
  /** Estados que llegaron de Mis Tareas y se aplicaron aquí. */
  recibidas: number;
  creadas: number;
  actualizadas: number;
  eliminadas: number;
  rechazadas: number;
  /** Si Mis Tareas no respondió, la sincronización se cortó y se reintenta en la siguiente. */
  sinConexion: string | null;
}

// Límites de la API de Mis Tareas (docs/api.md de ese repositorio)
const TITULO_MAX = 200;
const DESCRIPCION_MAX = 2000;
const GRUPO_MAX = 80;

const PRIORIDAD: Record<Prioridad, PrioridadRemota> = {
  baja: 'low',
  media: 'medium',
  alta: 'high',
};

const ESTADO: Record<EstadoDeTarea, EstadoRemoto> = {
  por_hacer: 'todo',
  // Mis Tareas no tiene «bloqueada»: allí sigue pendiente
  bloqueada: 'todo',
  en_curso: 'in_progress',
  hecha: 'done',
};

const recortar = (texto: string, maximo: number) =>
  texto.length <= maximo ? texto : `${texto.slice(0, maximo - 1).trimEnd()}…`;

/** Dirección de la tarea dentro de Proyectos. */
export const rutaDeTarea = (tarea: Tarea) =>
  `/proyectos/${tarea.proyectoId}?vista=tareas&tarea=${tarea.id}`;

/** El `externalId` de la copia: estable aunque cambie todo lo demás. */
export const idExterno = (tarea: Tarea) => `tarea-${tarea.id}`;

/** Lo que Mis Tareas recibe de una tarea. La fecha es la de fin; las del backlog van sin fecha. */
export function cargaDe(
  tarea: Tarea,
  proyecto: Proyecto,
  urlPublica: string | null,
): CargaDeTareaRemota {
  return {
    title: recortar(tarea.titulo, TITULO_MAX),
    description: tarea.descripcion ? recortar(tarea.descripcion, DESCRIPCION_MAX) : null,
    dueDate: tarea.fechaFin,
    priority: PRIORIDAD[proyecto.prioridad],
    status: ESTADO[tarea.estado],
    sourceGroup: recortar(proyecto.nombre, GRUPO_MAX),
    sourceGroupId: proyecto.id,
    sourceGroupColor: HEX_DE_COLOR[proyecto.color],
    kind: tarea.tipo === 'hito' ? 'milestone' : 'task',
    externalUrl: urlPublica ? `${urlPublica.replace(/\/+$/, '')}${rutaDeTarea(tarea)}` : null,
  };
}

/** El estado local que corresponde a un estado de Mis Tareas, partiendo del actual. */
function estadoLocal(remoto: EstadoRemoto, actual: EstadoDeTarea): EstadoDeTarea {
  if (remoto === 'done') return 'hecha';
  if (remoto === 'in_progress') return 'en_curso';
  // «Por hacer» allí: una bloqueada sigue bloqueada aquí
  return actual === 'bloqueada' ? 'bloqueada' : 'por_hacer';
}

const estadoEnviado = (copia: CopiaRemota): EstadoRemoto | null => {
  if (!copia.carga) return null;
  return (JSON.parse(copia.carga) as CargaDeTareaRemota).status;
};

/**
 * Sincroniza en los dos sentidos. Primero trae los cambios de estado hechos en Mis Tareas;
 * luego envía lo que cambió aquí: tareas nuevas, cambios y archivadas (que allí se eliminan).
 */
export async function sincronizarConSistemaDeTareas(
  deps: DependenciasDeSincronizacion,
): Promise<ResumenDeSincronizacion> {
  const resumen: ResumenDeSincronizacion = {
    recibidas: 0,
    creadas: 0,
    actualizadas: 0,
    eliminadas: 0,
    rechazadas: 0,
    sinConexion: null,
  };
  const ahora = () => deps.reloj.ahora();
  const proyectos = new Map(
    (await deps.proyectos.listar({ incluirArchivados: true })).map((p) => [p.id, p]),
  );
  const tareas = new Map((await deps.tareas.todas()).map((t) => [t.id, t]));
  const copias = new Map((await deps.copias.todas()).map((c) => [c.tareaId, c]));

  // 1. Lo que cambió en Mis Tareas
  const cursor = await deps.copias.cursor();
  const cambios = await deps.sistema.cambiosDesde(cursor);
  if (!cambios.ok) {
    resumen.sinConexion = cambios.mensaje;
    return resumen;
  }
  const porIdRemoto = new Map(
    [...copias.values()].filter((c) => c.idRemoto).map((c) => [c.idRemoto!, c]),
  );
  for (const remota of cambios.valor) {
    const recibida = await aplicarEstadoRemoto(deps, remota, porIdRemoto, tareas, copias, ahora());
    if (recibida) resumen.recibidas++;
  }
  const ultimo = cambios.valor
    .map((r) => r.updatedAt)
    .sort()
    .at(-1);
  if (ultimo && ultimo !== cursor) await deps.copias.guardarCursor(ultimo);

  // 2. Lo que cambió aquí
  for (const tarea of tareas.values()) {
    const proyecto = proyectos.get(tarea.proyectoId);
    if (!proyecto) continue;
    const resultado = await enviar(deps, tarea, proyecto, copias.get(tarea.id), ahora());
    if (resultado === 'sin_conexion') {
      resumen.sinConexion = 'Mis Tareas no respondió.';
      break;
    }
    if (resultado) resumen[resultado]++;
  }
  return resumen;
}

/**
 * Aplica el estado que llegó de Mis Tareas, salvo que aquí también haya cambiado desde el último
 * envío: entonces gana el de aquí y se envía después.
 */
async function aplicarEstadoRemoto(
  deps: DependenciasDeSincronizacion,
  remota: TareaRemota,
  porIdRemoto: Map<string, CopiaRemota>,
  tareas: Map<string, Tarea>,
  copias: Map<string, CopiaRemota>,
  ahora: Date,
): Promise<boolean> {
  const copia = porIdRemoto.get(remota.id);
  const tarea = copia && tareas.get(copia.tareaId);
  if (!copia || !tarea || tarea.archivadoEn !== null) return false;
  const enviado = estadoEnviado(copia);
  if (enviado === null || remota.status === enviado) return false;
  if (ESTADO[tarea.estado] !== enviado) return false;

  const estado = estadoLocal(remota.status, tarea.estado);
  // Al reabrir una tarea hecha, el avance vuelve a 0
  const editada = editarTarea(
    tarea,
    { estado, ...(tarea.estado === 'hecha' && estado !== 'hecha' && { avance: 0 }) },
    ahora,
  );
  if (!editada.ok) return false;
  await deps.tareas.guardar(editada.valor);
  tareas.set(tarea.id, editada.valor);

  // La copia ya tiene ese estado: no hace falta reenviarlo
  const carga = { ...(JSON.parse(copia.carga!) as CargaDeTareaRemota), status: remota.status };
  const actualizada = { ...copia, carga: JSON.stringify(carga), actualizadoEn: ahora };
  await deps.copias.guardar(actualizada);
  copias.set(tarea.id, actualizada);
  return true;
}

type ResultadoDeEnvio =
  'creadas' | 'actualizadas' | 'eliminadas' | 'rechazadas' | 'sin_conexion' | null;

async function enviar(
  deps: DependenciasDeSincronizacion,
  tarea: Tarea,
  proyecto: Proyecto,
  copia: CopiaRemota | undefined,
  ahora: Date,
): Promise<ResultadoDeEnvio> {
  const guardar = (cambios: Partial<CopiaRemota>) =>
    deps.copias.guardar({
      tareaId: tarea.id,
      idRemoto: null,
      carga: null,
      error: null,
      ...copia,
      ...cambios,
      actualizadoEn: ahora,
    });

  // Archivada aquí (o su proyecto): allí se elimina
  if (tarea.archivadoEn !== null || proyecto.archivadoEn !== null) {
    if (!copia?.idRemoto) return null;
    const r = await deps.sistema.eliminar(copia.idRemoto);
    if (!r.ok && r.tipo === 'no_disponible') return 'sin_conexion';
    await guardar({ idRemoto: null, carga: null, error: null });
    return 'eliminadas';
  }

  const carga = cargaDe(tarea, proyecto, deps.urlPublica);
  const json = JSON.stringify(carga);
  if (copia?.carga === json) return null;

  if (!copia?.idRemoto) {
    const r = await deps.sistema.crear(idExterno(tarea), carga);
    if (!r.ok) return fallo(r, guardar, json);
    // Si ya existía (un envío anterior que no llegó a registrarse), se pone al día
    if (!r.valor.creada) {
      const puesta = await deps.sistema.actualizar(r.valor.tarea.id, carga);
      if (!puesta.ok) return fallo(puesta, guardar, json);
    }
    await guardar({ idRemoto: r.valor.tarea.id, carga: json, error: null });
    return 'creadas';
  }

  const r = await deps.sistema.actualizar(copia.idRemoto, carga);
  if (!r.ok) {
    // La eliminaron en Mis Tareas: se vuelve a crear cuando la tarea cambie aquí
    if (r.tipo === 'no_existe') {
      await guardar({ idRemoto: null, carga: json, error: null });
      return null;
    }
    return fallo(r, guardar, json);
  }
  await guardar({ carga: json, error: null });
  return 'actualizadas';
}

async function fallo(
  r: { tipo: string; mensaje: string },
  guardar: (cambios: Partial<CopiaRemota>) => Promise<void>,
  json: string,
): Promise<ResultadoDeEnvio> {
  if (r.tipo === 'no_disponible') return 'sin_conexion';
  // Rechazada: no se reintenta hasta que la tarea cambie
  await guardar({ carga: json, error: r.mensaje });
  return 'rechazadas';
}
