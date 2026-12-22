import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EstadoVacio } from '@/compartido/interfaz/estados';
import { hoy } from '@/compartido/dominio/reloj';
import { FichaDeCliente } from '@/modulos/clientes';
import { ListaDeProyectos } from '@/modulos/proyectos';
import { clientes, proyectos, reloj } from '@/composicion/contenedor';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const cliente = await clientes.obtenerCliente((await params).id);
  return { title: cliente?.nombre ?? 'Cliente' };
}

export default async function Cliente({ params }: Props) {
  const { id } = await params;
  const [cliente, suyos] = await Promise.all([
    clientes.obtenerCliente(id),
    proyectos.proyectosDeCliente(id),
  ]);
  if (!cliente) notFound();
  return (
    <FichaDeCliente
      cliente={cliente}
      proyectos={
        suyos.length === 0 ? (
          <EstadoVacio titulo="Sin proyectos">
            Al crear un proyecto freelance, elige este cliente.
          </EstadoVacio>
        ) : (
          <ListaDeProyectos proyectos={suyos} hoy={hoy(reloj())} />
        )
      }
    />
  );
}
