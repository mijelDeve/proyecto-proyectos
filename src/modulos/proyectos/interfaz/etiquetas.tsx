import {
  CheckCircle2Icon,
  CircleDashedIcon,
  CircleIcon,
  DiamondIcon,
  LockIcon,
  type LucideProps,
} from 'lucide-react';
import type {
  EstadoDeProyecto,
  EstadoDeTarea,
  Prioridad,
  TipoDeProyecto,
  ColorDeProyecto,
} from '../dominio/valores';
import { cn } from '@/compartido/interfaz/utilidades';

export const ESTADO_DE_TAREA: Record<EstadoDeTarea, string> = {
  por_hacer: 'Por hacer',
  en_curso: 'En curso',
  bloqueada: 'Bloqueada',
  hecha: 'Hecha',
};

export const ESTADO_DE_PROYECTO: Record<EstadoDeProyecto, string> = {
  propuesta: 'Propuesta',
  activo: 'Activo',
  en_pausa: 'En pausa',
  terminado: 'Terminado',
  cancelado: 'Cancelado',
};

export const TIPO_DE_PROYECTO: Record<TipoDeProyecto, string> = {
  personal: 'Personal',
  freelance: 'Freelance',
};

export const PRIORIDAD: Record<Prioridad, string> = { baja: 'Baja', media: 'Media', alta: 'Alta' };

export const COLOR: Record<ColorDeProyecto, string> = {
  naranja: 'Naranja',
  aguamarina: 'Aguamarina',
  amarillo: 'Amarillo',
  rosa: 'Rosa',
  verde: 'Verde',
  violeta: 'Violeta',
  rojo: 'Rojo',
};

const COLOR_DE_ESTADO: Record<EstadoDeTarea, string> = {
  por_hacer: 'text-tenue',
  en_curso: 'text-acento',
  bloqueada: 'text-bloqueada',
  hecha: 'text-hecha',
};

/** Icono del estado de una tarea. Siempre acompañado de su etiqueta (visible o accesible). */
export function IconoDeEstado({
  estado,
  hito,
  className,
  ...props
}: { estado: EstadoDeTarea; hito?: boolean } & LucideProps) {
  const clase = cn('size-[18px] shrink-0', COLOR_DE_ESTADO[estado], className);
  if (estado === 'hecha') return <CheckCircle2Icon aria-hidden className={clase} {...props} />;
  if (estado === 'bloqueada') return <LockIcon aria-hidden className={clase} {...props} />;
  if (hito) return <DiamondIcon aria-hidden className={clase} {...props} />;
  if (estado === 'en_curso')
    return <CircleDashedIcon aria-hidden className={clase} strokeWidth={2.5} {...props} />;
  return <CircleIcon aria-hidden className={clase} {...props} />;
}
