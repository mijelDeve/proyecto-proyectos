'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  desdeResultado,
  entradaInvalida,
  protegida,
  type ResultadoDeAccion,
} from '@/compartido/interfaz/resultado-de-accion';
import { proyectos } from '@/composicion/contenedor';

const id = z.string().max(100);
const texto = (max: number) => z.string().max(max);
const fecha = z.string().max(10);

const datosDeProyecto = z.object({
  nombre: texto(500),
  tipo: texto(20).optional(),
  clienteId: texto(100).nullish(),
  estado: texto(20).optional(),
  prioridad: texto(20).optional(),
  fechaInicio: fecha.nullish(),
  fechaLimite: fecha.nullish(),
  color: texto(20).optional(),
});

const cambiosDeTarea = z.object({
  titulo: texto(1000).optional(),
  descripcion: texto(10_000).nullish(),
  faseId: texto(100).nullish(),
  tipo: texto(20).optional(),
  estado: texto(20).optional(),
  fechaInicio: fecha.optional(),
  fechaFin: fecha.optional(),
  avance: z.number({ error: 'El avance debe ser un número.' }).optional(),
  minutosEstimados: z.number({ error: 'La estimación debe ser un número.' }).nullish(),
});

const direccion = z.enum(['arriba', 'abajo']);

function despues<T>(resultado: { ok: boolean }, valor: ResultadoDeAccion<T>): ResultadoDeAccion<T> {
  if (resultado.ok) revalidatePath('/', 'layout');
  return valor;
}

export async function guardarProyecto(
  proyectoId: string | null,
  entrada: unknown,
): Promise<ResultadoDeAccion<{ id: string }>> {
  return protegida(async () => {
    const datos = datosDeProyecto.safeParse(entrada);
    if (!datos.success) return entradaInvalida(datos.error.issues);
    const resultado = proyectoId
      ? await proyectos.actualizarProyecto(id.parse(proyectoId), datos.data)
      : await proyectos.crearNuevoProyecto(datos.data);
    return despues(
      resultado,
      desdeResultado(resultado, (p) => ({ id: p.id })),
    );
  });
}

export async function archivarProyecto(
  proyectoId: string,
  archivar: boolean,
): Promise<ResultadoDeAccion> {
  return protegida(async () => {
    const resultado = await proyectos.cambiarArchivoDeProyecto(id.parse(proyectoId), archivar);
    return despues(
      resultado,
      desdeResultado(resultado, () => null),
    );
  });
}

export async function crearTarea(
  proyectoId: string,
  entrada: unknown,
): Promise<ResultadoDeAccion<{ id: string }>> {
  return protegida(async () => {
    const datos = cambiosDeTarea.safeParse(entrada);
    if (!datos.success) return entradaInvalida(datos.error.issues);
    const resultado = await proyectos.crearNuevaTarea(id.parse(proyectoId), datos.data);
    return despues(
      resultado,
      desdeResultado(resultado, (t) => ({ id: t.id })),
    );
  });
}

export async function editarTarea(tareaId: string, entrada: unknown): Promise<ResultadoDeAccion> {
  return protegida(async () => {
    const datos = cambiosDeTarea.safeParse(entrada);
    if (!datos.success) return entradaInvalida(datos.error.issues);
    const resultado = await proyectos.actualizarTarea(id.parse(tareaId), datos.data);
    return despues(
      resultado,
      desdeResultado(resultado, () => null),
    );
  });
}

export async function archivarTarea(
  tareaId: string,
  archivar: boolean,
): Promise<ResultadoDeAccion> {
  return protegida(async () => {
    const resultado = await proyectos.cambiarArchivoDeTarea(id.parse(tareaId), archivar);
    return despues(
      resultado,
      desdeResultado(resultado, () => null),
    );
  });
}

export async function moverTarea(
  tareaId: string,
  hacia: 'arriba' | 'abajo',
): Promise<ResultadoDeAccion> {
  return protegida(async () => {
    const resultado = await proyectos.moverTareaEnLista(id.parse(tareaId), direccion.parse(hacia));
    return despues(resultado, desdeResultado(resultado));
  });
}

export async function crearFase(
  proyectoId: string,
  nombre: string,
): Promise<ResultadoDeAccion<{ id: string }>> {
  return protegida(async () => {
    const resultado = await proyectos.agregarFase(id.parse(proyectoId), texto(500).parse(nombre));
    return despues(
      resultado,
      desdeResultado(resultado, (f) => ({ id: f.id })),
    );
  });
}

export async function renombrarFase(faseId: string, nombre: string): Promise<ResultadoDeAccion> {
  return protegida(async () => {
    const resultado = await proyectos.cambiarNombreDeFase(
      id.parse(faseId),
      texto(500).parse(nombre),
    );
    return despues(
      resultado,
      desdeResultado(resultado, () => null),
    );
  });
}

export async function moverFase(
  faseId: string,
  hacia: 'arriba' | 'abajo',
): Promise<ResultadoDeAccion> {
  return protegida(async () => {
    const resultado = await proyectos.moverFase(id.parse(faseId), direccion.parse(hacia));
    return despues(resultado, desdeResultado(resultado));
  });
}

export async function archivarFase(faseId: string): Promise<ResultadoDeAccion> {
  return protegida(async () => {
    const resultado = await proyectos.archivarFase(id.parse(faseId));
    return despues(resultado, desdeResultado(resultado));
  });
}
