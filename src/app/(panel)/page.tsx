import { PantallaDeHoy } from '@/modulos/proyectos';
import { proyectos } from '@/composicion/contenedor';

export default async function Hoy() {
  const [panel, enMarcha] = await Promise.all([
    proyectos.obtenerPanelDeHoy(),
    proyectos.listarProyectos(),
  ]);
  return (
    <PantallaDeHoy
      panel={panel}
      proyectos={enMarcha.map(({ proyecto: p }) => ({
        id: p.id,
        nombre: p.nombre,
        color: p.color,
      }))}
    />
  );
}
