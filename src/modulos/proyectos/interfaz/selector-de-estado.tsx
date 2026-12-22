'use client';

import { DropdownMenu } from 'radix-ui';
import { useState, useTransition } from 'react';
import { avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { Campo, Entrada } from '@/compartido/interfaz/campos';
import { Hoja } from '@/compartido/interfaz/hoja';
import type { Tarea } from '../dominio/tarea';
import { ESTADOS_DE_TAREA, type EstadoDeTarea } from '../dominio/valores';
import { editarTarea } from './acciones';
import { ESTADO_DE_TAREA, IconoDeEstado } from './etiquetas';

/**
 * Cambia el estado desde la fila. Sin animación: es una acción frecuente.
 * Reabrir una tarea hecha pide el nuevo avance.
 */
export function SelectorDeEstado({ tarea }: { tarea: Tarea }) {
  const [pendiente, iniciar] = useTransition();
  const [estadoVisible, setEstadoVisible] = useState<EstadoDeTarea | null>(null);
  const [reabrirA, setReabrirA] = useState<EstadoDeTarea | null>(null);
  const [avance, setAvance] = useState('');
  const [error, setError] = useState<string>();
  const estado = (pendiente && estadoVisible) || tarea.estado;
  const esHito = tarea.tipo === 'hito';

  function cambiar(nuevo: EstadoDeTarea, avanceNuevo?: number) {
    setEstadoVisible(nuevo);
    iniciar(async () => {
      const r = await editarTarea(tarea.id, {
        estado: nuevo,
        ...(avanceNuevo !== undefined && { avance: avanceNuevo }),
      });
      if (!r.ok) {
        if (reabrirA) setError(r.campos?.avance ?? r.mensaje);
        else avisarError(r.mensaje);
        return;
      }
      setReabrirA(null);
    });
  }

  function elegir(nuevo: EstadoDeTarea) {
    if (nuevo === tarea.estado) return;
    // Un hito no tiene avance parcial: reabrirlo lo deja en 0
    if (tarea.estado === 'hecha' && !esHito) {
      setAvance('');
      setError(undefined);
      setReabrirA(nuevo);
      return;
    }
    cambiar(nuevo, tarea.estado === 'hecha' ? 0 : undefined);
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          aria-label={`Estado de «${tarea.titulo}»: ${ESTADO_DE_TAREA[estado]}. Cambiar`}
          className="[@media(hover:hover)]:hover:bg-hundida -m-2.5 inline-flex size-11 shrink-0 items-center justify-center rounded-full"
        >
          <IconoDeEstado estado={estado} hito={esHito} />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={4}
            className="rounded-panel border-borde bg-superficie shadow-flotante z-50 min-w-44 border p-1"
          >
            <DropdownMenu.RadioGroup
              value={estado}
              onValueChange={(v) => elegir(v as EstadoDeTarea)}
            >
              {ESTADOS_DE_TAREA.map((opcion) => (
                <DropdownMenu.RadioItem
                  key={opcion}
                  value={opcion}
                  className="rounded-control data-highlighted:bg-hundida flex min-h-11 cursor-default items-center gap-2.5 px-2.5 text-sm outline-none data-[state=checked]:font-semibold lg:min-h-9"
                >
                  <IconoDeEstado estado={opcion} hito={esHito} />
                  {ESTADO_DE_TAREA[opcion]}
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Hoja
        abierta={reabrirA !== null}
        alCambiar={(abierta) => !abierta && setReabrirA(null)}
        titulo="Reabrir tarea"
        descripcion={`«${tarea.titulo}» pasa a ${reabrirA ? ESTADO_DE_TAREA[reabrirA].toLowerCase() : ''}. ¿Cuánto avance tiene?`}
        pie={
          <>
            <Boton
              variante="principal"
              disabled={pendiente}
              onClick={() => reabrirA && cambiar(reabrirA, Number(avance))}
              type="submit"
              form={`reabrir-${tarea.id}`}
            >
              Reabrir
            </Boton>
            <Boton onClick={() => setReabrirA(null)}>Cancelar</Boton>
          </>
        }
      >
        <form
          id={`reabrir-${tarea.id}`}
          onSubmit={(e) => {
            e.preventDefault();
            if (reabrirA) cambiar(reabrirA, Number(avance));
          }}
        >
          <Campo etiqueta="Avance (%)" error={error} ayuda="De 0 a 99.">
            {(control) => (
              <Entrada
                {...control}
                data-enfoque
                inputMode="numeric"
                pattern="[0-9]*"
                value={avance}
                onChange={(e) => setAvance(e.target.value.replace(/\D/g, '').slice(0, 2))}
                className="max-w-32 tabular-nums"
              />
            )}
          </Campo>
        </form>
      </Hoja>
    </>
  );
}
