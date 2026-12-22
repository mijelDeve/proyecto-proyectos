import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DetalleDelProyecto, type VistaDeProyecto } from '@/modulos/proyectos';
import { clientes, proyectos } from '@/composicion/contenedor';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detalle = await proyectos.obtenerDetalleDeProyecto((await params).id);
  return { title: detalle?.proyecto.nombre ?? 'Proyecto' };
}

export default async function Proyecto({ params, searchParams }: Props) {
  const [{ id }, p] = await Promise.all([params, searchParams]);
  const [detalle, listaDeClientes] = await Promise.all([
    proyectos.obtenerDetalleDeProyecto(id),
    clientes.listarClientes(true),
  ]);
  if (!detalle) notFound();

  const vista: VistaDeProyecto = p.vista === 'tareas' || p.vista === 'gantt' ? p.vista : 'resumen';
  const tarea = typeof p.tarea === 'string' ? p.tarea : undefined;
  const propio = listaDeClientes.find((c) => c.id === detalle.proyecto.clienteId);
  // Para elegir: los activos y, si está archivado, el cliente actual
  const opciones = listaDeClientes
    .filter((c) => c.archivadoEn === null || c.id === propio?.id)
    .map((c) => ({ id: c.id, nombre: c.nombre }));

  return (
    <DetalleDelProyecto
      // Al abrir otra tarea desde un enlace, la vista se monta de nuevo
      key={`${vista}-${tarea ?? ''}`}
      detalle={detalle}
      cliente={propio ? { id: propio.id, nombre: propio.nombre } : null}
      clientes={opciones}
      vista={vista}
      tareaInicial={tarea}
    />
  );
}
