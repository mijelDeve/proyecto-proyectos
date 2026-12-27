import 'server-only';
import { z } from 'zod';

/** Una variable vacía (`MIS_TAREAS_URL=`) cuenta como no definida. */
const vacioComoAusente = <T extends z.ZodType>(tipo: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), tipo.optional());

const esquema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'DATABASE_URL debe ser una URL de PostgreSQL.',
  }),
  APP_TIMEZONE: z
    .string()
    .default('America/Lima')
    .refine((zona) => {
      try {
        new Intl.DateTimeFormat('es', { timeZone: zona });
        return true;
      } catch {
        return false;
      }
    }, 'APP_TIMEZONE debe ser una zona IANA, como America/Lima.'),
  // Sincronización con Mis Tareas: sin URL y clave, no se sincroniza
  MIS_TAREAS_URL: vacioComoAusente(
    z.url({ protocol: /^https?$/, error: 'MIS_TAREAS_URL debe ser una URL http o https.' }),
  ),
  MIS_TAREAS_CLAVE: vacioComoAusente(z.string().min(16, 'MIS_TAREAS_CLAVE es demasiado corta.')),
  MIS_TAREAS_INTERVALO_SEGUNDOS: z.coerce.number().int().min(15).max(3600).default(60),
  // Dirección pública de Proyectos, para el enlace «Abrir en proyectos» de Mis Tareas
  PROYECTOS_URL_PUBLICA: vacioComoAusente(
    z.url({ protocol: /^https?$/, error: 'PROYECTOS_URL_PUBLICA debe ser una URL http o https.' }),
  ),
  // Clave de solo lectura del calendario, como hash: sin ella, la API de eventos está desactivada
  CALENDARIO_CLAVE_HASH: vacioComoAusente(
    z
      .string()
      .regex(/^[0-9a-f]{64}$/i, 'CALENDARIO_CLAVE_HASH debe ser un SHA-256 en hexadecimal.'),
  ),
});

export type Entorno = z.infer<typeof esquema>;

let cache: Entorno | undefined;

/** Variables de entorno validadas. Se leen al usarlas, no al compilar. */
export function entorno(): Entorno {
  if (!cache) {
    const resultado = esquema.safeParse(process.env);
    if (!resultado.success) {
      throw new Error(`Configuración inválida:\n${z.prettifyError(resultado.error)}`);
    }
    cache = resultado.data;
  }
  return cache;
}
