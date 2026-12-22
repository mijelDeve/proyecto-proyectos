import type { Metadata } from 'next';
import { PantallaDeLineaDeTiempo } from '@/modulos/proyectos';
import { proyectos } from '@/composicion/contenedor';

export const metadata: Metadata = { title: 'Línea de tiempo' };

export default async function LineaDeTiempo() {
  return <PantallaDeLineaDeTiempo linea={await proyectos.obtenerLineaDeTiempo()} />;
}
