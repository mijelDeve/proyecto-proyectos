// API pública del módulo de proyectos: tipos y pantallas que usan las rutas.
export type { Proyecto, DatosDeProyecto } from './dominio/proyecto';
export type { Tarea, CambiosDeTarea } from './dominio/tarea';
export type { Fase } from './dominio/fase';
export type {
  DetalleDeProyecto,
  PanelDeHoy,
  ResumenDeProyecto,
  FiltroDeProyectos,
} from './aplicacion/consultas';
export * from './dominio/valores';
export { PantallaDeHoy } from './interfaz/pantalla-de-hoy';
export { PantallaDeLineaDeTiempo } from './interfaz/pantalla-de-linea-de-tiempo';
export {
  PantallaDeProyectos,
  ListaDeProyectos,
  type FiltrosDeProyectos,
} from './interfaz/pantalla-de-proyectos';
export { DetalleDelProyecto, type VistaDeProyecto } from './interfaz/detalle-de-proyecto';
export { ESTADO_DE_PROYECTO } from './interfaz/etiquetas';
export { BarraDeAvance } from './interfaz/barra-de-avance';
