'use client';

import { PlusIcon } from 'lucide-react';
import { useRef, useState, useTransition } from 'react';
import { avisar, avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { Campo, Entrada, Selector } from '@/compartido/interfaz/campos';
import { EstadoVacio } from '@/compartido/interfaz/estados';
import { rangoDeFechas } from '@/compartido/dominio/texto-de-fecha';
import { Hoja } from '@/compartido/interfaz/hoja';
import type { DetalleDeProyecto } from '../aplicacion/consultas';
import type { Fase } from '../dominio/fase';
import type { Tarea } from '../dominio/tarea';
import {
  archivarFase,
  archivarTarea,
  crearFase,
  crearTarea,
  moverFase,
  moverTarea,
  renombrarFase,
} from './acciones';
import { BarraDeAvance } from './barra-de-avance';
import { FilaDeTarea } from './fila-de-tarea';
import { FormularioDeTarea } from './formulario-de-tarea';
import { estaProgramada } from '../dominio/tarea';
import { MenuDeAcciones } from './menu-de-acciones';

type Editor = {
  tarea?: Tarea;
  faseId: string | null;
  /** Tarea nueva en el backlog. */
  enBacklog?: boolean;
  /** Abre una tarea del backlog con las fechas a la vista, para planificarla. */
  planificar?: boolean;
} | null;

/** Vista «Tareas»: crear rápido, tareas agrupadas por fase y gestión de fases. */
export function ListaDeTareas({
  detalle,
  tareaInicial,
}: {
  detalle: DetalleDeProyecto;
  tareaInicial?: string;
}) {
  const { proyecto, fases, grupos, hoy } = detalle;
  const todas = grupos.flatMap((g) => g.tareas);
  const backlog = todas.filter((t) => !estaProgramada(t));
  const [editor, setEditor] = useState<Editor>(() => {
    const tarea = todas.find((t) => t.id === tareaInicial);
    return tarea ? { tarea, faseId: tarea.faseId } : null;
  });
  const [faseEnEdicion, setFaseEnEdicion] = useState<Fase | 'nueva' | null>(null);
  const archivado = proyecto.archivadoEn !== null;
  const contexto = {
    proyectoId: proyecto.id,
    fechaLimite: proyecto.fechaLimite,
    fases,
    hoy,
    tareas: todas,
    dependencias: detalle.dependencias,
  };

  const ejecutar = async (
    accion: () => Promise<{ ok: boolean; mensaje?: string }>,
    exito?: string,
  ) => {
    const r = await accion();
    if (!r.ok) avisarError(r.mensaje ?? 'No se pudo guardar.');
    else if (exito) avisar(exito);
  };

  return (
    <div className="flex flex-col gap-6">
      {!archivado && (
        <CreacionRapida
          proyectoId={proyecto.id}
          fases={fases}
          alAbrirFormulario={(faseId) => setEditor({ faseId })}
        />
      )}

      {todas.length === 0 && fases.length === 0 ? (
        <EstadoVacio titulo="Este proyecto aún no tiene tareas">
          Escribe el título arriba para crear la primera. Si el proyecto tiene etapas, crea fases
          para agruparlas.
        </EstadoVacio>
      ) : (
        grupos.map((grupo, indice) => {
          const fase = grupo.fase;
          // Las del backlog se listan aparte
          const programadas = grupo.tareas.filter(estaProgramada);
          if (!fase && programadas.length === 0) return null;
          return (
            <section
              key={fase?.id ?? 'sin-fase'}
              aria-labelledby={`grupo-${fase?.id ?? 'sin-fase'}`}
            >
              <div className="mb-2 flex min-h-9 items-center gap-3">
                <h3
                  id={`grupo-${fase?.id ?? 'sin-fase'}`}
                  className="min-w-0 truncate font-semibold"
                >
                  {fase?.nombre ?? 'Sin fase'}
                </h3>
                {grupo.rango && (
                  <span className="text-secundario shrink-0 text-[13px] tabular-nums">
                    {rangoDeFechas(grupo.rango.inicio, grupo.rango.fin, hoy)}
                  </span>
                )}
                <span aria-hidden className="flex-1" />
                <BarraDeAvance avance={grupo.avance} compacta className="hidden shrink-0 sm:flex" />
                {fase && !archivado && (
                  <MenuDeAcciones
                    etiqueta={`Acciones de la fase «${fase.nombre}»`}
                    acciones={[
                      { etiqueta: 'Añadir tarea', alElegir: () => setEditor({ faseId: fase.id }) },
                      { etiqueta: 'Cambiar nombre', alElegir: () => setFaseEnEdicion(fase) },
                      {
                        etiqueta: 'Subir',
                        deshabilitada: indice === 0,
                        alElegir: () => ejecutar(() => moverFase(fase.id, 'arriba')),
                      },
                      {
                        etiqueta: 'Bajar',
                        deshabilitada: indice === fases.length - 1,
                        alElegir: () => ejecutar(() => moverFase(fase.id, 'abajo')),
                      },
                      {
                        etiqueta: 'Archivar fase',
                        alElegir: () =>
                          ejecutar(
                            () => archivarFase(fase.id),
                            'Fase archivada. Sus tareas quedan sin fase.',
                          ),
                      },
                    ]}
                  />
                )}
              </div>
              {programadas.length === 0 ? (
                <p className="rounded-panel border-borde-fuerte/60 text-secundario border border-dashed px-4 py-3 text-sm">
                  {grupo.tareas.length === 0
                    ? 'Sin tareas en esta fase.'
                    : 'Sus tareas están en el backlog, sin fechas.'}
                </p>
              ) : (
                <ul className="rounded-panel border-borde bg-superficie border">
                  {programadas.map((tarea, i) => (
                    <FilaDeTarea
                      key={tarea.id}
                      tarea={tarea}
                      hoy={hoy}
                      atrasada={detalle.atrasadas.includes(tarea.id)}
                      fueraDePlazo={detalle.fueraDePlazo.includes(tarea.id)}
                      alAbrir={() => setEditor({ tarea, faseId: tarea.faseId })}
                      acciones={
                        !archivado && (
                          <MenuDeAcciones
                            etiqueta={`Acciones de «${tarea.titulo}»`}
                            acciones={[
                              {
                                etiqueta: 'Editar',
                                alElegir: () => setEditor({ tarea, faseId: tarea.faseId }),
                              },
                              {
                                etiqueta: 'Subir',
                                deshabilitada: i === 0,
                                alElegir: () => ejecutar(() => moverTarea(tarea.id, 'arriba')),
                              },
                              {
                                etiqueta: 'Bajar',
                                deshabilitada: i === programadas.length - 1,
                                alElegir: () => ejecutar(() => moverTarea(tarea.id, 'abajo')),
                              },
                              {
                                etiqueta: 'Archivar',
                                alElegir: () =>
                                  ejecutar(() => archivarTarea(tarea.id, true), 'Tarea archivada.'),
                              },
                            ]}
                          />
                        )
                      }
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}

      <section aria-labelledby="grupo-backlog" className="flex flex-col gap-2">
        <div className="flex min-h-9 items-center gap-3">
          <h3 id="grupo-backlog" className="font-semibold">
            Backlog
          </h3>
          <span className="text-secundario text-[13px] tabular-nums">
            {backlog.length === 1 ? '1 tarea' : `${backlog.length} tareas`}
          </span>
        </div>
        <p className="text-secundario -mt-1 text-[13px]">
          Tareas sin fechas: no salen en el Gantt ni en «Hoy» hasta que las planifiques.
        </p>
        {!archivado && (
          <CreacionRapida
            id="backlog"
            proyectoId={proyecto.id}
            fases={fases}
            backlog
            alAbrirFormulario={(faseId) => setEditor({ faseId, enBacklog: true })}
          />
        )}
        {backlog.length > 0 && (
          <ul className="rounded-panel border-borde bg-superficie border">
            {backlog.map((tarea) => (
              <FilaDeTarea
                key={tarea.id}
                tarea={tarea}
                hoy={hoy}
                atrasada={false}
                fueraDePlazo={false}
                alAbrir={() => setEditor({ tarea, faseId: tarea.faseId })}
                acciones={
                  !archivado && (
                    <MenuDeAcciones
                      etiqueta={`Acciones de «${tarea.titulo}»`}
                      acciones={[
                        {
                          etiqueta: 'Planificar',
                          alElegir: () =>
                            setEditor({ tarea, faseId: tarea.faseId, planificar: true }),
                        },
                        {
                          etiqueta: 'Editar',
                          alElegir: () => setEditor({ tarea, faseId: tarea.faseId }),
                        },
                        {
                          etiqueta: 'Archivar',
                          alElegir: () =>
                            ejecutar(() => archivarTarea(tarea.id, true), 'Tarea archivada.'),
                        },
                      ]}
                    />
                  )
                }
              />
            ))}
          </ul>
        )}
      </section>

      {!archivado && (
        <div>
          <Boton variante="fantasma" onClick={() => setFaseEnEdicion('nueva')}>
            <PlusIcon aria-hidden />
            Nueva fase
          </Boton>
        </div>
      )}

      <FormularioDeTarea
        abierta={editor !== null}
        alCambiar={(abierta) => !abierta && setEditor(null)}
        contexto={contexto}
        // Siempre la versión actual: una cascada o «Deshacer» cambian sus fechas con el panel abierto
        tarea={editor?.tarea && (todas.find((t) => t.id === editor.tarea!.id) ?? editor.tarea)}
        faseInicial={editor?.faseId ?? null}
        enBacklog={editor?.enBacklog}
        planificar={editor?.planificar}
      />
      <EditorDeFase
        proyectoId={proyecto.id}
        fase={faseEnEdicion}
        alCerrar={() => setFaseEnEdicion(null)}
      />
    </div>
  );
}

/** Crear una tarea escribiendo solo el título y pulsando Intro. */
function CreacionRapida({
  id = 'rapida',
  proyectoId,
  fases,
  backlog = false,
  alAbrirFormulario,
}: {
  id?: string;
  proyectoId: string;
  fases: Fase[];
  /** Crea la tarea en el backlog, sin fechas. */
  backlog?: boolean;
  alAbrirFormulario: (faseId: string | null) => void;
}) {
  const [titulo, setTitulo] = useState('');
  const [faseId, setFaseId] = useState('');
  const [error, setError] = useState<string>();
  const [pendiente, iniciar] = useTransition();
  const entrada = useRef<HTMLInputElement>(null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (pendiente) return;
        iniciar(async () => {
          const r = await crearTarea(proyectoId, {
            titulo,
            faseId: faseId || null,
            ...(backlog && { fechaInicio: null, fechaFin: null }),
          });
          if (!r.ok) {
            setError(r.campos?.titulo ?? r.mensaje);
            return;
          }
          setTitulo('');
          setError(undefined);
          entrada.current?.focus();
        });
      }}
      className="flex flex-col gap-2 sm:flex-row sm:items-start"
    >
      <div className="flex-1">
        <label htmlFor={`titulo-${id}`} className="sr-only">
          {backlog ? 'Nueva tarea del backlog' : 'Título de la nueva tarea'}
        </label>
        <Entrada
          ref={entrada}
          id={`titulo-${id}`}
          placeholder={
            backlog
              ? 'Al backlog: escribe el título y pulsa Intro'
              : 'Nueva tarea: escribe el título y pulsa Intro'
          }
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          enterKeyHint="send"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `titulo-${id}-error` : undefined}
        />
        {error && (
          <p id={`titulo-${id}-error`} className="text-atrasado mt-1 text-[13px]">
            {error}
          </p>
        )}
      </div>
      <div className="flex gap-2">
        {fases.length > 0 && (
          <>
            <label htmlFor={`fase-${id}`} className="sr-only">
              Fase
            </label>
            <Selector
              id={`fase-${id}`}
              value={faseId}
              onChange={(e) => setFaseId(e.target.value)}
              className="sm:w-44"
            >
              <option value="">Sin fase</option>
              {fases.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nombre}
                </option>
              ))}
            </Selector>
          </>
        )}
        <Boton variante="principal" type="submit" disabled={pendiente}>
          {backlog ? 'Añadir al backlog' : 'Añadir'}
        </Boton>
        <Boton
          variante="fantasma"
          onClick={() => alAbrirFormulario(faseId || null)}
          aria-label={backlog ? 'Más datos de la tarea del backlog' : undefined}
        >
          Más datos
        </Boton>
      </div>
    </form>
  );
}

function EditorDeFase({
  proyectoId,
  fase,
  alCerrar,
}: {
  proyectoId: string;
  fase: Fase | 'nueva' | null;
  alCerrar: () => void;
}) {
  const nueva = fase === 'nueva';
  return (
    <Hoja
      abierta={fase !== null}
      alCambiar={(abierta) => !abierta && alCerrar()}
      titulo={nueva ? 'Nueva fase' : 'Cambiar nombre de la fase'}
      pie={
        <>
          <Boton variante="principal" type="submit" form="formulario-de-fase">
            {nueva ? 'Crear fase' : 'Guardar'}
          </Boton>
          <Boton onClick={alCerrar}>Cancelar</Boton>
        </>
      }
    >
      {fase !== null && (
        <ContenidoDeFase proyectoId={proyectoId} fase={nueva ? null : fase} alGuardar={alCerrar} />
      )}
    </Hoja>
  );
}

function ContenidoDeFase({
  proyectoId,
  fase,
  alGuardar,
}: {
  proyectoId: string;
  fase: Fase | null;
  alGuardar: () => void;
}) {
  const [nombre, setNombre] = useState(fase?.nombre ?? '');
  const [error, setError] = useState<string>();
  const [, iniciar] = useTransition();
  return (
    <form
      id="formulario-de-fase"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = fase
            ? await renombrarFase(fase.id, nombre)
            : await crearFase(proyectoId, nombre);
          if (!r.ok) return setError(r.campos?.nombre ?? r.mensaje);
          alGuardar();
        });
      }}
    >
      <Campo etiqueta="Nombre" error={error}>
        {(control) => (
          <Entrada
            {...control}
            value={nombre}
            data-enfoque
            onChange={(e) => setNombre(e.target.value)}
          />
        )}
      </Campo>
    </form>
  );
}
