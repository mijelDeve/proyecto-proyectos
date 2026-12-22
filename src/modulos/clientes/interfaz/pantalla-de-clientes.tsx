'use client';

import { ChevronRightIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Boton } from '@/compartido/interfaz/boton';
import { Cabecera } from '@/compartido/interfaz/cabecera';
import { EstadoVacio } from '@/compartido/interfaz/estados';
import type { Cliente } from '../dominio/cliente';
import { FormularioDeCliente } from './formulario-de-cliente';

export function PantallaDeClientes({
  clientes,
  proyectosPorCliente,
  archivados,
  abrirNuevo,
}: {
  clientes: Cliente[];
  /** Cantidad de proyectos en marcha por cliente. */
  proyectosPorCliente: Record<string, number>;
  archivados: boolean;
  abrirNuevo: boolean;
}) {
  const [nuevo, setNuevo] = useState(abrirNuevo);
  return (
    <div className="flex flex-col gap-5">
      <Cabecera
        titulo="Clientes"
        acciones={
          <Boton variante="principal" onClick={() => setNuevo(true)}>
            <PlusIcon aria-hidden />
            Nuevo cliente
          </Boton>
        }
      />
      <nav aria-label="Mostrar" className="border-borde flex gap-1 border-b">
        {[
          { href: '/clientes', etiqueta: 'Activos', actual: !archivados },
          { href: '/clientes?archivados=1', etiqueta: 'Archivados', actual: archivados },
        ].map((v) => (
          <Link
            key={v.href}
            href={v.href}
            aria-current={v.actual ? 'page' : undefined}
            className="text-secundario hover:text-texto aria-[current=page]:border-acento aria-[current=page]:text-texto -mb-px flex min-h-11 items-center border-b-2 border-transparent px-2.5 text-sm font-medium"
          >
            {v.etiqueta}
          </Link>
        ))}
      </nav>

      {clientes.length === 0 ? (
        archivados ? (
          <EstadoVacio titulo="No hay clientes archivados" />
        ) : (
          <EstadoVacio
            titulo="Aún no tienes clientes"
            accion={
              <Boton variante="principal" onClick={() => setNuevo(true)}>
                <PlusIcon aria-hidden />
                Nuevo cliente
              </Boton>
            }
          >
            Los proyectos freelance necesitan un cliente. Guarda aquí su contacto y tus notas.
          </EstadoVacio>
        )
      ) : (
        <ul className="rounded-panel border-borde bg-superficie border">
          {clientes.map((c) => {
            const cantidad = proyectosPorCliente[c.id] ?? 0;
            return (
              <li key={c.id} className="border-borde border-t first:border-t-0">
                <Link
                  href={`/clientes/${c.id}`}
                  className="[@media(hover:hover)]:hover:bg-hundida/50 flex items-center gap-3 px-4 py-3 lg:py-2.5"
                >
                  <span className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-center lg:gap-4">
                    <span className="truncate font-medium lg:flex-1">{c.nombre}</span>
                    <span className="text-secundario truncate text-[13px] lg:w-64">
                      {c.correo ?? c.telefono ?? 'Sin contacto'}
                    </span>
                    <span className="text-secundario text-[13px] tabular-nums lg:w-40">
                      {cantidad === 0
                        ? 'Sin proyectos en marcha'
                        : cantidad === 1
                          ? '1 proyecto en marcha'
                          : `${cantidad} proyectos en marcha`}
                    </span>
                  </span>
                  <ChevronRightIcon aria-hidden className="text-tenue size-4 shrink-0" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <FormularioDeCliente abierta={nuevo} alCambiar={setNuevo} />
    </div>
  );
}
