/** Lo que este módulo necesita saber de los clientes. Lo implementa la infraestructura con el módulo de clientes. */
export interface DirectorioDeClientes {
  /** ¿Existe y no está archivado? */
  existe(id: string): Promise<boolean>;
}
