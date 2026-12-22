import type { ReactNode } from 'react';
import { cn } from './utilidades';

/** Vacío o sin resultados: qué falta y cómo resolverlo. */
export function EstadoVacio({
  titulo,
  children,
  accion,
}: {
  titulo: string;
  children?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="rounded-panel border-borde-fuerte/60 flex flex-col items-start gap-3 border border-dashed px-5 py-8">
      <p className="font-semibold">{titulo}</p>
      {children && <div className="text-secundario max-w-prose text-sm">{children}</div>}
      {accion}
    </div>
  );
}

/** Bloque de carga con la forma del contenido. */
export function Esqueleto({ className }: { className?: string }) {
  return <div aria-hidden className={cn('rounded-control bg-hundida animate-pulse', className)} />;
}

export function EsqueletoDePagina({ filas = 6 }: { filas?: number }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Cargando…</span>
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-7 w-40" />
        <Esqueleto className="h-4 w-28" />
      </div>
      <div className="rounded-panel border-borde bg-superficie overflow-hidden border">
        {Array.from({ length: filas }, (_, i) => (
          <div
            key={i}
            className="border-borde flex items-start gap-3 border-t px-4 py-3 first:border-t-0"
          >
            <Esqueleto className="size-5 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Esqueleto className={cn('h-4', ['w-3/4', 'w-2/3', 'w-1/2', 'w-4/5'][i % 4])} />
              <Esqueleto className="h-3 w-32" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
