'use client';

import { AlertCircleIcon, AlertTriangleIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { rangoDeFechas, fechaConDia, relativo } from '@/compartido/dominio/texto-de-fecha';
import { Punto } from '@/compartido/interfaz/punto';
import type { Tarea } from '../dominio/tarea';
import { ESTADO_DE_TAREA } from './etiquetas';
import { SelectorDeEstado } from './selector-de-estado';

type PropsDeFila = {
  tarea: Tarea;
  hoy: FechaLocal;
  atrasada?: boolean;
  fueraDePlazo?: boolean;
  /** Muestra el proyecto (en «Hoy»). */
  proyecto?: { nombre: string; color: string };
  alAbrir: () => void;
  acciones?: ReactNode;
};

/** Una tarea: estado, título y metadatos. En el móvil en dos líneas; en escritorio, en columnas. */
export function FilaDeTarea({
  tarea,
  hoy,
  atrasada,
  fueraDePlazo,
  proyecto,
  alAbrir,
  acciones,
}: PropsDeFila) {
  const esHito = tarea.tipo === 'hito';
  const hecha = tarea.estado === 'hecha';
  return (
    <li className="border-borde flex items-start gap-3 border-t px-4 py-3 first:border-t-0 lg:items-center lg:py-2">
      <span className="pt-0.5 lg:pt-0">
        <SelectorDeEstado tarea={tarea} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 lg:flex-row lg:items-center lg:gap-4">
        <button
          type="button"
          onClick={alAbrir}
          className="data-[hecha=true]:text-secundario min-h-6 min-w-0 truncate text-left font-medium data-[hecha=true]:line-through lg:flex-1"
          data-hecha={hecha}
        >
          {esHito && <span className="sr-only">Hito: </span>}
          {tarea.titulo}
        </button>
        <div className="text-secundario flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] leading-[18px] lg:shrink-0 lg:flex-nowrap">
          {proyecto && (
            <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 lg:w-44">
              <Punto color={proyecto.color} />
              <span className="truncate">{proyecto.nombre}</span>
            </span>
          )}
          {tarea.fechaInicio === null || tarea.fechaFin === null ? (
            <span className="lg:w-36">Sin fechas</span>
          ) : atrasada ? (
            <span className="text-atrasado inline-flex items-center gap-1 font-semibold tabular-nums lg:w-36">
              <AlertCircleIcon aria-hidden className="size-4" />
              Vencía {fechaConDia(tarea.fechaFin, hoy)}
            </span>
          ) : (
            <span className="tabular-nums lg:w-36">
              {esHito
                ? `${fechaConDia(tarea.fechaInicio, hoy)} · ${relativo(tarea.fechaInicio, hoy)}`
                : rangoDeFechas(tarea.fechaInicio, tarea.fechaFin, hoy)}
            </span>
          )}
          {fueraDePlazo ? (
            <span className="text-advertencia inline-flex items-center gap-1 font-semibold lg:w-40">
              <AlertTriangleIcon aria-hidden className="size-4" />
              Pasa la fecha límite
            </span>
          ) : (
            fueraDePlazo === false && <span aria-hidden className="hidden lg:block lg:w-40" />
          )}
          <span className="tabular-nums lg:w-32">
            {ESTADO_DE_TAREA[tarea.estado]}
            {!esHito && tarea.estado !== 'hecha' && tarea.avance > 0 && ` · ${tarea.avance} %`}
          </span>
        </div>
      </div>
      {acciones}
    </li>
  );
}
