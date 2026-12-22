import { cn } from './utilidades';

/** Identifica un proyecto por su color. Siempre va junto a su nombre: el color nunca va solo. */
export function Punto({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2 shrink-0 rounded-full', className)}
      style={{ background: `var(--p-${color})` }}
    />
  );
}
