'use client';

import { AlertCircleIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { Boton } from '@/compartido/interfaz/boton';
import { Cabecera } from '@/compartido/interfaz/cabecera';
import { Selector } from '@/compartido/interfaz/campos';
import { EstadoVacio } from '@/compartido/interfaz/estados';
import { fechaCorta, relativo } from '@/compartido/dominio/texto-de-fecha';
import { Punto } from '@/compartido/interfaz/punto';
import { cn } from '@/compartido/interfaz/utilidades';
import type { ResumenDeProyecto } from '../aplicacion/consultas';
import { ESTADOS_DE_PROYECTO, TIPOS_DE_PROYECTO } from '../dominio/valores';
import { BarraDeAvance } from './barra-de-avance';
import { ESTADO_DE_PROYECTO, TIPO_DE_PROYECTO } from './etiquetas';
import { FormularioDeProyecto, type OpcionDeCliente } from './formulario-de-proyecto';

export type FiltrosDeProyectos = {
  estado: string;
  tipo: string;
  cliente: string;
  archivados: boolean;
};

export function PantallaDeProyectos({
  proyectos,
  clientes,
  filtros,
  hoy,
  hayProyectos,
  abrirNuevo,
}: {
  proyectos: ResumenDeProyecto[];
  clientes: OpcionDeCliente[];
  filtros: FiltrosDeProyectos;
  hoy: FechaLocal;
  /** ¿Existe algún proyecto, aunque los filtros no muestren ninguno? */
  hayProyectos: boolean;
  abrirNuevo: boolean;
}) {
  const [nuevo, setNuevo] = useState(abrirNuevo);
  const router = useRouter();
  const ruta = usePathname();
  const parametros = useSearchParams();
  const nombreDeCliente = new Map(clientes.map((c) => [c.id, c.nombre]));
  const filtrado =
    filtros.estado !== 'en_marcha' ||
    filtros.tipo !== '' ||
    filtros.cliente !== '' ||
    filtros.archivados;

  function filtrar(clave: string, valor: string) {
    const nuevos = new URLSearchParams(parametros);
    if (valor === '' || (clave === 'estado' && valor === 'en_marcha')) nuevos.delete(clave);
    else nuevos.set(clave, valor);
    nuevos.delete('nuevo');
    router.replace(`${ruta}${nuevos.size ? `?${nuevos}` : ''}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-5">
      <Cabecera
        titulo="Proyectos"
        acciones={
          <Boton variante="principal" onClick={() => setNuevo(true)}>
            <PlusIcon aria-hidden />
            Nuevo proyecto
          </Boton>
        }
      />

      {hayProyectos && (
        <div
          role="group"
          aria-label="Filtros"
          className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        >
          <label className="sr-only" htmlFor="filtro-estado">
            Estado
          </label>
          <Selector
            id="filtro-estado"
            value={filtros.estado}
            onChange={(e) => filtrar('estado', e.target.value)}
            className="sm:w-44"
          >
            <option value="en_marcha">En marcha</option>
            {ESTADOS_DE_PROYECTO.map((e) => (
              <option key={e} value={e}>
                {ESTADO_DE_PROYECTO[e]}
              </option>
            ))}
            <option value="todos">Todos los estados</option>
          </Selector>
          <label className="sr-only" htmlFor="filtro-tipo">
            Tipo
          </label>
          <Selector
            id="filtro-tipo"
            value={filtros.tipo}
            onChange={(e) => filtrar('tipo', e.target.value)}
            className="sm:w-40"
          >
            <option value="">Ambos tipos</option>
            {TIPOS_DE_PROYECTO.map((t) => (
              <option key={t} value={t}>
                {TIPO_DE_PROYECTO[t]}
              </option>
            ))}
          </Selector>
          {clientes.length > 0 && (
            <>
              <label className="sr-only" htmlFor="filtro-cliente">
                Cliente
              </label>
              <Selector
                id="filtro-cliente"
                value={filtros.cliente}
                onChange={(e) => filtrar('cliente', e.target.value)}
                className="col-span-2 sm:w-48"
              >
                <option value="">Todos los clientes</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </Selector>
            </>
          )}
          <label className="text-secundario flex min-h-11 items-center gap-2 px-1 text-sm lg:min-h-9">
            <input
              type="checkbox"
              checked={filtros.archivados}
              onChange={(e) => filtrar('archivados', e.target.checked ? '1' : '')}
              className="size-4 accent-(--acento)"
            />
            Archivados
          </label>
        </div>
      )}

      {proyectos.length === 0 ? (
        hayProyectos && filtrado ? (
          <EstadoVacio
            titulo="Ningún proyecto con estos filtros"
            accion={
              <Boton comoHijo>
                <Link href="/proyectos">Quitar filtros</Link>
              </Boton>
            }
          />
        ) : (
          <EstadoVacio
            titulo="Aún no tienes proyectos"
            accion={
              <Boton variante="principal" onClick={() => setNuevo(true)}>
                <PlusIcon aria-hidden />
                Nuevo proyecto
              </Boton>
            }
          >
            Crea tu primer proyecto: solo hace falta el nombre.
          </EstadoVacio>
        )
      ) : (
        <ListaDeProyectos proyectos={proyectos} nombreDeCliente={nombreDeCliente} hoy={hoy} />
      )}

      <FormularioDeProyecto abierta={nuevo} alCambiar={setNuevo} clientes={clientes} />
    </div>
  );
}

/** Filas de proyectos (también en la ficha del cliente). */
export function ListaDeProyectos({
  proyectos,
  nombreDeCliente = new Map(),
  hoy,
}: {
  proyectos: ResumenDeProyecto[];
  nombreDeCliente?: Map<string, string>;
  hoy: FechaLocal;
}) {
  return (
    <ul className="rounded-panel border-borde bg-superficie border">
      {proyectos.map(({ proyecto, avance, tareasAtrasadas }) => {
        const vencido =
          proyecto.fechaLimite !== null &&
          proyecto.fechaLimite < hoy &&
          !['terminado', 'cancelado'].includes(proyecto.estado);
        const cliente = proyecto.clienteId ? nombreDeCliente.get(proyecto.clienteId) : undefined;
        return (
          <li key={proyecto.id} className="border-borde border-t first:border-t-0">
            <Link
              href={`/proyectos/${proyecto.id}`}
              className="[@media(hover:hover)]:hover:bg-hundida/50 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_120px_200px_150px] lg:py-2.5"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Punto color={proyecto.color} />
                <span className="line-clamp-2 font-medium break-words lg:truncate">
                  {proyecto.nombre}
                </span>
                {cliente && (
                  <span className="text-secundario hidden truncate text-[13px] sm:inline">
                    · {cliente}
                  </span>
                )}
              </span>
              <span className="text-secundario text-right text-[13px] lg:text-left">
                {ESTADO_DE_PROYECTO[proyecto.estado]}
              </span>
              <BarraDeAvance avance={avance} compacta />
              <span
                className={cn(
                  'flex items-center justify-end gap-1 text-[13px] tabular-nums lg:justify-start',
                  vencido ? 'text-atrasado font-semibold' : 'text-secundario',
                )}
              >
                {vencido && <AlertCircleIcon aria-hidden className="size-4" />}
                {proyecto.fechaLimite
                  ? `${fechaCorta(proyecto.fechaLimite, hoy)} · ${relativo(proyecto.fechaLimite, hoy)}`
                  : 'Sin fecha límite'}
              </span>
              {tareasAtrasadas > 0 && (
                <span className="text-atrasado col-span-full flex items-center gap-1 text-[13px] font-semibold lg:col-span-1 lg:col-start-1">
                  <AlertCircleIcon aria-hidden className="size-4" />
                  {tareasAtrasadas === 1
                    ? '1 tarea atrasada'
                    : `${tareasAtrasadas} tareas atrasadas`}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
