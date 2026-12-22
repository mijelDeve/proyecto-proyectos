'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import {
  desdeResultado,
  entradaInvalida,
  protegida,
  type ResultadoDeAccion,
} from '@/compartido/interfaz/resultado-de-accion';
import { clientes } from '@/composicion/contenedor';

const datosDeCliente = z.object({
  nombre: z.string().max(500),
  correo: z.string().max(500).nullish(),
  telefono: z.string().max(100).nullish(),
  notas: z.string().max(10_000).nullish(),
});

const id = z.string().max(100);

export async function guardarCliente(
  clienteId: string | null,
  entrada: unknown,
): Promise<ResultadoDeAccion<{ id: string }>> {
  return protegida(async () => {
    const datos = datosDeCliente.safeParse(entrada);
    if (!datos.success) return entradaInvalida(datos.error.issues);
    const resultado = clienteId
      ? await clientes.actualizarCliente(id.parse(clienteId), datos.data)
      : await clientes.crearNuevoCliente(datos.data);
    if (resultado.ok) revalidatePath('/', 'layout');
    return desdeResultado(resultado, (c) => ({ id: c.id }));
  });
}

export async function archivarCliente(
  clienteId: string,
  archivar: boolean,
): Promise<ResultadoDeAccion> {
  return protegida(async () => {
    const resultado = await clientes.cambiarArchivoDeCliente(id.parse(clienteId), archivar);
    if (resultado.ok) revalidatePath('/', 'layout');
    return desdeResultado(resultado, () => null);
  });
}
