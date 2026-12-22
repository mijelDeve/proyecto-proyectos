import type { Reloj } from '@/compartido/dominio/reloj';
import type { DirectorioDeClientes } from './puertos/directorio-de-clientes';
import type {
  RepositorioDeFases,
  RepositorioDeProyectos,
  RepositorioDeTareas,
} from './puertos/repositorios';

export interface DependenciasDeProyectos {
  proyectos: RepositorioDeProyectos;
  fases: RepositorioDeFases;
  tareas: RepositorioDeTareas;
  clientes: DirectorioDeClientes;
  reloj: Reloj;
  nuevoId: () => string;
}
