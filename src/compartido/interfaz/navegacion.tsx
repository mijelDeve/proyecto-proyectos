'use client';

import { CalendarRangeIcon, FolderIcon, SunIcon, UsersIcon, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Punto } from './punto';
import { SelectorSistemas } from './selector-de-sistemas';
import { cn } from './utilidades';

const DESTINOS: { href: string; etiqueta: string; icono: LucideIcon }[] = [
  { href: '/', etiqueta: 'Hoy', icono: SunIcon },
  { href: '/proyectos', etiqueta: 'Proyectos', icono: FolderIcon },
  { href: '/linea-de-tiempo', etiqueta: 'Línea de tiempo', icono: CalendarRangeIcon },
  { href: '/clientes', etiqueta: 'Clientes', icono: UsersIcon },
];

const esActual = (ruta: string, href: string) =>
  href === '/' ? ruta === '/' : ruta === href || ruta.startsWith(`${href}/`);

export type ProyectoDeNavegacion = { id: string; nombre: string; color: string };

/** Barra lateral en escritorio (con los proyectos en marcha) y barra inferior en el móvil. */
export function Navegacion({ proyectos }: { proyectos: ProyectoDeNavegacion[] }) {
  const ruta = usePathname();
  return (
    <>
      <aside className="border-borde bg-superficie sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col gap-6 overflow-y-auto border-r px-3 py-5 lg:flex">
        <div className="flex items-center justify-between pl-2">
          <Link href="/" className="text-base font-semibold">
            Proyectos
          </Link>
          <SelectorSistemas className="-my-2" />
        </div>
        <nav aria-label="Principal" className="flex flex-col gap-0.5">
          {DESTINOS.map(({ href, etiqueta, icono: Icono }) => (
            <Link
              key={href}
              href={href}
              aria-current={esActual(ruta, href) ? 'page' : undefined}
              className="rounded-control text-secundario hover:text-texto aria-[current=page]:bg-acento-suave aria-[current=page]:text-texto [@media(hover:hover)]:hover:bg-hundida flex min-h-9 items-center gap-2.5 px-2 font-medium"
            >
              <Icono className="size-[18px]" aria-hidden />
              {etiqueta}
            </Link>
          ))}
        </nav>
        {proyectos.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-tenue px-2 text-[13px]">En marcha</p>
            <nav aria-label="Proyectos en marcha" className="flex flex-col gap-0.5">
              {proyectos.map((p) => (
                <Link
                  key={p.id}
                  href={`/proyectos/${p.id}`}
                  aria-current={ruta.startsWith(`/proyectos/${p.id}`) ? 'page' : undefined}
                  className="rounded-control text-secundario hover:text-texto aria-[current=page]:bg-acento-suave aria-[current=page]:text-texto [@media(hover:hover)]:hover:bg-hundida flex min-h-9 items-center gap-2.5 px-2"
                >
                  <Punto color={p.color} />
                  <span className="truncate">{p.nombre}</span>
                </Link>
              ))}
            </nav>
          </div>
        )}
      </aside>

      <nav
        aria-label="Principal"
        className="border-borde bg-superficie fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {DESTINOS.map(({ href, etiqueta, icono: Icono }) => (
          <Link
            key={href}
            href={href}
            aria-current={esActual(ruta, href) ? 'page' : undefined}
            className={cn(
              'text-tenue aria-[current=page]:text-acento flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] leading-[14px] font-medium',
            )}
          >
            <Icono className="size-5" aria-hidden />
            {etiqueta}
          </Link>
        ))}
      </nav>
    </>
  );
}
