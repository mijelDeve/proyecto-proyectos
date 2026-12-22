import {
  errorDeNegocio,
  textoOpcional,
  type ErrorDeNegocio,
} from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';

export const NOMBRE_MAXIMO = 120;
export const NOTAS_MAXIMO = 4000;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface Cliente {
  readonly id: string;
  readonly nombre: string;
  readonly correo: string | null;
  readonly telefono: string | null;
  readonly notas: string | null;
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
  readonly archivadoEn: Date | null;
}

export interface DatosDeCliente {
  nombre: string;
  correo?: string | null;
  telefono?: string | null;
  notas?: string | null;
}

export type ErrorDeCliente = ErrorDeNegocio<
  | 'nombre_requerido'
  | 'nombre_muy_largo'
  | 'correo_invalido'
  | 'notas_muy_largas'
  | 'cliente_no_encontrado'
>;

function validar(datos: DatosDeCliente): Resultado<
  Omit<DatosDeCliente, never> & {
    nombre: string;
    correo: string | null;
    telefono: string | null;
    notas: string | null;
  },
  ErrorDeCliente
> {
  const nombre = datos.nombre.trim();
  if (nombre === '')
    return fallo(errorDeNegocio('nombre_requerido', 'Escribe el nombre del cliente.', 'nombre'));
  if (nombre.length > NOMBRE_MAXIMO) {
    return fallo(
      errorDeNegocio(
        'nombre_muy_largo',
        `El nombre admite hasta ${NOMBRE_MAXIMO} caracteres.`,
        'nombre',
      ),
    );
  }
  const correo = textoOpcional(datos.correo);
  if (correo !== null && !CORREO.test(correo)) {
    return fallo(
      errorDeNegocio('correo_invalido', 'Revisa el correo: no parece válido.', 'correo'),
    );
  }
  const notas = textoOpcional(datos.notas);
  if (notas !== null && notas.length > NOTAS_MAXIMO) {
    return fallo(
      errorDeNegocio(
        'notas_muy_largas',
        `Las notas admiten hasta ${NOTAS_MAXIMO} caracteres.`,
        'notas',
      ),
    );
  }
  return exito({ nombre, correo, telefono: textoOpcional(datos.telefono), notas });
}

export function crearCliente(
  id: string,
  datos: DatosDeCliente,
  ahora: Date,
): Resultado<Cliente, ErrorDeCliente> {
  const validos = validar(datos);
  if (!validos.ok) return validos;
  return exito({ id, ...validos.valor, creadoEn: ahora, actualizadoEn: ahora, archivadoEn: null });
}

export function editarCliente(
  cliente: Cliente,
  datos: DatosDeCliente,
  ahora: Date,
): Resultado<Cliente, ErrorDeCliente> {
  const validos = validar(datos);
  if (!validos.ok) return validos;
  return exito({ ...cliente, ...validos.valor, actualizadoEn: ahora });
}

export const archivarCliente = (cliente: Cliente, ahora: Date): Cliente => ({
  ...cliente,
  archivadoEn: cliente.archivadoEn ?? ahora,
  actualizadoEn: ahora,
});

export const restaurarCliente = (cliente: Cliente, ahora: Date): Cliente => ({
  ...cliente,
  archivadoEn: null,
  actualizadoEn: ahora,
});

export const clienteNoEncontrado = (): ErrorDeCliente =>
  errorDeNegocio('cliente_no_encontrado', 'El cliente no existe o fue archivado.');
