'use client';

import { toast } from 'sonner';

export const avisar = (mensaje: string) => toast(mensaje);

/** Un error al guardar se queda visible hasta que la persona lo cierra. */
export const avisarError = (mensaje: string) =>
  toast.error(mensaje, { duration: Infinity, closeButton: true });
