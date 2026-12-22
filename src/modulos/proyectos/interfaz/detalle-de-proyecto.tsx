'use client';

import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArchiveIcon,
  DiamondIcon,
  PencilIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Boton } from '@/compartido/interfaz/boton';
import { Cabecera, TituloDeSeccion } from '@/compartido/interfaz/cabecera';
import { EstadoVacio } from '@/compartido/interfaz/estados';
import { fechaConDia, rangoDeFechas, relativo } from '@/compartido/dominio/texto-de-fecha';
import { Punto } from '@/compartido/interfaz/punto';
import { cn } from '@/compartido/interfaz/utilidades';
import type { DetalleDeProyecto } from '../aplicacion/consultas';
import { BarraDeAvance } from './barra-de-avance';
import { ESTADO_DE_PROYECTO, PRIORIDAD, TIPO_DE_PROYECTO } from './etiquetas';
import { estaProgramada } from '../dominio/tarea';
import { FormularioDeProyecto, type OpcionDeCliente } from './formulario-de-proyecto';
import { VistaDeCronograma } from './cronograma/vista-de-cronograma';
import { ListaDeTareas } from './lista-de-tareas';

export type VistaDeProyecto = 'resumen' | 'tareas' | 'gantt';

const VISTAS: { valor: VistaDeProyecto; etiqueta: string }[] = [
  { valor: 'resumen', etiqueta: 'Resumen' },
  { valor: 'tareas', etiqueta: 'Tareas' },
  { valor: 'gantt', etiqueta: 'Gantt' },
];

/**
 * Detalle del proyecto: el alcance (nombre, cliente, estado, entrega y avance) queda fijo arriba
 * y las vistas cambian justo encima de su contenido.
 */
export function DetalleDelProyecto({
  detalle,
  cliente,
  clientes,
  vista,
  tareaInicial,
}: {
  detalle: DetalleDeProyecto;
  cliente: OpcionDeCliente | null;
  clientes: OpcionDeCliente[];
  vista: VistaDeProyecto;
  tareaInicial?: string;
}) {
  const { proyecto, hoy } = detalle;
  const [editando, setEditando] = useState(false);
  const limiteVencido =
    proyecto.fechaLimite !== null &&
    proyecto.fechaLimite < hoy &&
    !['terminado', 'cancelado'].includes(proyecto.estado);

  return (
    <div className="flex flex-col gap-4">
      {proyecto.archivadoEn && (
        <p
          role="status"
          className="rounded-panel border-borde bg-hundida flex items-center gap-2 border px-4 py-3 text-sm"
        >
          <ArchiveIcon aria-hidden className="size-4 shrink-0" />
          Proyecto archivado. Para cambiarlo, restáuralo desde «Editar».
        </p>
      )}
      <Cabecera
        titulo={proyecto.nombre}
        acciones={
          <Boton onClick={() => setEditando(true)}>
            <PencilIcon aria-hidden />
            Editar
          </Boton>
        }
      />
      <dl className="text-secundario flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <div className="text-texto flex items-center gap-1.5 font-medium">
          <dt className="sr-only">Tipo y cliente</dt>
          <Punto color={proyecto.color} />
          <dd>
            {TIPO_DE_PROYECTO[proyecto.tipo]}
            {cliente && (
              <>
                {' · '}
                <Link
                  href={`/clientes/${cliente.id}`}
                  className="underline-offset-2 hover:underline"
                >
                  {cliente.nombre}
                </Link>
              </>
            )}
          </dd>
        </div>
        <div className="flex gap-1">
          <dt>Estado:</dt>
          <dd className="text-texto font-medium">{ESTADO_DE_PROYECTO[proyecto.estado]}</dd>
        </div>
        <div className="flex gap-1">
          <dt>Prioridad:</dt>
          <dd>{PRIORIDAD[proyecto.prioridad]}</dd>
        </div>
        <div
          className={cn(
            'flex items-center gap-1 tabular-nums',
            limiteVencido && 'text-atrasado font-semibold',
          )}
        >
          {limiteVencido && <AlertCircleIcon aria-hidden className="size-4" />}
          <dt>Entrega:</dt>
          <dd>
            {proyecto.fechaLimite
              ? `${fechaConDia(proyecto.fechaLimite, hoy)} (${relativo(proyecto.fechaLimite, hoy)})`
              : 'sin fecha límite'}
          </dd>
        </div>
      </dl>
      <BarraDeAvance avance={detalle.avance} />

      <nav
        aria-label="Vistas del proyecto"
        className="border-borde -mx-4 flex gap-1 overflow-x-auto border-b px-4 lg:mx-0 lg:px-0"
      >
        {VISTAS.map((v) => (
          <Link
            key={v.valor}
            href={`/proyectos/${proyecto.id}${v.valor === 'resumen' ? '' : `?vista=${v.valor}`}`}
            aria-current={vista === v.valor ? 'page' : undefined}
            scroll={false}
            className="text-secundario hover:text-texto aria-[current=page]:border-acento aria-[current=page]:text-texto -mb-px flex min-h-11 items-center border-b-2 border-transparent px-2.5 text-sm font-medium whitespace-nowrap"
          >
            {v.etiqueta}
          </Link>
        ))}
      </nav>

      <div className="pt-2">
        {vista === 'gantt' ? (
          <VistaDeCronograma detalle={detalle} />
        ) : vista === 'tareas' ? (
          <ListaDeTareas detalle={detalle} tareaInicial={tareaInicial} />
        ) : (
          <Resumen detalle={detalle} />
        )}
      </div>

      <FormularioDeProyecto
        abierta={editando}
        alCambiar={setEditando}
        proyecto={proyecto}
        clientes={clientes}
      />
    </div>
  );
}

function Resumen({ detalle }: { detalle: DetalleDeProyecto }) {
  const { proyecto, grupos, hoy } = detalle;
  const tareas = grupos.flatMap((g) => g.tareas);
  const porId = new Map(tareas.map((t) => [t.id, t]));
  const hitos = tareas
    .filter(estaProgramada)
    .filter((t) => t.tipo === 'hito' && t.estado !== 'hecha')
    .sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
  const requierenAtencion = [...new Set([...detalle.atrasadas, ...detalle.fueraDePlazo])].map(
    (id) => porId.get(id)!,
  );
  const enlace = (id: string) => `/proyectos/${proyecto.id}?vista=tareas&tarea=${id}`;

  if (tareas.length === 0) {
    return (
      <EstadoVacio
        titulo="Aún no hay tareas"
        accion={
          <Boton comoHijo variante="principal">
            <Link href={`/proyectos/${proyecto.id}?vista=tareas`}>Ir a Tareas</Link>
          </Boton>
        }
      >
        Crea tareas e hitos para ver aquí el avance por fase y las próximas entregas.
      </EstadoVacio>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {requierenAtencion.length > 0 && (
        <section>
          <TituloDeSeccion>Requieren atención</TituloDeSeccion>
          <ul className="rounded-panel border-borde bg-superficie border">
            {requierenAtencion.map((t) => (
              <li key={t.id} className="border-borde border-t first:border-t-0">
                <Link
                  href={enlace(t.id)}
                  className="flex flex-col gap-0.5 px-4 py-3 lg:flex-row lg:items-center lg:gap-4 lg:py-2"
                >
                  <span className="truncate font-medium lg:flex-1">{t.titulo}</span>
                  <span className="flex flex-wrap gap-x-3 text-[13px] font-semibold">
                    {detalle.atrasadas.includes(t.id) && t.fechaFin && (
                      <span className="text-atrasado inline-flex items-center gap-1 tabular-nums">
                        <AlertCircleIcon aria-hidden className="size-4" />
                        Vencía {fechaConDia(t.fechaFin, hoy)}
                      </span>
                    )}
                    {detalle.fueraDePlazo.includes(t.id) && (
                      <span className="text-advertencia inline-flex items-center gap-1">
                        <AlertTriangleIcon aria-hidden className="size-4" />
                        Pasa la fecha límite
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <TituloDeSeccion>Próximos hitos</TituloDeSeccion>
        {hitos.length === 0 ? (
          <p className="text-secundario text-sm">No hay hitos pendientes.</p>
        ) : (
          <ul className="rounded-panel border-borde bg-superficie border">
            {hitos.map((h) => (
              <li key={h.id} className="border-borde border-t first:border-t-0">
                <Link href={enlace(h.id)} className="flex items-center gap-3 px-4 py-3 lg:py-2">
                  <DiamondIcon aria-hidden className="text-secundario size-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate font-medium">{h.titulo}</span>
                  <span
                    className={cn(
                      'shrink-0 text-[13px] tabular-nums',
                      h.fechaInicio < hoy ? 'text-atrasado font-semibold' : 'text-secundario',
                    )}
                  >
                    {fechaConDia(h.fechaInicio, hoy)} · {relativo(h.fechaInicio, hoy)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {detalle.fases.length > 0 && (
        <section>
          <TituloDeSeccion>Fases</TituloDeSeccion>
          <ul className="rounded-panel border-borde bg-superficie border">
            {grupos
              .filter((g) => g.fase)
              .map((g) => (
                <li
                  key={g.fase!.id}
                  className="border-borde flex flex-col gap-1.5 border-t px-4 py-3 first:border-t-0 lg:flex-row lg:items-center lg:gap-4 lg:py-2"
                >
                  <span className="min-w-0 truncate font-medium lg:flex-1">{g.fase!.nombre}</span>
                  <span className="text-secundario text-[13px] tabular-nums lg:w-40">
                    {g.rango ? rangoDeFechas(g.rango.inicio, g.rango.fin, hoy) : 'Sin tareas'}
                  </span>
                  <BarraDeAvance avance={g.avance} compacta className="lg:w-40" />
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  );
}
