'use client';

import { inicioDeSemana, sumarDias, type FechaLocal } from '@/compartido/dominio/fecha-local';
import { fechaConDia, fechaCorta, rangoDeFechas } from '@/compartido/dominio/texto-de-fecha';
import { EstadoVacio } from '@/compartido/interfaz/estados';
import { BarraDeAvance } from '../barra-de-avance';
import { ESTADO_DE_TAREA, IconoDeEstado } from '../etiquetas';
import type { Cronograma, FilaDelCronograma } from './modelo';

/** Vista del cronograma en el móvil: lista cronológica agrupada por semana, con su avance. */
export function CronogramaPorSemanas({
  cronograma,
  alAbrir,
}: {
  cronograma: Cronograma;
  alAbrir: (tareaId: string) => void;
}) {
  const { filas, enlaces, hoy } = cronograma;
  const fases = new Map(filas.filter((f) => f.tipo === 'fase').map((f) => [f.id, f.titulo]));
  const tareas = filas
    .filter((f) => f.tipo !== 'fase')
    .sort((a, b) => a.inicio.localeCompare(b.inicio) || a.fin.localeCompare(b.fin));
  const titulos = new Map(tareas.map((t) => [t.id, t.titulo]));
  const semanas = new Map<FechaLocal, FilaDelCronograma[]>();
  for (const t of tareas) {
    const semana = inicioDeSemana(t.inicio);
    semanas.set(semana, [...(semanas.get(semana) ?? []), t]);
  }
  const estaSemana = inicioDeSemana(hoy);

  if (tareas.length === 0) {
    return (
      <EstadoVacio titulo="Aún no hay tareas en el cronograma">
        Crea tareas desde la vista «Tareas» para verlas aquí por semana.
      </EstadoVacio>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {[...semanas.entries()].map(([semana, lista]) => (
        <section key={semana} aria-labelledby={`semana-${semana}`}>
          <h3
            id={`semana-${semana}`}
            className="text-secundario mb-2 text-[13px] leading-4 font-semibold tabular-nums"
          >
            {rangoDeFechas(semana, sumarDias(semana, 6), hoy)}
            {semana === estaSemana && <span className="text-acento"> · esta semana</span>}
          </h3>
          <ul className="border-borde bg-superficie rounded-panel border">
            {lista.map((t) => {
              const previas = enlaces
                .filter((e) => e.siguienteId === t.id)
                .map((e) => titulos.get(e.previaId));
              return (
                <li key={t.id} className="border-borde border-t first:border-t-0">
                  <button
                    type="button"
                    onClick={() => alAbrir(t.id)}
                    className="[@media(hover:hover)]:hover:bg-hundida/50 flex w-full items-start gap-3 px-4 py-3 text-left"
                  >
                    <IconoDeEstado
                      estado={t.estado ?? 'por_hacer'}
                      hito={t.tipo === 'hito'}
                      className="mt-0.5"
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate font-medium">
                        {t.tipo === 'hito' && <span className="sr-only">Hito: </span>}
                        {t.titulo}
                      </span>
                      <span className="text-secundario flex flex-wrap gap-x-3 text-[13px] leading-[18px] tabular-nums">
                        <span>
                          {t.tipo === 'hito'
                            ? fechaConDia(t.inicio, hoy)
                            : rangoDeFechas(t.inicio, t.fin, hoy)}
                        </span>
                        {t.faseId && fases.get(t.faseId) && (
                          <span className="truncate">{fases.get(t.faseId)}</span>
                        )}
                        <span>{ESTADO_DE_TAREA[t.estado ?? 'por_hacer']}</span>
                      </span>
                      {previas.length > 0 && (
                        <span className="text-secundario truncate text-[13px] leading-[18px]">
                          Después de {previas.map((p) => `«${p}»`).join(', ')}
                        </span>
                      )}
                      {t.tipo === 'tarea' && <BarraDeAvance avance={t.avance} compacta />}
                    </span>
                    <span className="sr-only">Termina el {fechaCorta(t.fin)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
