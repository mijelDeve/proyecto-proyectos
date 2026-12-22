import 'server-only';
import { baseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { entorno } from '@/compartido/infraestructura/entorno';
import { RelojDelSistema } from '@/compartido/infraestructura/reloj-del-sistema';
import {
  sincronizarConSistemaDeTareas,
  type DependenciasDeSincronizacion,
} from '@/modulos/proyectos/aplicacion/sincronizacion';
import { RegistroDrizzleDeCopiasRemotas } from '@/modulos/proyectos/infraestructura/registro-de-copias-drizzle';
import {
  RepositorioDrizzleDeProyectos,
  RepositorioDrizzleDeTareas,
} from '@/modulos/proyectos/infraestructura/repositorios-drizzle';
import { SistemaDeTareasHttp } from '@/modulos/proyectos/infraestructura/sistema-de-tareas-http';

function dependencias(): DependenciasDeSincronizacion | null {
  const env = entorno();
  if (!env.MIS_TAREAS_URL || !env.MIS_TAREAS_CLAVE) return null;
  const bd = baseDeDatos();
  return {
    proyectos: new RepositorioDrizzleDeProyectos(bd),
    tareas: new RepositorioDrizzleDeTareas(bd),
    copias: new RegistroDrizzleDeCopiasRemotas(bd),
    sistema: new SistemaDeTareasHttp(env.MIS_TAREAS_URL, env.MIS_TAREAS_CLAVE),
    reloj: new RelojDelSistema(env.APP_TIMEZONE),
    urlPublica: env.PROYECTOS_URL_PUBLICA ?? null,
  };
}

// Una sola sincronización a la vez; si se pide otra mientras corre, se repite al terminar
let enCurso: Promise<void> | null = null;
let otraVez = false;
let sinConexionAntes = false;

/** Sincroniza con Mis Tareas si está configurado. Nunca lanza: los errores se registran. */
export function sincronizarConMisTareas(): Promise<void> {
  if (enCurso) {
    otraVez = true;
    return enCurso;
  }
  enCurso = (async () => {
    try {
      do {
        otraVez = false;
        const deps = dependencias();
        if (!deps) return;
        const r = await sincronizarConSistemaDeTareas(deps);
        // Se avisa al perder y al recuperar la conexión, no en cada vuelta
        if (r.sinConexion && !sinConexionAntes) {
          console.warn(`[mis-tareas] Sin sincronizar: ${r.sinConexion}`);
        } else if (!r.sinConexion && sinConexionAntes) {
          console.info('[mis-tareas] Conexión recuperada.');
        }
        sinConexionAntes = r.sinConexion !== null;
        if (r.rechazadas > 0) console.warn(`[mis-tareas] ${r.rechazadas} tareas rechazadas.`);
      } while (otraVez);
    } catch (error) {
      console.error('[mis-tareas] La sincronización falló:', error);
    } finally {
      enCurso = null;
    }
  })();
  return enCurso;
}

/** Al arrancar el servidor: sincroniza cada cierto tiempo para traer los cambios de Mis Tareas. */
export function iniciarSincronizacionPeriodica() {
  const env = entorno();
  if (!env.MIS_TAREAS_URL || !env.MIS_TAREAS_CLAVE) {
    console.info('[mis-tareas] Sin MIS_TAREAS_URL y MIS_TAREAS_CLAVE: no se sincroniza.');
    return;
  }
  void sincronizarConMisTareas();
  setInterval(
    () => void sincronizarConMisTareas(),
    env.MIS_TAREAS_INTERVALO_SEGUNDOS * 1000,
  ).unref();
}
