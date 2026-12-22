'use client';

import { XIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { fechaCorta } from '@/compartido/dominio/texto-de-fecha';
import { avisar, avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { Selector } from '@/compartido/interfaz/campos';
import type { Tarea } from '../dominio/tarea';
import { crearDependencia, planearDependencia, quitarDependencia } from './acciones';
import type { ContextoDeTarea } from './formulario-de-tarea';
import { avisarSiFallo, type useCronograma } from './usar-cronograma';

/** Tareas que ya dependen (directa o indirectamente) de `id`: enlazarlas formaría un círculo. */
function siguientesDe(id: string, contexto: ContextoDeTarea): Set<string> {
  const vistas = new Set<string>();
  const pendientes = [id];
  while (pendientes.length > 0) {
    const actual = pendientes.pop()!;
    for (const d of contexto.dependencias) {
      if (d.tareaPreviaId === actual && !vistas.has(d.tareaSiguienteId)) {
        vistas.add(d.tareaSiguienteId);
        pendientes.push(d.tareaSiguienteId);
      }
    }
  }
  return vistas;
}

/**
 * Dependencias de fin a inicio de una tarea, editables con un formulario: la alternativa a
 * conectar barras en el Gantt.
 */
export function DependenciasDeLaTarea({
  tarea,
  contexto,
  cronograma,
}: {
  tarea: Tarea;
  contexto: ContextoDeTarea;
  cronograma: ReturnType<typeof useCronograma>;
}) {
  const [nueva, setNueva] = useState('');
  const [pendiente, iniciar] = useTransition();
  const porId = new Map(contexto.tareas.map((t) => [t.id, t]));
  const previas = contexto.dependencias.filter((d) => d.tareaSiguienteId === tarea.id);
  const siguientes = contexto.dependencias.filter((d) => d.tareaPreviaId === tarea.id);
  const bloqueadas = siguientesDe(tarea.id, contexto);
  const candidatas = contexto.tareas.filter(
    (t) =>
      t.id !== tarea.id &&
      // Las del backlog no se enlazan: no tienen fechas
      t.fechaInicio !== null &&
      !bloqueadas.has(t.id) &&
      !previas.some((d) => d.tareaPreviaId === t.id),
  );

  function enlazar() {
    if (!nueva) return;
    iniciar(async () => {
      const r = await cronograma.aplicar(
        () => planearDependencia(nueva, tarea.id),
        () => crearDependencia(nueva, tarea.id),
        { dentroDelPanel: true },
      );
      if (!r.ok) return avisarSiFallo(r);
      setNueva('');
    });
  }

  function quitar(dependenciaId: string) {
    iniciar(async () => {
      const r = await quitarDependencia(dependenciaId);
      if (r.ok) avisar('Dependencia quitada.');
      else avisarError(r.mensaje);
    });
  }

  const fila = (dependenciaId: string, otra: Tarea | undefined, detalle: string) =>
    otra && (
      <li
        key={dependenciaId}
        className="border-borde flex min-h-11 items-center gap-2 border-t py-1 first:border-t-0"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium">{otra.titulo}</span>
          <span className="text-secundario text-[13px] tabular-nums">{detalle}</span>
        </span>
        <Boton
          variante="fantasma"
          tamano="icono"
          aria-label={`Quitar la dependencia con «${otra.titulo}»`}
          disabled={pendiente}
          onClick={() => quitar(dependenciaId)}
        >
          <XIcon aria-hidden />
        </Boton>
      </li>
    );

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-secundario mb-1.5 text-[13px] leading-4 font-medium">
        Empieza después de
      </legend>
      {previas.length > 0 ? (
        <ul>
          {previas.map((d) => {
            const previa = porId.get(d.tareaPreviaId);
            return fila(
              d.id,
              previa,
              previa?.fechaFin ? `Termina el ${fechaCorta(previa.fechaFin, contexto.hoy)}` : '',
            );
          })}
        </ul>
      ) : (
        <p className="text-secundario text-sm">No depende de ninguna tarea.</p>
      )}
      {candidatas.length > 0 && (
        <div className="flex gap-2">
          <label htmlFor={`previa-${tarea.id}`} className="sr-only">
            Tarea que debe terminar antes
          </label>
          <Selector
            id={`previa-${tarea.id}`}
            value={nueva}
            onChange={(e) => setNueva(e.target.value)}
            className="min-w-0 flex-1"
          >
            <option value="">Elegir tarea…</option>
            {candidatas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.titulo}
              </option>
            ))}
          </Selector>
          <Boton onClick={enlazar} disabled={!nueva || pendiente}>
            Añadir
          </Boton>
        </div>
      )}
      {cronograma.avisoEnLinea}
      {siguientes.length > 0 && (
        <>
          <p className="text-secundario mt-2 text-[13px] leading-4 font-medium">Le siguen</p>
          <ul>
            {siguientes.map((d) => {
              const siguiente = porId.get(d.tareaSiguienteId);
              return fila(
                d.id,
                siguiente,
                siguiente?.fechaInicio
                  ? `Empieza el ${fechaCorta(siguiente.fechaInicio, contexto.hoy)}`
                  : '',
              );
            })}
          </ul>
        </>
      )}
    </fieldset>
  );
}
