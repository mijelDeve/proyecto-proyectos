import type { Metadata } from 'next';
import { PantallaDeClientes } from '@/modulos/clientes';
import { clientes, proyectos } from '@/composicion/contenedor';

export const metadata: Metadata = { title: 'Clientes' };

export default async function Clientes({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const p = await searchParams;
  const archivados = p.archivados === '1';
  const [todos, enMarcha] = await Promise.all([
    clientes.listarClientes(archivados),
    proyectos.listarProyectos(),
  ]);
  const lista = todos.filter((c) => (archivados ? c.archivadoEn !== null : c.archivadoEn === null));
  const proyectosPorCliente: Record<string, number> = {};
  for (const { proyecto } of enMarcha) {
    if (proyecto.clienteId)
      proyectosPorCliente[proyecto.clienteId] = (proyectosPorCliente[proyecto.clienteId] ?? 0) + 1;
  }
  return (
    <PantallaDeClientes
      clientes={lista}
      proyectosPorCliente={proyectosPorCliente}
      archivados={archivados}
      abrirNuevo={p.nuevo === '1'}
    />
  );
}
