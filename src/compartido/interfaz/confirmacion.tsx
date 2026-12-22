'use client';

import { AlertDialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { Boton } from './boton';

/** Pide confirmar una acción. El foco empieza en «Cancelar». */
export function Confirmacion({
  abierta,
  alCambiar,
  titulo,
  descripcion,
  accion,
  alConfirmar,
  children,
}: {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  titulo: string;
  descripcion: ReactNode;
  accion: string;
  alConfirmar: () => void;
  /** Detalle bajo la descripción (por ejemplo, una lista). */
  children?: ReactNode;
}) {
  return (
    <AlertDialog.Root open={abierta} onOpenChange={alCambiar}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="bg-velo data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-50" />
        <AlertDialog.Content className="rounded-panel border-borde bg-superficie shadow-flotante data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 border p-5 data-[state=open]:duration-150">
          <AlertDialog.Title className="text-lg font-semibold">{titulo}</AlertDialog.Title>
          <AlertDialog.Description className="text-secundario mt-1.5 text-sm">
            {descripcion}
          </AlertDialog.Description>
          {children}
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Boton>Cancelar</Boton>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Boton variante="principal" onClick={alConfirmar}>
                {accion}
              </Boton>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
