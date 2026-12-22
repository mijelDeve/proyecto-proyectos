import type { Metadata } from 'next';
import {
  ESTADOS_DE_PROYECTO,
  PantallaDeProyectos,
  TIPOS_DE_PROYECTO,
  esUnoDe,
  type FiltrosDeProyectos,
} from '@/modulos/proyectos';
import { hoy } from '@/compartido/dominio/reloj';
import { clientes, proyectos, reloj } from '@/composicion/contenedor';

export const metadata: Metadata = { title: 'Proyectos' };

type Parametros = Promise<Record<string, string | string[] | undefined>>;
const uno = (valor: string | string[] | undefined) =>
  (Array.isArray(valor) ? valor[0] : valor) ?? '';

export default async function Proyectos({ searchParams }: { searchParams: Parametros }) {
  const p = await searchParams;
  const archivados = uno(p.archivados) === '1';
  const estadoPedido = uno(p.estado);
  const estado =
    estadoPedido === 'todos' || esUnoDe(ESTADOS_DE_PROYECTO, estadoPedido)
      ? estadoPedido
      : archivados
        ? 'todos'
        : 'en_marcha';
  const tipo = esUnoDe(TIPOS_DE_PROYECTO, uno(p.tipo)) ? uno(p.tipo) : '';
  const listaDeClientes = await clientes.listarClientes();
  const cliente = listaDeClientes.some((c) => c.id === uno(p.cliente)) ? uno(p.cliente) : '';
  const filtros: FiltrosDeProyectos = { estado, tipo, cliente, archivados };

  const [lista, todos] = await Promise.all([
    proyectos.listarProyectos({
      estado: estado as never,
      ...(tipo && { tipo: tipo as never }),
      ...(cliente && { clienteId: cliente }),
      archivados,
    }),
    proyectos.listarProyectos({ estado: 'todos' }),
  ]);

  return (
    <PantallaDeProyectos
      proyectos={lista}
      clientes={listaDeClientes.map((c) => ({ id: c.id, nombre: c.nombre }))}
      filtros={filtros}
      hoy={hoy(reloj())}
      hayProyectos={todos.length > 0 || archivados}
      abrirNuevo={uno(p.nuevo) === '1'}
    />
  );
}
