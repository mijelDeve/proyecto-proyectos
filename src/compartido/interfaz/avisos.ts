'use client';

import { toast } from 'sonner';

export const avisar = (mensaje: string) => toast(mensaje);

/** Un error al guardar se queda visible hasta que la persona lo cierra. */
export const avisarError = (mensaje: string) =>
  toast.error(mensaje, { duration: Infinity, closeButton: true });

/** Aviso con una acción, por ejemplo «Deshacer». Dura más para dar tiempo a usarla. */
export const avisarConAccion = (mensaje: string, etiqueta: string, alPulsar: () => void) =>
  toast(mensaje, { duration: 10_000, action: { label: etiqueta, onClick: alPulsar } });
