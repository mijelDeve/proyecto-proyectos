import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from './utilidades';

const CONTROL =
  'w-full rounded-control border border-borde-fuerte bg-superficie px-3 text-texto placeholder:text-tenue aria-invalid:border-atrasado disabled:opacity-60';

export function Entrada({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(CONTROL, 'min-h-11 lg:min-h-9', className)} {...props} />;
}

export function Selector({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(CONTROL, 'min-h-11 pr-8 lg:min-h-9', className)} {...props} />;
}

export function AreaDeTexto({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(CONTROL, 'min-h-24 py-2', className)} {...props} />;
}

type PropsDeCampo = {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  className?: string;
  /** Recibe el id y los atributos de accesibilidad del control. */
  children: (control: {
    id: string;
    'aria-invalid'?: true;
    'aria-describedby'?: string;
  }) => ReactNode;
};

/** Etiqueta, control y mensaje de error o ayuda, enlazados para los lectores de pantalla. */
export function Campo({ etiqueta, error, ayuda, className, children }: PropsDeCampo) {
  const id = useId();
  const idNota = `${id}-nota`;
  const nota = error ?? ayuda;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-secundario text-[13px] leading-4 font-medium">
        {etiqueta}
      </label>
      {children({
        id,
        ...(error && { 'aria-invalid': true as const }),
        ...(nota && { 'aria-describedby': idNota }),
      })}
      {nota && (
        <p
          id={idNota}
          className={cn('text-[13px] leading-[18px]', error ? 'text-atrasado' : 'text-tenue')}
        >
          {nota}
        </p>
      )}
    </div>
  );
}

type Opcion<T extends string> = { valor: T; etiqueta: string; icono?: ReactNode };

/** Grupo de opciones excluyentes con aspecto segmentado (radios nativos: funciona con teclado). */
export function Segmentado<T extends string>({
  nombre,
  etiqueta,
  opciones,
  valor,
  alCambiar,
}: {
  nombre: string;
  etiqueta: string;
  opciones: readonly Opcion<T>[];
  valor: T;
  alCambiar: (valor: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-secundario mb-1.5 text-[13px] leading-4 font-medium">
        {etiqueta}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {opciones.map((opcion) => (
          <label
            key={opcion.valor}
            className="rounded-control border-borde-fuerte bg-superficie has-checked:border-acento has-checked:bg-acento-suave has-checked:text-texto has-focus-visible:outline-acento relative inline-flex min-h-11 cursor-pointer items-center gap-1.5 border px-3 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 lg:min-h-9 [&_svg]:size-4"
          >
            <input
              type="radio"
              name={nombre}
              value={opcion.valor}
              checked={valor === opcion.valor}
              onChange={() => alCambiar(opcion.valor)}
              className="sr-only"
            />
            {opcion.icono}
            {opcion.etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
