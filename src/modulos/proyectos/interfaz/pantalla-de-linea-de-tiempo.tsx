'use client';

import { FlagIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import {
  diasEntre,
  partesDe,
  sumarDias,
  desdePartes,
  type FechaLocal,
} from '@/compartido/dominio/fecha-local';
import { fechaConDia, fechaCorta, rangoDeFechas } from '@/compartido/dominio/texto-de-fecha';
import { Boton } from '@/compartido/interfaz/boton';
import { Cabecera } from '@/compartido/interfaz/cabecera';
import { EstadoVacio } from '@/compartido/interfaz/estados';
import { Punto } from '@/compartido/interfaz/punto';
import type { LineaDeTiempo } from '../aplicacion/consultas';

const PX_POR_DIA = 6;
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Primer día de cada mes dentro del rango, para la cabecera. */
function mesesEntre(desde: FechaLocal, hasta: FechaLocal) {
  const meses: { fecha: FechaLocal; etiqueta: string }[] = [];
  let { anio, mes } = partesDe(desde);
  for (;;) {
    const fecha = desdePartes(anio, mes, 1);
    if (fecha > hasta) break;
    meses.push({ fecha, etiqueta: mes === 1 ? `${MESES[0]} ${anio}` : MESES[mes - 1]! });
    mes = mes === 12 ? 1 : mes + 1;
    if (mes === 1) anio += 1;
  }
  return meses;
}

/** Todos los proyectos en marcha en una línea, para ver a tiempo las entregas que se cruzan. */
export function PantallaDeLineaDeTiempo({ linea }: { linea: LineaDeTiempo }) {
  const { hoy, filas, cruces } = linea;
  const desde = sumarDias(linea.desde, -7);
  const hasta = sumarDias(linea.hasta, 14);
  const x = (f: FechaLocal) => diasEntre(desde, f) * PX_POR_DIA;
  const ancho = x(sumarDias(hasta, 1));
  const contenedor = useRef<HTMLDivElement>(null);

  const posicionDeHoy = Math.max(0, x(hoy) - 60);
  const irAHoy = () => {
    contenedor.current?.scrollTo({ left: posicionDeHoy });
  };
  // Al abrir, «hoy» a la vista
  useEffect(() => {
    contenedor.current?.scrollTo({ left: posicionDeHoy });
  }, [posicionDeHoy]);

  return (
    <div className="flex flex-col gap-6">
      <Cabecera
        titulo="Línea de tiempo"
        subtitulo="Los proyectos en marcha, con sus hitos y fechas de entrega."
        acciones={filas.length > 0 && <Boton onClick={irAHoy}>Hoy</Boton>}
      />

      {filas.length === 0 ? (
        <EstadoVacio titulo="No hay proyectos en marcha">
          Cuando tengas proyectos activos, aquí verás sus fechas juntas.
        </EstadoVacio>
      ) : (
        <>
          <section aria-labelledby="titulo-cruces" className="flex flex-col gap-2">
            <h2 id="titulo-cruces" className="text-base font-semibold">
              Semanas con varias entregas
            </h2>
            {cruces.length === 0 ? (
              <p className="text-secundario text-sm">
                Ninguna semana próxima tiene entregas de más de un proyecto.
              </p>
            ) : (
              <ul className="border-borde bg-superficie rounded-panel border">
                {cruces.map(({ semana, entregas }) => (
                  <li
                    key={semana}
                    className="border-borde flex flex-col gap-1.5 border-t px-4 py-3 first:border-t-0"
                  >
                    <p className="font-medium tabular-nums">
                      {rangoDeFechas(semana, sumarDias(semana, 6), hoy)}
                    </p>
                    <ul className="flex flex-col gap-1">
                      {entregas.map((e, i) => (
                        <li
                          key={i}
                          className="text-secundario flex min-w-0 items-center gap-2 text-sm"
                        >
                          <Punto color={e.proyecto.color} />
                          <span className="min-w-0 truncate">
                            <span className="text-texto">{e.proyecto.nombre}</span>
                            {' · '}
                            {e.hito ? `hito «${e.hito}»` : 'entrega del proyecto'}
                          </span>
                          <span className="ml-auto shrink-0 tabular-nums">
                            {fechaConDia(e.fecha, hoy)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="titulo-linea" className="flex flex-col gap-2">
            <h2 id="titulo-linea" className="text-base font-semibold">
              Cronograma
            </h2>
            {/* Solo este contenedor se desplaza en horizontal */}
            <div
              ref={contenedor}
              className="border-borde bg-superficie rounded-panel overflow-x-auto overscroll-x-contain border"
              tabIndex={0}
              aria-label="Cronograma de proyectos, desplazable en horizontal"
            >
              <div className="relative min-w-full" style={{ width: ancho + 140 }}>
                {/* Cabecera de meses */}
                <div className="border-borde flex h-8 border-b">
                  <div className="bg-superficie border-borde sticky left-0 z-20 w-[140px] shrink-0 border-r" />
                  <div className="relative flex-1" style={{ minWidth: ancho }}>
                    {mesesEntre(desde, hasta).map((m) => (
                      <span
                        key={m.fecha}
                        className="text-tenue border-borde absolute top-0 h-full border-l pl-1.5 text-[13px] leading-8"
                        style={{ left: x(m.fecha) }}
                      >
                        {m.etiqueta}
                      </span>
                    ))}
                    <span
                      className="bg-acento text-acento-texto absolute top-1 z-10 -translate-x-1/2 rounded-[4px] px-1.5 text-xs leading-6 font-semibold"
                      style={{ left: x(hoy) + PX_POR_DIA / 2 }}
                    >
                      Hoy
                    </span>
                  </div>
                </div>

                <ul>
                  {filas.map(({ proyecto, inicio, fin, avance, hitos }) => {
                    const color = `var(--p-${proyecto.color})`;
                    const izquierda = x(inicio);
                    const anchoBarra = Math.max(x(sumarDias(fin, 1)) - izquierda, PX_POR_DIA);
                    const descripcion = [
                      rangoDeFechas(inicio, fin, hoy),
                      avance !== null ? `${avance} % de avance` : null,
                      proyecto.fechaLimite
                        ? `entrega el ${fechaCorta(proyecto.fechaLimite, hoy)}`
                        : null,
                      hitos.length > 0
                        ? `hitos: ${hitos.map((h) => `${h.titulo} (${fechaCorta(h.fechaInicio, hoy)})`).join(', ')}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join('; ');
                    return (
                      <li
                        key={proyecto.id}
                        className="border-borde flex h-14 border-b last:border-b-0"
                      >
                        <Link
                          href={`/proyectos/${proyecto.id}?vista=gantt`}
                          className="bg-superficie border-borde sticky left-0 z-20 flex w-[140px] shrink-0 items-center gap-2 border-r px-3 text-sm font-medium [@media(hover:hover)]:hover:underline"
                          aria-label={`${proyecto.nombre}: ${descripcion}`}
                        >
                          <Punto color={proyecto.color} />
                          <span className="line-clamp-2">{proyecto.nombre}</span>
                        </Link>
                        <div className="relative flex-1" style={{ minWidth: ancho }} aria-hidden>
                          <div
                            className="rounded-barra absolute top-1/2 h-5 -translate-y-1/2 overflow-hidden border"
                            style={{
                              left: izquierda,
                              width: anchoBarra,
                              borderColor: color,
                              background: `color-mix(in oklab, ${color} 22%, var(--superficie))`,
                            }}
                          >
                            {avance !== null && (
                              <div
                                className="h-full"
                                style={{
                                  width: `${avance}%`,
                                  background: `color-mix(in oklab, ${color} 55%, var(--superficie))`,
                                }}
                              />
                            )}
                          </div>
                          {hitos.map((h) => (
                            <span
                              key={h.id}
                              title={`${h.titulo} · ${fechaConDia(h.fechaInicio, hoy)}`}
                              className="bg-texto outline-superficie absolute top-1/2 z-10 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 outline-2"
                              style={{ left: x(h.fechaInicio) + PX_POR_DIA / 2 }}
                            />
                          ))}
                          {proyecto.fechaLimite && (
                            <FlagIcon
                              className="text-texto absolute top-1 size-3.5"
                              style={{ left: x(proyecto.fechaLimite) + PX_POR_DIA / 2 - 2 }}
                            />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Línea de hoy sobre todas las filas */}
                <div
                  aria-hidden
                  className="bg-acento pointer-events-none absolute top-8 bottom-0 w-0.5"
                  style={{ left: 140 + x(hoy) + PX_POR_DIA / 2 - 1 }}
                />
              </div>
            </div>
            <p className="text-secundario flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="bg-texto inline-block size-2 rotate-45" /> Hito
              </span>
              <span className="flex items-center gap-1.5">
                <FlagIcon aria-hidden className="size-3.5" /> Fecha de entrega
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="bg-acento inline-block h-3 w-0.5" /> Hoy
              </span>
            </p>
          </section>
        </>
      )}
    </div>
  );
}
