'use client';

import { useId, useState, type ToggleEvent } from 'react';
import { cn } from './utilidades';

/** Servidor donde están publicados los sistemas (la misma dirección que usa el panel del homelab). */
const HOMELAB = 'http://100.80.36.107';

/** Mismos sistemas propios que el panel del homelab. Si cambias uno, cámbialo también en las demás apps. */
const SISTEMAS = [
  {
    codigo: 'tareas',
    nombre: 'Mis Tareas',
    puerto: 3300,
    color: '#2563eb',
    trazo: 'M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9',
  },
  {
    codigo: 'notas',
    nombre: 'Notas',
    puerto: 3700,
    color: '#b45309',
    trazo: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5',
  },
  {
    codigo: 'proyectos',
    nombre: 'Proyectos',
    puerto: 3500,
    color: '#7c3aed',
    trazo:
      'M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18',
  },
  {
    codigo: 'tarjetas',
    nombre: 'Tarjetas',
    puerto: 3800,
    color: '#be185d',
    trazo:
      'M8 7h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM3 15V6a2 2 0 0 1 2-2h11',
  },
  {
    codigo: 'fittrack',
    nombre: 'FitTrack',
    puerto: 3200,
    color: '#5b3df5',
    trazo: 'M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11',
  },
  {
    codigo: 'finanzas',
    nombre: 'Finanzas',
    puerto: 3400,
    color: '#15803d',
    trazo: 'M4 6h15a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12v3M17 13h.01',
  },
  {
    codigo: 'seguridad',
    nombre: 'Seguridad',
    puerto: 5190,
    color: '#0f766e',
    trazo: 'M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6zM9 12l2 2 4-4',
  },
  {
    codigo: 'pedidos',
    nombre: 'Pedidos',
    puerto: 3100,
    color: '#c2410c',
    trazo: 'M3 4h2l2.5 11h10.5l2-8H6M9 20h.01M17 20h.01',
  },
  {
    codigo: 'homelab',
    nombre: 'Homelab',
    puerto: 3000,
    color: '#475569',
    trazo: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-7h6v7',
  },
];

/** Sistema en el que vive esta copia del menú: se muestra marcado. */
const ACTUAL = 'proyectos';

const ANCHO = 288;
const MARGEN = 8;

/** Coloca el panel junto al botón, hacia el lado con espacio y sin salirse de la pantalla. */
function colocar(boton: Element, panel: HTMLElement) {
  const r = boton.getBoundingClientRect();
  const max = document.documentElement.clientWidth - ANCHO - MARGEN;
  panel.style.left = `${Math.max(MARGEN, Math.min(r.right - ANCHO, max))}px`;
  const arriba = r.top > window.innerHeight / 2;
  panel.style.top = arriba ? 'auto' : `${r.bottom + MARGEN}px`;
  panel.style.bottom = arriba ? `${window.innerHeight - r.top + MARGEN}px` : 'auto';
}

/** Botón discreto que abre un menú para saltar a otro sistema sin pasar por el homelab. */
export function SelectorSistemas({ className }: { className?: string }) {
  const id = useId();
  const [abierto, setAbierto] = useState(false);

  function alAbrir(e: ToggleEvent<HTMLDivElement>) {
    setAbierto(e.newState === 'open');
    const boton = document.querySelector(`[popovertarget='${id}']`);
    if (e.newState === 'open' && boton) colocar(boton, e.currentTarget);
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label="Cambiar de sistema"
        title="Cambiar de sistema"
        className={cn(
          'rounded-control text-secundario [@media(hover:hover)]:hover:bg-hundida inline-flex size-10 shrink-0 items-center justify-center',
          className,
        )}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="size-5" aria-hidden>
          {[5, 12, 19].flatMap((y) =>
            [5, 12, 19].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={2} />),
          )}
        </svg>
      </button>
      <div
        id={id}
        popover="auto"
        // Solo abierto: cerrado no debe contar como un diálogo presente en la página
        role={abierto ? 'dialog' : undefined}
        aria-label="Cambiar de sistema"
        onBeforeToggle={alAbrir}
        style={{ width: ANCHO }}
        className="rounded-hoja border-borde bg-superficie text-texto shadow-flotante fixed inset-auto m-0 border p-2"
      >
        <ul className="grid grid-cols-3 gap-1">
          {SISTEMAS.map((s) => (
            <li key={s.codigo}>
              <a
                href={`${HOMELAB}:${s.puerto}`}
                aria-current={s.codigo === ACTUAL ? 'page' : undefined}
                className="[@media(hover:hover)]:hover:bg-hundida aria-[current=page]:bg-hundida flex flex-col items-center gap-1.5 rounded-xl px-1 py-3 text-xs font-medium"
              >
                <span
                  className="flex size-10 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: s.color }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-5"
                    aria-hidden
                  >
                    <path d={s.trazo} />
                  </svg>
                </span>
                {s.nombre}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
