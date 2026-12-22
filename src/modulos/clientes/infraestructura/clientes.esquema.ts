import { sql } from 'drizzle-orm';
import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { marcasDeTiempo } from '@/compartido/infraestructura/esquema';

export const tablaDeClientes = pgTable(
  'clientes',
  {
    id: uuid('id').primaryKey(),
    nombre: text('nombre').notNull(),
    correo: text('correo'),
    telefono: text('telefono'),
    notas: text('notas'),
    ...marcasDeTiempo(),
  },
  (t) => [index('clientes_nombre_idx').on(sql`lower(${t.nombre})`)],
);
