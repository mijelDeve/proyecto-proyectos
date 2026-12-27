export const TIPOS_DE_PROYECTO = ['personal', 'freelance'] as const;
export type TipoDeProyecto = (typeof TIPOS_DE_PROYECTO)[number];

export const ESTADOS_DE_PROYECTO = [
  'propuesta',
  'activo',
  'en_pausa',
  'terminado',
  'cancelado',
] as const;
export type EstadoDeProyecto = (typeof ESTADOS_DE_PROYECTO)[number];

export const PRIORIDADES = ['baja', 'media', 'alta'] as const;
export type Prioridad = (typeof PRIORIDADES)[number];

/** Colores de identificación de proyectos (docs/diseno.md). Se asignan en este orden. */
export const COLORES_DE_PROYECTO = [
  'naranja',
  'aguamarina',
  'amarillo',
  'rosa',
  'verde',
  'violeta',
  'rojo',
] as const;
export type ColorDeProyecto = (typeof COLORES_DE_PROYECTO)[number];

/** Los mismos de `--p-*` en globals.css (tema claro), para los sistemas que no conocen la paleta. */
export const HEX_DE_COLOR: Record<ColorDeProyecto, string> = {
  naranja: '#f47230',
  aguamarina: '#00b894',
  amarillo: '#f2a600',
  rosa: '#ee7fac',
  verde: '#008a17',
  violeta: '#6a4ce2',
  rojo: '#ec4647',
};

export const TIPOS_DE_TAREA = ['tarea', 'hito'] as const;
export type TipoDeTarea = (typeof TIPOS_DE_TAREA)[number];

export const ESTADOS_DE_TAREA = ['por_hacer', 'en_curso', 'bloqueada', 'hecha'] as const;
export type EstadoDeTarea = (typeof ESTADOS_DE_TAREA)[number];

export const esUnoDe = <T extends string>(lista: readonly T[], valor: unknown): valor is T =>
  typeof valor === 'string' && (lista as readonly string[]).includes(valor);

/** El color que toca al crear el proyecto número `cantidad + 1`. */
export const colorSiguiente = (cantidad: number): ColorDeProyecto =>
  COLORES_DE_PROYECTO[cantidad % COLORES_DE_PROYECTO.length]!;
