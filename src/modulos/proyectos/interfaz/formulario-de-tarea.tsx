'use client';

import { AlertTriangleIcon, ArchiveIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import type { FechaLocal } from '@/compartido/dominio/fecha-local';
import { avisar, avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { AreaDeTexto, Campo, Entrada, Segmentado, Selector } from '@/compartido/interfaz/campos';
import { fechaConDia } from '@/compartido/dominio/texto-de-fecha';
import { Hoja } from '@/compartido/interfaz/hoja';
import type { Dependencia } from '../dominio/dependencia';
import type { Fase } from '../dominio/fase';
import type { Tarea } from '../dominio/tarea';
import { ESTADOS_DE_TAREA, type EstadoDeTarea, type TipoDeTarea } from '../dominio/valores';
import { archivarTarea, crearTarea, editarTarea, planearCambioDeTarea } from './acciones';
import { DependenciasDeLaTarea } from './dependencias-de-la-tarea';
import { useCronograma } from './usar-cronograma';
import { ESTADO_DE_TAREA, IconoDeEstado } from './etiquetas';

export type ContextoDeTarea = {
  proyectoId: string;
  fechaLimite: FechaLocal | null;
  fases: Fase[];
  hoy: FechaLocal;
  /** Tareas y dependencias vigentes del proyecto, para enlazar. */
  tareas: Tarea[];
  dependencias: Dependencia[];
};
type Contexto = ContextoDeTarea;

const horasATexto = (minutos: number | null) =>
  minutos === null ? '' : String(Math.round((minutos / 60) * 100) / 100);

/** Crear o editar una tarea. Solo el título es obligatorio. */
export function FormularioDeTarea({
  abierta,
  alCambiar,
  contexto,
  tarea,
  faseInicial = null,
  enBacklog = false,
  planificar = false,
}: {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  contexto: Contexto;
  tarea?: Tarea;
  faseInicial?: string | null;
  /** Una tarea nueva empieza en el backlog (sin fechas). */
  enBacklog?: boolean;
  /** Abre una tarea del backlog con las fechas a la vista, para planificarla. */
  planificar?: boolean;
}) {
  return (
    <Hoja
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={tarea ? 'Editar tarea' : 'Nueva tarea'}
      pie={
        <>
          <Boton variante="principal" type="submit" form="formulario-de-tarea">
            {tarea ? 'Guardar' : 'Crear tarea'}
          </Boton>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          {tarea && (
            <Boton
              variante="fantasma"
              className="ml-auto"
              onClick={async () => {
                const r = await archivarTarea(tarea.id, true);
                if (!r.ok) return avisarError(r.mensaje);
                alCambiar(false);
                avisar('Tarea archivada.');
              }}
            >
              <ArchiveIcon aria-hidden />
              Archivar
            </Boton>
          )}
        </>
      }
    >
      {/* Se monta de nuevo en cada apertura: empieza con los valores actuales */}
      {abierta && (
        <Contenido
          contexto={contexto}
          tarea={tarea}
          faseInicial={faseInicial}
          enBacklog={enBacklog}
          planificar={planificar}
          alGuardar={() => alCambiar(false)}
        />
      )}
    </Hoja>
  );
}

function Contenido({
  contexto,
  tarea,
  faseInicial,
  enBacklog,
  planificar,
  alGuardar,
}: {
  contexto: Contexto;
  tarea?: Tarea;
  faseInicial: string | null;
  enBacklog: boolean;
  planificar: boolean;
  alGuardar: () => void;
}) {
  const [titulo, setTitulo] = useState(tarea?.titulo ?? '');
  const [tipo, setTipo] = useState<TipoDeTarea>(tarea?.tipo ?? 'tarea');
  const [estado, setEstado] = useState<EstadoDeTarea>(tarea?.estado ?? 'por_hacer');
  const [faseId, setFaseId] = useState(tarea?.faseId ?? faseInicial ?? '');
  const [sinFechas, setSinFechas] = useState(
    tarea ? tarea.fechaInicio === null && !planificar : enBacklog,
  );
  const [inicio, setInicio] = useState<string>(tarea?.fechaInicio ?? contexto.hoy);
  const [fin, setFin] = useState<string>(tarea?.fechaFin ?? contexto.hoy);
  // Si las fechas cambian fuera del formulario (una cascada o «Deshacer»), se siguen
  const [guardadas, setGuardadas] = useState({ inicio: tarea?.fechaInicio, fin: tarea?.fechaFin });
  if (tarea && (tarea.fechaInicio !== guardadas.inicio || tarea.fechaFin !== guardadas.fin)) {
    setGuardadas({ inicio: tarea.fechaInicio, fin: tarea.fechaFin });
    setSinFechas(tarea.fechaInicio === null);
    setInicio(tarea.fechaInicio ?? contexto.hoy);
    setFin(tarea.fechaFin ?? contexto.hoy);
  }
  const [avance, setAvance] = useState(String(tarea?.avance ?? 0));
  const [horas, setHoras] = useState(horasATexto(tarea?.minutosEstimados ?? null));
  const [descripcion, setDescripcion] = useState(tarea?.descripcion ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [, iniciar] = useTransition();
  const cronograma = useCronograma();

  const esHito = tipo === 'hito';
  // Un hito siempre tiene su fecha
  const enElBacklog = sinFechas && !esHito;
  const reabriendo = tarea?.estado === 'hecha' && estado !== 'hecha';
  const finEfectivo = esHito ? inicio : fin;
  const pasaElLimite =
    !enElBacklog && contexto.fechaLimite !== null && finEfectivo > contexto.fechaLimite;

  function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    const horasNumero = horas.trim() === '' ? null : Number(horas.replace(',', '.'));
    if (horasNumero !== null && (!Number.isFinite(horasNumero) || horasNumero < 0)) {
      setErrores({ minutosEstimados: 'Escribe las horas como un número, por ejemplo 1,5.' });
      return;
    }
    const datos = {
      titulo,
      tipo,
      estado,
      faseId: faseId || null,
      fechaInicio: enElBacklog ? null : inicio,
      fechaFin: enElBacklog ? null : finEfectivo,
      descripcion,
      minutosEstimados: horasNumero === null ? null : Math.round(horasNumero * 60),
      // El avance solo se envía si la persona puede cambiarlo
      ...(!esHito && estado !== 'hecha' && { avance: Number(avance) }),
    };
    const cambiaFechas =
      tarea !== undefined &&
      (datos.fechaInicio !== tarea.fechaInicio || datos.fechaFin !== tarea.fechaFin);
    iniciar(async () => {
      const r = !tarea
        ? await crearTarea(contexto.proyectoId, datos)
        : cambiaFechas
          ? // Si mueve otras tareas, se avisa antes y se puede deshacer después
            await cronograma.aplicar(
              () => planearCambioDeTarea(tarea.id, datos),
              () => editarTarea(tarea.id, datos),
              { propia: tarea.id },
            )
          : await editarTarea(tarea.id, datos);
      if (!r.ok && 'cancelado' in r) return;
      if (!r.ok) {
        setErrores(r.campos ?? {});
        if (!r.campos) avisarError(r.mensaje);
        return;
      }
      alGuardar();
      if (!tarea) avisar('Tarea creada.');
    });
  }

  return (
    <form
      id="formulario-de-tarea"
      onSubmit={enviar}
      noValidate
      className="flex flex-col gap-5 pb-2"
    >
      <Campo etiqueta="Título" error={errores.titulo}>
        {(control) => (
          <Entrada
            {...control}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            data-enfoque={!tarea || undefined}
            enterKeyHint="done"
          />
        )}
      </Campo>

      <Segmentado
        nombre="tipo"
        etiqueta="Tipo"
        valor={tipo}
        alCambiar={setTipo}
        opciones={[
          { valor: 'tarea', etiqueta: 'Tarea' },
          { valor: 'hito', etiqueta: 'Hito (un día)' },
        ]}
      />

      {!esHito && (
        <Segmentado
          nombre="fechas"
          etiqueta="Fechas"
          valor={sinFechas ? 'backlog' : 'con_fechas'}
          alCambiar={(v) => setSinFechas(v === 'backlog')}
          opciones={[
            { valor: 'con_fechas', etiqueta: 'Con fechas' },
            { valor: 'backlog', etiqueta: 'Backlog (sin fechas)' },
          ]}
        />
      )}

      {!enElBacklog && (
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta={esHito ? 'Fecha' : 'Inicio'} error={errores.fechaInicio}>
            {(control) => (
              <Entrada
                {...control}
                type="date"
                value={inicio}
                required
                onChange={(e) => {
                  const nuevo = e.target.value;
                  // Conserva la duración al mover el inicio
                  if (nuevo && fin < nuevo) setFin(nuevo);
                  setInicio(nuevo);
                }}
              />
            )}
          </Campo>
          {!esHito && (
            <Campo etiqueta="Fin" error={errores.fechaFin}>
              {(control) => (
                <Entrada
                  {...control}
                  type="date"
                  value={fin}
                  min={inicio}
                  required
                  onChange={(e) => setFin(e.target.value)}
                />
              )}
            </Campo>
          )}
        </div>
      )}
      {pasaElLimite && contexto.fechaLimite && (
        <p
          role="status"
          className="text-advertencia -mt-3 flex items-start gap-1.5 text-[13px] font-semibold"
        >
          <AlertTriangleIcon aria-hidden className="mt-px size-4 shrink-0" />
          Termina después de la fecha límite del proyecto (
          {fechaConDia(contexto.fechaLimite, contexto.hoy)}). Se puede guardar.
        </p>
      )}

      <Campo etiqueta="Estado" error={errores.estado}>
        {(control) => (
          <Selector
            {...control}
            value={estado}
            onChange={(e) => setEstado(e.target.value as EstadoDeTarea)}
          >
            {ESTADOS_DE_TAREA.map((e) => (
              <option key={e} value={e}>
                {ESTADO_DE_TAREA[e]}
              </option>
            ))}
          </Selector>
        )}
      </Campo>

      {!esHito && estado !== 'hecha' && (
        <Campo
          etiqueta="Avance (%)"
          error={errores.avance}
          ayuda={reabriendo ? 'Al reabrir la tarea, indica su avance (0 a 99).' : undefined}
        >
          {(control) => (
            <Entrada
              {...control}
              inputMode="numeric"
              pattern="[0-9]*"
              value={reabriendo && avance === '100' ? '' : avance}
              onChange={(e) => setAvance(e.target.value.replace(/\D/g, '').slice(0, 3))}
              className="max-w-32 tabular-nums"
            />
          )}
        </Campo>
      )}
      {estado === 'hecha' && (
        <p className="text-secundario -mt-2 flex items-center gap-1.5 text-[13px]">
          <IconoDeEstado estado="hecha" className="size-4" /> Una tarea hecha tiene 100 % de avance.
        </p>
      )}

      {contexto.fases.length > 0 && (
        <Campo etiqueta="Fase" error={errores.faseId}>
          {(control) => (
            <Selector {...control} value={faseId} onChange={(e) => setFaseId(e.target.value)}>
              <option value="">Sin fase</option>
              {contexto.fases.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nombre}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
      )}

      {!esHito && (
        <Campo
          etiqueta="Estimación (horas)"
          error={errores.minutosEstimados}
          ayuda="Opcional. Sirve para ponderar el avance del proyecto."
        >
          {(control) => (
            <Entrada
              {...control}
              inputMode="decimal"
              value={horas}
              onChange={(e) => setHoras(e.target.value.replace(/[^\d.,]/g, ''))}
              className="max-w-32 tabular-nums"
            />
          )}
        </Campo>
      )}

      {tarea &&
        (tarea.fechaInicio === null ? (
          <p className="text-secundario text-sm">
            Las dependencias se añaden cuando la tarea tiene fechas.
          </p>
        ) : (
          <DependenciasDeLaTarea tarea={tarea} contexto={contexto} cronograma={cronograma} />
        ))}

      <Campo etiqueta="Descripción" error={errores.descripcion}>
        {(control) => (
          <AreaDeTexto
            {...control}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
          />
        )}
      </Campo>
      {cronograma.dialogo}
    </form>
  );
}
