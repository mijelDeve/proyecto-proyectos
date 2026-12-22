'use client';

import { CrosshairIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { avisar, avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { Esqueleto } from '@/compartido/interfaz/estados';
import { cn } from '@/compartido/interfaz/utilidades';
import type { DetalleDeProyecto } from '../../aplicacion/consultas';
import {
  crearDependencia,
  editarTarea,
  planearCambioDeTarea,
  planearDependencia,
  quitarDependencia,
} from '../acciones';
import { FormularioDeTarea } from '../formulario-de-tarea';
import { avisarSiFallo, useCronograma } from '../usar-cronograma';
import { CronogramaPorSemanas } from './cronograma-por-semanas';
import type { ControlDelGantt, EscalaDelGantt } from './gantt-svar';
import { cronogramaDe } from './modelo';

const GanttSvar = dynamic(() => import('./gantt-svar'), {
  ssr: false,
  loading: () => <Esqueleto className="h-full w-full" />,
});

function useConsulta(consulta: string) {
  return useSyncExternalStore(
    (aviso) => {
      const m = window.matchMedia(consulta);
      m.addEventListener('change', aviso);
      return () => m.removeEventListener('change', aviso);
    },
    () => window.matchMedia(consulta).matches,
    () => false,
  );
}

type Modo = 'lista' | 'gantt';

function Alternar<T extends string>({
  etiqueta,
  valor,
  opciones,
  alCambiar,
}: {
  etiqueta: string;
  valor: T;
  opciones: { valor: T; etiqueta: string }[];
  alCambiar: (v: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className="border-borde-fuerte rounded-control flex border p-0.5"
    >
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={valor === o.valor}
          onClick={() => alCambiar(o.valor)}
          className="text-secundario aria-pressed:bg-acento-suave aria-pressed:text-texto min-h-10 rounded-[4px] px-3 text-sm font-medium lg:min-h-8"
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}

/** Vista «Gantt» del proyecto: Gantt en escritorio; en el móvil, lista por semanas (o Gantt compacto). */
export function VistaDeCronograma({ detalle }: { detalle: DetalleDeProyecto }) {
  const escritorio = useConsulta('(min-width: 1024px)');
  const tactil = !useConsulta('(pointer: fine)');
  // SVAR muestra un solo panel por debajo de 650 px de ancho
  const compacto = !useConsulta('(min-width: 720px)');
  const [modoElegido, setModo] = useState<Modo | null>(null);
  const modo: Modo = modoElegido ?? (escritorio ? 'gantt' : 'lista');
  const [escala, setEscala] = useState<EscalaDelGantt>('semanas');
  const [version, setVersion] = useState(0);
  const [abierta, setAbierta] = useState<string | null>(null);
  const control = useRef<ControlDelGantt>(null);
  const crono = useCronograma();
  const cronograma = useMemo(() => cronogramaDe(detalle), [detalle]);

  const todas = detalle.grupos.flatMap((g) => g.tareas);
  const tarea = todas.find((t) => t.id === abierta);
  const archivado = detalle.proyecto.archivadoEn !== null;

  async function mover(id: string, inicio: FechaLocal, fin: FechaLocal) {
    const cambios = { fechaInicio: inicio, fechaFin: fin };
    const r = await crono.aplicar(
      () => planearCambioDeTarea(id, cambios),
      () => editarTarea(id, cambios),
      { propia: id, deshacerSiempre: true },
    );
    if (!r.ok) {
      avisarSiFallo(r);
      // La barra vuelve a donde estaba
      setVersion((v) => v + 1);
    }
  }

  async function enlazar(previaId: string, siguienteId: string) {
    const r = await crono.aplicar(
      () => planearDependencia(previaId, siguienteId),
      () => crearDependencia(previaId, siguienteId),
    );
    if (r.ok) avisar('Dependencia creada.');
    else avisarSiFallo(r);
  }

  async function quitarEnlace(id: string) {
    const r = await quitarDependencia(id);
    if (r.ok) avisar('Dependencia quitada.');
    else avisarError(r.mensaje);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Alternar
          etiqueta="Vista del cronograma"
          valor={modo}
          alCambiar={setModo}
          opciones={[
            { valor: 'lista', etiqueta: 'Por semanas' },
            { valor: 'gantt', etiqueta: 'Gantt' },
          ]}
        />
        {modo === 'gantt' && (
          <>
            <Alternar
              etiqueta="Escala"
              valor={escala}
              alCambiar={setEscala}
              opciones={[
                { valor: 'semanas', etiqueta: 'Semanas' },
                { valor: 'meses', etiqueta: 'Meses' },
              ]}
            />
            <Boton variante="fantasma" onClick={() => control.current?.irAHoy()}>
              <CrosshairIcon aria-hidden />
              Hoy
            </Boton>
          </>
        )}
      </div>

      {modo === 'lista' ? (
        <CronogramaPorSemanas cronograma={cronograma} alAbrir={setAbierta} />
      ) : cronograma.filas.length === 0 ? (
        <CronogramaPorSemanas cronograma={cronograma} alAbrir={setAbierta} />
      ) : (
        <>
          {!tactil && !archivado && (
            <p className="text-secundario text-[13px]">
              Arrastra una barra para moverla, estira sus bordes para cambiar la duración y une el
              final de una tarea con el inicio de otra para crear una dependencia. Doble clic abre
              la tarea.
            </p>
          )}
          <div
            className={cn(
              'gantt-proyectos border-borde rounded-panel h-[min(72dvh,680px)] overflow-hidden border',
              // En escritorio, el Gantt usa todo el ancho disponible
              'lg:-mr-6',
            )}
            style={{ '--color-proyecto': `var(--p-${cronograma.color})` } as React.CSSProperties}
          >
            <GanttSvar
              cronograma={cronograma}
              escala={escala}
              soloLectura={tactil || archivado}
              compacto={compacto}
              version={version}
              control={control}
              alAbrir={setAbierta}
              alMover={mover}
              alEnlazar={enlazar}
              alQuitarEnlace={quitarEnlace}
              alAvisar={avisarError}
            />
          </div>
        </>
      )}

      <FormularioDeTarea
        abierta={tarea !== undefined}
        alCambiar={(a) => !a && setAbierta(null)}
        contexto={{
          proyectoId: detalle.proyecto.id,
          fechaLimite: detalle.proyecto.fechaLimite,
          fases: detalle.fases,
          hoy: detalle.hoy,
          tareas: todas,
          dependencias: detalle.dependencias,
        }}
        tarea={tarea}
      />
      {crono.dialogo}
    </div>
  );
}
