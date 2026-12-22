import { cn } from '@/compartido/interfaz/utilidades';

/** Avance de 0 a 100 con su cifra; `null` se muestra como «Sin tareas». */
export function BarraDeAvance({
  avance,
  className,
  compacta,
}: {
  avance: number | null;
  className?: string;
  compacta?: boolean;
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div
        role="progressbar"
        aria-label="Avance"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={avance ?? 0}
        className={cn(
          'rounded-barra bg-hundida h-1.5 flex-1 overflow-hidden',
          compacta ? 'max-w-20' : 'max-w-60',
        )}
      >
        <div className="rounded-barra bg-acento h-full" style={{ width: `${avance ?? 0}%` }} />
      </div>
      <span className="text-secundario shrink-0 text-[13px] tabular-nums">
        {avance === null ? 'Sin tareas' : `${avance} %`}
      </span>
    </div>
  );
}
