'use client';

import { AlertCircleIcon, DiamondIcon, FlagIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { avisar } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { Cabecera, TituloDeSeccion } from '@/compartido/interfaz/cabecera';
import { Campo, Entrada, Selector } from '@/compartido/interfaz/campos';
import { EstadoVacio } from '@/compartido/interfaz/estados';
import { fechaConDia, fechaLarga, relativo } from '@/compartido/dominio/texto-de-fecha';
import { Hoja } from '@/compartido/interfaz/hoja';
import { Punto } from '@/compartido/interfaz/punto';
import { cn } from '@/compartido/interfaz/utilidades';
import type { PanelDeHoy } from '../aplicacion/consultas';
import { crearTarea } from './acciones';
import { FilaDeTarea } from './fila-de-tarea';

export type ProyectoParaTareas = { id: string; nombre: string; color: string };

export function PantallaDeHoy({
  panel,
  proyectos,
}: {
  panel: PanelDeHoy;
  proyectos: ProyectoParaTareas[];
}) {
  const router = useRouter();
  const [creando, setCreando] = useState(false);
  const { hoy, tareas, entregas } = panel;

  return (
    <div className="flex flex-col gap-8">
      <Cabecera
        titulo="Hoy"
        subtitulo={fechaLarga(hoy)}
        acciones={
          proyectos.length > 0 && (
            <Boton variante="principal" onClick={() => setCreando(true)}>
              <PlusIcon aria-hidden />
              Nueva tarea
            </Boton>
          )
        }
      />

      {proyectos.length === 0 ? (
        <EstadoVacio
          titulo="Aún no tienes proyectos en marcha"
          accion={
            <Boton comoHijo variante="principal">
              <Link href="/proyectos?nuevo=1">Crear un proyecto</Link>
            </Boton>
          }
        >
          Aquí verás lo que te toca cada día y lo que entregas pronto.
        </EstadoVacio>
      ) : (
        <>
          <section aria-labelledby="titulo-ahora">
            <TituloDeSeccion>
              <span id="titulo-ahora">En curso y atrasadas</span>
            </TituloDeSeccion>
            {tareas.length === 0 ? (
              <p className="rounded-panel border-borde-fuerte/60 text-secundario border border-dashed px-4 py-3 text-sm">
                Nada pendiente para hoy.
              </p>
            ) : (
              <ul className="rounded-panel border-borde bg-superficie border">
                {tareas.map(({ tarea, proyecto, atrasada }) => (
                  <FilaDeTarea
                    key={tarea.id}
                    tarea={tarea}
                    hoy={hoy}
                    atrasada={atrasada}
                    proyecto={proyecto}
                    alAbrir={() =>
                      router.push(`/proyectos/${proyecto.id}?vista=tareas&tarea=${tarea.id}`)
                    }
                  />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="titulo-entregas">
            <TituloDeSeccion>
              <span id="titulo-entregas">Próximas entregas</span>
            </TituloDeSeccion>
            {entregas.length === 0 ? (
              <p className="rounded-panel border-borde-fuerte/60 text-secundario border border-dashed px-4 py-3 text-sm">
                Sin entregas en los próximos 14 días.
              </p>
            ) : (
              <ul className="rounded-panel border-borde bg-superficie border">
                {entregas.map((entrega) => {
                  const vencida = entrega.fecha < hoy;
                  const href =
                    entrega.tipo === 'hito'
                      ? `/proyectos/${entrega.proyecto.id}?vista=tareas&tarea=${entrega.tarea.id}`
                      : `/proyectos/${entrega.proyecto.id}`;
                  return (
                    <li
                      key={
                        entrega.tipo === 'hito' ? entrega.tarea.id : `limite-${entrega.proyecto.id}`
                      }
                      className="border-borde border-t first:border-t-0"
                    >
                      <Link
                        href={href}
                        className="flex items-start gap-3 px-4 py-3 lg:items-center lg:py-2"
                      >
                        {entrega.tipo === 'hito' ? (
                          <DiamondIcon
                            aria-label="Hito"
                            className="text-secundario mt-0.5 size-[18px] shrink-0 lg:mt-0"
                          />
                        ) : (
                          <FlagIcon
                            aria-label="Fecha límite del proyecto"
                            className="text-secundario mt-0.5 size-[18px] shrink-0 lg:mt-0"
                          />
                        )}
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5 lg:flex-row lg:items-center lg:gap-4">
                          <span className="truncate font-medium lg:flex-1">
                            {entrega.tipo === 'hito'
                              ? entrega.tarea.titulo
                              : 'Fecha límite del proyecto'}
                          </span>
                          <span className="text-secundario flex flex-wrap items-center gap-x-3 text-[13px]">
                            <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 lg:w-44">
                              <Punto color={entrega.proyecto.color} />
                              <span className="truncate">{entrega.proyecto.nombre}</span>
                            </span>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 tabular-nums lg:w-44',
                                vencida && 'text-atrasado font-semibold',
                              )}
                            >
                              {vencida && <AlertCircleIcon aria-hidden className="size-4" />}
                              {fechaConDia(entrega.fecha, hoy)} · {relativo(entrega.fecha, hoy)}
                            </span>
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <TareaRapida abierta={creando} alCambiar={setCreando} proyectos={proyectos} />
    </div>
  );
}

/** Desde «Hoy»: título y proyecto. Empieza y termina hoy. */
function TareaRapida({
  abierta,
  alCambiar,
  proyectos,
}: {
  abierta: boolean;
  alCambiar: (a: boolean) => void;
  proyectos: ProyectoParaTareas[];
}) {
  return (
    <Hoja
      abierta={abierta}
      alCambiar={alCambiar}
      titulo="Nueva tarea"
      descripcion="Empieza y termina hoy. Puedes cambiarlo después."
      pie={
        <>
          <Boton variante="principal" type="submit" form="tarea-rapida">
            Crear tarea
          </Boton>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
        </>
      }
    >
      {abierta && (
        <ContenidoDeTareaRapida proyectos={proyectos} alGuardar={() => alCambiar(false)} />
      )}
    </Hoja>
  );
}

function ContenidoDeTareaRapida({
  proyectos,
  alGuardar,
}: {
  proyectos: ProyectoParaTareas[];
  alGuardar: () => void;
}) {
  const [titulo, setTitulo] = useState('');
  const [proyectoId, setProyectoId] = useState(proyectos[0]?.id ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [, iniciar] = useTransition();
  return (
    <form
      id="tarea-rapida"
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await crearTarea(proyectoId, { titulo });
          if (!r.ok) return setErrores(r.campos ?? { titulo: r.mensaje });
          alGuardar();
          avisar('Tarea creada para hoy.');
        });
      }}
    >
      <Campo etiqueta="Título" error={errores.titulo}>
        {(control) => (
          <Entrada
            {...control}
            data-enfoque
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            enterKeyHint="done"
          />
        )}
      </Campo>
      <Campo etiqueta="Proyecto">
        {(control) => (
          <Selector {...control} value={proyectoId} onChange={(e) => setProyectoId(e.target.value)}>
            {proyectos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </Selector>
        )}
      </Campo>
    </form>
  );
}
