import 'server-only';
import { entorno } from '@/compartido/infraestructura/entorno';
import { RelojDelSistema } from '@/compartido/infraestructura/reloj-del-sistema';

/**
 * Conecta los puertos con sus adaptadores. Las páginas, Server Actions y rutas de API
 * obtienen de aquí los casos de uso ya armados.
 */
export function reloj() {
  return new RelojDelSistema(entorno().APP_TIMEZONE);
}
