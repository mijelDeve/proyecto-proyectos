import type { ReactNode } from 'react';

/** Título de la pantalla, subtítulo y acciones a la derecha. */
export function Cabecera({
  titulo,
  subtitulo,
  acciones,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  acciones?: ReactNode;
}) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] leading-7 font-semibold tracking-[-0.01em] text-balance lg:text-[26px] lg:leading-8">
          {titulo}
        </h1>
        {subtitulo && (
          <div className="text-secundario mt-0.5 text-sm tabular-nums">{subtitulo}</div>
        )}
      </div>
      {acciones && <div className="flex shrink-0 items-center gap-2">{acciones}</div>}
    </header>
  );
}

/** Título de una sección dentro de la pantalla. */
export function TituloDeSeccion({ children, accion }: { children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-8 items-end justify-between gap-2">
      <h2 className="text-secundario text-[13px] leading-4 font-semibold">{children}</h2>
      {accion}
    </div>
  );
}
