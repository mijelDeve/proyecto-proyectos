'use client';

import { MoreHorizontalIcon } from 'lucide-react';
import { DropdownMenu } from 'radix-ui';

export type AccionDeMenu = { etiqueta: string; alElegir: () => void; deshabilitada?: boolean };

/** Menú «Más acciones» de una fila: alternativa con teclado a mover y editar. */
export function MenuDeAcciones({
  etiqueta,
  acciones,
}: {
  etiqueta: string;
  acciones: AccionDeMenu[];
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={etiqueta}
        className="text-secundario [@media(hover:hover)]:hover:bg-hundida -my-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full lg:size-9"
      >
        <MoreHorizontalIcon aria-hidden className="size-5" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="rounded-panel border-borde bg-superficie shadow-flotante z-50 min-w-44 origin-(--radix-dropdown-menu-content-transform-origin) border p-1"
        >
          {acciones.map((accion) => (
            <DropdownMenu.Item
              key={accion.etiqueta}
              disabled={accion.deshabilitada}
              onSelect={accion.alElegir}
              className="rounded-control data-highlighted:bg-hundida flex min-h-11 cursor-default items-center px-2.5 text-sm outline-none data-disabled:opacity-40 lg:min-h-9"
            >
              {accion.etiqueta}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
