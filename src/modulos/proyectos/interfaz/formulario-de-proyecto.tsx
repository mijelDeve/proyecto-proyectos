'use client';

import { ArchiveIcon, ArchiveRestoreIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { avisar, avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { Campo, Entrada, Segmentado, Selector } from '@/compartido/interfaz/campos';
import { Hoja } from '@/compartido/interfaz/hoja';
import { Punto } from '@/compartido/interfaz/punto';
import type { Proyecto } from '../dominio/proyecto';
import {
  COLORES_DE_PROYECTO,
  ESTADOS_DE_PROYECTO,
  PRIORIDADES,
  type ColorDeProyecto,
  type EstadoDeProyecto,
  type Prioridad,
  type TipoDeProyecto,
} from '../dominio/valores';
import { archivarProyecto, guardarProyecto } from './acciones';
import { COLOR, ESTADO_DE_PROYECTO, PRIORIDAD } from './etiquetas';

export type OpcionDeCliente = { id: string; nombre: string };

export function FormularioDeProyecto({
  abierta,
  alCambiar,
  proyecto,
  clientes,
}: {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  proyecto?: Proyecto;
  clientes: OpcionDeCliente[];
}) {
  const router = useRouter();
  return (
    <Hoja
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={proyecto ? 'Editar proyecto' : 'Nuevo proyecto'}
      pie={
        <>
          <Boton variante="principal" type="submit" form="formulario-de-proyecto">
            {proyecto ? 'Guardar' : 'Crear proyecto'}
          </Boton>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
          {proyecto && (
            <Boton
              variante="fantasma"
              className="ml-auto"
              onClick={async () => {
                const archivar = proyecto.archivadoEn === null;
                const r = await archivarProyecto(proyecto.id, archivar);
                if (!r.ok) return avisarError(r.mensaje);
                alCambiar(false);
                avisar(archivar ? 'Proyecto archivado.' : 'Proyecto restaurado.');
                if (archivar) router.push('/proyectos');
              }}
            >
              {proyecto.archivadoEn === null ? (
                <ArchiveIcon aria-hidden />
              ) : (
                <ArchiveRestoreIcon aria-hidden />
              )}
              {proyecto.archivadoEn === null ? 'Archivar' : 'Restaurar'}
            </Boton>
          )}
        </>
      }
    >
      {abierta && (
        <Contenido
          proyecto={proyecto}
          clientes={clientes}
          alGuardar={(id) => {
            alCambiar(false);
            if (!proyecto) {
              avisar('Proyecto creado.');
              router.push(`/proyectos/${id}`);
            }
          }}
        />
      )}
    </Hoja>
  );
}

function Contenido({
  proyecto,
  clientes,
  alGuardar,
}: {
  proyecto?: Proyecto;
  clientes: OpcionDeCliente[];
  alGuardar: (id: string) => void;
}) {
  const [nombre, setNombre] = useState(proyecto?.nombre ?? '');
  const [tipo, setTipo] = useState<TipoDeProyecto>(proyecto?.tipo ?? 'personal');
  const [clienteId, setClienteId] = useState(proyecto?.clienteId ?? '');
  const [estado, setEstado] = useState<EstadoDeProyecto>(proyecto?.estado ?? 'activo');
  const [prioridad, setPrioridad] = useState<Prioridad>(proyecto?.prioridad ?? 'media');
  const [inicio, setInicio] = useState<string>(proyecto?.fechaInicio ?? '');
  const [limite, setLimite] = useState<string>(proyecto?.fechaLimite ?? '');
  const [color, setColor] = useState<ColorDeProyecto | undefined>(proyecto?.color);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [, iniciar] = useTransition();

  function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    iniciar(async () => {
      const r = await guardarProyecto(proyecto?.id ?? null, {
        nombre,
        tipo,
        clienteId: clienteId || null,
        estado,
        prioridad,
        fechaInicio: inicio || null,
        fechaLimite: limite || null,
        ...(color && { color }),
      });
      if (!r.ok) {
        setErrores(r.campos ?? {});
        if (!r.campos) avisarError(r.mensaje);
        return;
      }
      alGuardar(r.valor.id);
    });
  }

  return (
    <form
      id="formulario-de-proyecto"
      onSubmit={enviar}
      noValidate
      className="flex flex-col gap-5 pb-2"
    >
      <Campo etiqueta="Nombre" error={errores.nombre}>
        {(control) => (
          <Entrada
            {...control}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            data-enfoque={!proyecto || undefined}
          />
        )}
      </Campo>

      <Segmentado
        nombre="tipo"
        etiqueta="Tipo"
        valor={tipo}
        alCambiar={setTipo}
        opciones={[
          { valor: 'personal', etiqueta: 'Personal' },
          { valor: 'freelance', etiqueta: 'Freelance' },
        ]}
      />

      <Campo
        etiqueta={tipo === 'freelance' ? 'Cliente' : 'Cliente (opcional)'}
        error={errores.clienteId}
        ayuda={
          clientes.length === 0
            ? undefined
            : tipo === 'freelance'
              ? 'Obligatorio en un proyecto freelance.'
              : undefined
        }
      >
        {(control) =>
          clientes.length === 0 ? (
            <p id={control.id} className="text-secundario text-sm">
              Aún no hay clientes.{' '}
              <Link
                href="/clientes?nuevo=1"
                className="text-acento font-medium underline underline-offset-2"
              >
                Crea uno
              </Link>{' '}
              y vuelve aquí.
            </p>
          ) : (
            <Selector {...control} value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">Sin cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </Selector>
          )
        }
      </Campo>

      <div className="grid grid-cols-2 gap-3">
        <Campo
          etiqueta="Inicio"
          error={errores.fechaInicio}
          ayuda={proyecto ? undefined : 'Por defecto, hoy.'}
        >
          {(control) => (
            <Entrada
              {...control}
              type="date"
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
            />
          )}
        </Campo>
        <Campo etiqueta="Fecha límite" error={errores.fechaLimite}>
          {(control) => (
            <Entrada
              {...control}
              type="date"
              value={limite}
              min={inicio || undefined}
              onChange={(e) => setLimite(e.target.value)}
            />
          )}
        </Campo>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Estado" error={errores.estado}>
          {(control) => (
            <Selector
              {...control}
              value={estado}
              onChange={(e) => setEstado(e.target.value as EstadoDeProyecto)}
            >
              {ESTADOS_DE_PROYECTO.map((e) => (
                <option key={e} value={e}>
                  {ESTADO_DE_PROYECTO[e]}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
        <Campo etiqueta="Prioridad" error={errores.prioridad}>
          {(control) => (
            <Selector
              {...control}
              value={prioridad}
              onChange={(e) => setPrioridad(e.target.value as Prioridad)}
            >
              {PRIORIDADES.map((p) => (
                <option key={p} value={p}>
                  {PRIORIDAD[p]}
                </option>
              ))}
            </Selector>
          )}
        </Campo>
      </div>

      <fieldset>
        <legend className="text-secundario mb-1.5 text-[13px] leading-4 font-medium">
          Color {proyecto ? '' : '(por defecto, el siguiente libre)'}
        </legend>
        <div className="flex flex-wrap gap-1">
          {COLORES_DE_PROYECTO.map((c) => (
            <label
              key={c}
              title={COLOR[c]}
              className="has-checked:ring-texto has-focus-visible:outline-acento relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full has-checked:ring-2 has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="color"
                value={c}
                checked={color === c}
                onChange={() => setColor(c)}
                className="sr-only"
              />
              <span className="sr-only">{COLOR[c]}</span>
              <Punto color={c} className="size-6" />
            </label>
          ))}
        </div>
      </fieldset>
    </form>
  );
}
