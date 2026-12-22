'use client';

import { useState } from 'react';
import { rangoDeFechas } from '@/compartido/dominio/texto-de-fecha';
import { avisar, avisarConAccion, avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { Confirmacion } from '@/compartido/interfaz/confirmacion';
import type { ResultadoDeAccion } from '@/compartido/interfaz/resultado-de-accion';
import type { CambioDeFechas } from '../dominio/cascada';
import { deshacerFechas } from './acciones';

type Pendiente = {
  cambios: CambioDeFechas[];
  /** «más» si hay una tarea que la persona cambia a mano. */
  mas: boolean;
  resolver: (aceptar: boolean) => void;
};
/** Lo guardado: fechas cambiadas y, si se creó una dependencia, su id (para deshacerla). */
type Guardado = CambioDeFechas[] | { cambios: CambioDeFechas[]; dependenciaId: string };
type Plan = () => Promise<ResultadoDeAccion<CambioDeFechas[]>>;
type Guardar = () => Promise<ResultadoDeAccion<Guardado>>;

export type ResultadoDeCronograma =
  ResultadoDeAccion<CambioDeFechas[]> | { ok: false; cancelado: true };

const MOSTRAR = 6;

type Deshacible = { mensaje: string; cambios: CambioDeFechas[]; dependenciaId?: string };

async function deshacer({ cambios, dependenciaId }: Deshacible) {
  const r = await deshacerFechas(cambios, dependenciaId);
  if (r.ok) avisar('Cambio deshecho.');
  else avisarError(r.mensaje);
}

/**
 * Cambios de fechas y dependencias: primero calcula la cascada; si mueve otras tareas, dice
 * cuántas y cuáles antes de aplicar; después ofrece deshacer.
 */
export function useCronograma() {
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [enLinea, setEnLinea] = useState<Deshacible | null>(null);

  /**
   * Dentro de un panel modal, un aviso flotante no se puede pulsar ni alcanzar con el teclado:
   * ahí «Deshacer» se muestra en el propio panel.
   */
  const ofrecerDeshacer = (d: Deshacible, dentroDelPanel: boolean) => {
    if (dentroDelPanel) setEnLinea(d);
    else avisarConAccion(d.mensaje, 'Deshacer', () => void deshacer(d));
  };

  const confirmar = (cambios: CambioDeFechas[], mas: boolean) =>
    new Promise<boolean>((resolver) => setPendiente({ cambios, mas, resolver }));

  /**
   * @param propia La tarea que la persona cambia a mano (no cuenta como «otra»).
   * @param deshacerSiempre Ofrece deshacer aunque no haya cascada (al arrastrar en el Gantt).
   * @param dentroDelPanel El panel sigue abierto después: «Deshacer» va en él (ver `avisoEnLinea`).
   */
  async function aplicar(
    planear: Plan,
    guardar: Guardar,
    {
      propia,
      deshacerSiempre = false,
      dentroDelPanel = false,
    }: { propia?: string; deshacerSiempre?: boolean; dentroDelPanel?: boolean } = {},
  ): Promise<ResultadoDeCronograma> {
    const plan = await planear();
    if (!plan.ok) return plan;
    const otras = plan.valor.filter((c) => c.tareaId !== propia);
    if (otras.length > 0 && !(await confirmar(otras, propia !== undefined)))
      return { ok: false, cancelado: true };
    setEnLinea(null);
    const guardado = await guardar();
    if (!guardado.ok) return guardado;
    const { cambios: fechas, dependenciaId } = Array.isArray(guardado.valor)
      ? { cambios: guardado.valor, dependenciaId: undefined }
      : guardado.valor;
    const r = { ok: true as const, valor: fechas };
    const movidas = r.valor.filter((c) => c.tareaId !== propia).length;
    const mas = propia !== undefined ? ' más' : '';
    if (movidas > 0) {
      ofrecerDeshacer(
        {
          cambios: r.valor,
          mensaje:
            movidas === 1 ? `Se movió 1 tarea${mas}.` : `Se movieron ${movidas} tareas${mas}.`,
          // Deshacer una dependencia nueva también la quita
          dependenciaId,
        },
        dentroDelPanel,
      );
    } else if (deshacerSiempre && r.valor.length > 0) {
      ofrecerDeshacer({ cambios: r.valor, mensaje: 'Fechas cambiadas.' }, dentroDelPanel);
    }
    return r;
  }

  const cerrar = (aceptar: boolean) => {
    pendiente?.resolver(aceptar);
    setPendiente(null);
  };

  const cambios = pendiente?.cambios ?? [];
  const dialogo = (
    <Confirmacion
      abierta={pendiente !== null}
      alCambiar={(abierta) => !abierta && cerrar(false)}
      titulo={
        cambios.length === 1
          ? `Se moverá 1 tarea${pendiente?.mas ? ' más' : ''}`
          : `Se moverán ${cambios.length} tareas${pendiente?.mas ? ' más' : ''}`
      }
      descripcion="Empezarían antes de que termine la tarea de la que dependen. Se desplazan conservando su duración y después podrás deshacerlo."
      accion="Mover"
      alConfirmar={() => cerrar(true)}
    >
      <ul className="mt-3 flex flex-col gap-1.5 text-sm">
        {cambios.slice(0, MOSTRAR).map((c) => (
          <li key={c.tareaId} className="flex flex-col">
            <span className="truncate font-medium">{c.titulo}</span>
            <span className="text-secundario tabular-nums">
              {rangoDeFechas(c.antes.inicio, c.antes.fin)} →{' '}
              {rangoDeFechas(c.despues.inicio, c.despues.fin)}
            </span>
          </li>
        ))}
        {cambios.length > MOSTRAR && (
          <li className="text-secundario">y {cambios.length - MOSTRAR} más</li>
        )}
      </ul>
    </Confirmacion>
  );

  const avisoEnLinea = enLinea && (
    <div
      role="status"
      className="bg-acento-suave rounded-control flex items-center gap-3 px-3 py-2 text-sm"
    >
      <span className="min-w-0 flex-1">{enLinea.mensaje}</span>
      <Boton
        onClick={() => {
          setEnLinea(null);
          void deshacer(enLinea);
        }}
      >
        Deshacer
      </Boton>
    </div>
  );

  return { aplicar, dialogo, avisoEnLinea };
}

/** Muestra el error de un cambio de cronograma (si no fue cancelado por la persona). */
export function avisarSiFallo(r: ResultadoDeCronograma) {
  if (!r.ok && !('cancelado' in r)) avisarError(r.mensaje);
}
