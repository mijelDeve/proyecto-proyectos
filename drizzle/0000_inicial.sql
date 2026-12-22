CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"correo" text,
	"telefono" text,
	"notas" text,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	"archivado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "fases" (
	"id" uuid PRIMARY KEY NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"orden" integer NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	"archivado_en" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "proyectos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text NOT NULL,
	"cliente_id" uuid,
	"estado" text NOT NULL,
	"prioridad" text NOT NULL,
	"fecha_inicio" date NOT NULL,
	"fecha_limite" date,
	"color" text NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	"archivado_en" timestamp with time zone,
	CONSTRAINT "proyectos_tipo_check" CHECK ("proyectos"."tipo" in ('personal', 'freelance')),
	CONSTRAINT "proyectos_estado_check" CHECK ("proyectos"."estado" in ('propuesta', 'activo', 'en_pausa', 'terminado', 'cancelado')),
	CONSTRAINT "proyectos_prioridad_check" CHECK ("proyectos"."prioridad" in ('baja', 'media', 'alta')),
	CONSTRAINT "proyectos_color_check" CHECK ("proyectos"."color" in ('naranja', 'aguamarina', 'amarillo', 'rosa', 'verde', 'violeta', 'rojo')),
	CONSTRAINT "proyectos_freelance_con_cliente_check" CHECK ("proyectos"."tipo" <> 'freelance' or "proyectos"."cliente_id" is not null),
	CONSTRAINT "proyectos_fechas_check" CHECK ("proyectos"."fecha_limite" is null or "proyectos"."fecha_limite" >= "proyectos"."fecha_inicio")
);
--> statement-breakpoint
CREATE TABLE "tareas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"fase_id" uuid,
	"titulo" text NOT NULL,
	"descripcion" text,
	"tipo" text NOT NULL,
	"estado" text NOT NULL,
	"fecha_inicio" date NOT NULL,
	"fecha_fin" date NOT NULL,
	"avance" smallint NOT NULL,
	"minutos_estimados" integer,
	"minutos_reales" integer DEFAULT 0 NOT NULL,
	"orden" integer NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	"archivado_en" timestamp with time zone,
	CONSTRAINT "tareas_tipo_check" CHECK ("tareas"."tipo" in ('tarea', 'hito')),
	CONSTRAINT "tareas_estado_check" CHECK ("tareas"."estado" in ('por_hacer', 'en_curso', 'bloqueada', 'hecha')),
	CONSTRAINT "tareas_fechas_check" CHECK ("tareas"."fecha_fin" >= "tareas"."fecha_inicio"),
	CONSTRAINT "tareas_hito_un_dia_check" CHECK ("tareas"."tipo" <> 'hito' or "tareas"."fecha_fin" = "tareas"."fecha_inicio"),
	CONSTRAINT "tareas_avance_check" CHECK ("tareas"."avance" between 0 and 100),
	CONSTRAINT "tareas_hecha_completa_check" CHECK ("tareas"."estado" <> 'hecha' or "tareas"."avance" = 100),
	CONSTRAINT "tareas_minutos_check" CHECK ("tareas"."minutos_reales" >= 0 and ("tareas"."minutos_estimados" is null or "tareas"."minutos_estimados" >= 0))
);
--> statement-breakpoint
ALTER TABLE "fases" ADD CONSTRAINT "fases_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proyectos" ADD CONSTRAINT "proyectos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_fase_id_fases_id_fk" FOREIGN KEY ("fase_id") REFERENCES "public"."fases"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clientes_nombre_idx" ON "clientes" USING btree (lower("nombre"));--> statement-breakpoint
CREATE INDEX "fases_proyecto_idx" ON "fases" USING btree ("proyecto_id","orden");--> statement-breakpoint
CREATE INDEX "proyectos_cliente_idx" ON "proyectos" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "tareas_proyecto_orden_idx" ON "tareas" USING btree ("proyecto_id","orden");--> statement-breakpoint
CREATE INDEX "tareas_fechas_idx" ON "tareas" USING btree ("fecha_inicio","fecha_fin");--> statement-breakpoint
CREATE INDEX "tareas_actualizado_idx" ON "tareas" USING btree ("actualizado_en");