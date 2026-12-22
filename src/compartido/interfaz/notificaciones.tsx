'use client';

import { Toaster } from 'sonner';

/** Avisos breves. Los errores al guardar no se cierran solos (ver `avisarError`). */
export function Notificaciones() {
  return (
    <Toaster
      position="top-center"
      theme="system"
      toastOptions={{
        style: {
          background: 'var(--superficie)',
          color: 'var(--texto)',
          border: '1px solid var(--borde)',
          boxShadow: 'var(--sombra-flotante)',
          fontFamily: 'inherit',
        },
      }}
    />
  );
}
