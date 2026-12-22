'use client';

// Único archivo que conoce SVAR (MIT). La reprogramación automática de su edición PRO no se usa:
// la cascada vive en nuestro dominio.
import '@svar-ui/react-gantt/style.css';
import './gantt.css';
import { es } from '@svar-ui/core-locales';
import { Locale } from '@svar-ui/react-core';
import { Gantt, Willow, WillowDark, type IApi, type ITask } from '@svar-ui/react-gantt';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type Ref,
} from 'react';
import {
  desdePartes,
  partesDe,
  sumarDias,
  type FechaLocal,
} from '@/compartido/dominio/fecha-local';
import { fechaCorta } from '@/compartido/dominio/texto-de-fecha';
import type { Cronograma } from './modelo';

export type EscalaDelGantt = 'semanas' | 'meses';

export interface ControlDelGantt {
  irAHoy: () => void;
}

export interface PropsDelGantt {
  cronograma: Cronograma;
  escala: EscalaDelGantt;
  /** En pantallas táctiles no se arrastra: tocar abre el panel. */
  soloLectura: boolean;
  /** Pantalla estrecha: solo el diagrama, con el nombre sobre cada barra. */
  compacto: boolean;
  /** Cambia cuando hay que volver a los datos recibidos (por ejemplo, tras un error). */
  version: number;
  control?: Ref<ControlDelGantt>;
  alAbrir: (tareaId: string) => void;
  alMover: (tareaId: string, inicio: FechaLocal, fin: FechaLocal) => void;
  alEnlazar: (previaId: string, siguienteId: string) => void;
  alQuitarEnlace: (enlaceId: string) => void;
  alAvisar: (mensaje: string) => void;
}

const PREFIJO_FASE = 'fase:';
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

// Fechas locales ↔ Date del navegador (medianoche local). Solo aquí, en el borde con SVAR.
const aDate = (f: FechaLocal) => {
  const { anio, mes, dia } = partesDe(f);
  return new Date(anio, mes - 1, dia);
};
const aFecha = (d: Date) => desdePartes(d.getFullYear(), d.getMonth() + 1, d.getDate());

const ESCALAS = {
  semanas: {
    cellWidth: 30,
    scales: [
      { unit: 'week', step: 1, format: (d: Date) => `Semana del ${fechaCorta(aFecha(d))}` },
      { unit: 'day', step: 1, format: (d: Date) => String(d.getDate()) },
    ],
  },
  meses: {
    cellWidth: 9,
    scales: [
      { unit: 'month', step: 1, format: (d: Date) => `${MESES[d.getMonth()]} ${d.getFullYear()}` },
      { unit: 'week', step: 1, format: (d: Date) => String(d.getDate()) },
    ],
  },
};

const esOscuro = () => window.matchMedia('(prefers-color-scheme: dark)').matches;
function suscribirTema(aviso: () => void) {
  const consulta = window.matchMedia('(prefers-color-scheme: dark)');
  consulta.addEventListener('change', aviso);
  return () => consulta.removeEventListener('change', aviso);
}

export default function GanttSvar({
  cronograma,
  escala,
  soloLectura,
  compacto,
  version,
  control,
  alAbrir,
  alMover,
  alEnlazar,
  alQuitarEnlace,
  alAvisar,
}: PropsDelGantt) {
  const oscuro = useSyncExternalStore(suscribirTema, esOscuro, () => false);
  const api = useRef<IApi | null>(null);
  // Los manejadores se leen siempre frescos, sin volver a iniciar SVAR
  const manejadores = useRef({
    alAbrir,
    alMover,
    alEnlazar,
    alQuitarEnlace,
    alAvisar,
    soloLectura,
  });
  useLayoutEffect(() => {
    manejadores.current = { alAbrir, alMover, alEnlazar, alQuitarEnlace, alAvisar, soloLectura };
  });

  // Abre (y vuelve tras cambiar de escala) con «hoy» a la vista
  useEffect(() => {
    const id = requestAnimationFrame(() =>
      api.current?.exec('scroll-chart', { date: aDate(sumarDias(cronograma.hoy, -3)) }),
    );
    return () => cancelAnimationFrame(id);
  }, [cronograma.hoy, escala]);

  useImperativeHandle(control, () => ({
    irAHoy: () =>
      void api.current?.exec('scroll-chart', { date: aDate(sumarDias(cronograma.hoy, -3)) }),
  }));

  // `version` obliga a reconstruir los datos aunque no hayan cambiado (para revertir)
  const datos = useMemo(() => ({ cronograma, version }), [cronograma, version]);
  const tareas = useMemo<ITask[]>(
    () =>
      datos.cronograma.filas.map((f) => {
        const base = {
          id: f.tipo === 'fase' ? PREFIJO_FASE + f.id : f.id,
          text: f.titulo,
          start: aDate(f.inicio),
          progress: f.avance,
          ...(f.tipo !== 'fase' && f.faseId ? { parent: PREFIJO_FASE + f.faseId } : {}),
        };
        if (f.tipo === 'hito')
          return { ...base, type: 'milestone', end: aDate(f.inicio), duration: 0 };
        if (f.tipo === 'fase')
          return { ...base, type: 'summary', open: true, end: aDate(sumarDias(f.fin, 1)) };
        return {
          ...base,
          type: 'task',
          end: aDate(sumarDias(f.fin, 1)),
          css: f.estado === 'hecha' ? 'tarea-hecha' : '',
        };
      }),
    [datos],
  );
  const enlaces = useMemo(
    () =>
      datos.cronograma.enlaces.map((e) => ({
        id: e.id,
        source: e.previaId,
        target: e.siguienteId,
        type: 'e2s' as const,
      })),
    [datos],
  );
  // Los marcadores de SVAR son de la edición PRO: «hoy» se marca como columna resaltada
  const resaltar = useCallback(
    (fecha: Date, unidad: string) => {
      const dia = aFecha(fecha);
      // Solo la unidad menor de cada escala: días en «Semanas», semanas en «Meses»
      if (unidad === 'day' && escala === 'semanas') return dia === cronograma.hoy ? 'dia-hoy' : '';
      if (unidad === 'week' && escala === 'meses')
        return dia <= cronograma.hoy && cronograma.hoy < sumarDias(dia, 7) ? 'semana-hoy' : '';
      return '';
    },
    [cronograma.hoy, escala],
  );
  const columnas = useMemo(() => [{ id: 'text', header: 'Tarea', flexgrow: 1 }], []);
  const { cellWidth, scales } = ESCALAS[escala];

  const iniciar = useCallback((instancia: IApi) => {
    api.current = instancia;
    const m = () => manejadores.current;
    const esFase = (id: unknown) => String(id).startsWith(PREFIJO_FASE);

    // Nada de edición propia de SVAR: todo pasa por nuestras acciones
    for (const accion of [
      'add-task',
      'delete-task',
      'copy-task',
      'move-task',
      'indent-task',
      'update-link',
    ] as const) {
      instancia.intercept(accion, () => false);
    }
    instancia.intercept('show-editor', ({ id }) => {
      if (id !== null && !esFase(id)) m().alAbrir(String(id));
      return false;
    });
    instancia.intercept('select-task', ({ id }) => {
      // En pantallas táctiles, tocar una tarea abre el panel (no se exige arrastrar)
      if (m().soloLectura && !esFase(id)) m().alAbrir(String(id));
    });
    instancia.intercept('drag-task', ({ id }) => !m().soloLectura && !esFase(id));
    instancia.intercept('update-task', ({ id, task, inProgress }) => {
      if (esFase(id) || m().soloLectura) return false;
      // El avance se cambia en el panel, no arrastrando
      if (task.start === undefined && task.end === undefined) return false;
      if (inProgress) return;
      const actual = instancia.getTask(id);
      const inicio = aFecha(task.start ?? actual.start!);
      const finExclusivo = task.end ?? actual.end;
      const fin =
        actual.type === 'milestone' || !finExclusivo ? inicio : sumarDias(aFecha(finExclusivo), -1);
      // Se ve al instante; si se cancela o falla, la vista vuelve a los datos guardados
      queueMicrotask(() => m().alMover(String(id), inicio, fin < inicio ? inicio : fin));
    });
    instancia.intercept('add-link', ({ link }) => {
      if (link.type !== 'e2s') {
        m().alAvisar(
          'Solo se admiten dependencias de fin a inicio: une el final de una tarea con el inicio de otra.',
        );
      } else if (link.source !== undefined && link.target !== undefined) {
        m().alEnlazar(String(link.source), String(link.target));
      }
      return false;
    });
    instancia.intercept('delete-link', ({ id }) => {
      m().alQuitarEnlace(String(id));
      return false;
    });
  }, []);

  const Tema = oscuro ? WillowDark : Willow;
  return (
    <Locale words={es}>
      <div className={compacto ? 'gantt-compacto contents' : 'contents'}>
        <Tema fonts={false}>
          <Gantt
            init={iniciar}
            tasks={tareas}
            links={enlaces}
            highlightTime={resaltar}
            columns={columnas}
            scales={scales}
            cellWidth={cellWidth}
            cellHeight={40}
            scaleHeight={32}
            lengthUnit="day"
            durationUnit="day"
            start={aDate(cronograma.desde)}
            end={aDate(cronograma.hasta)}
            gridWidth={260}
            displayMode={compacto ? 'chart' : 'all'}
          />
        </Tema>
      </div>
    </Locale>
  );
}
