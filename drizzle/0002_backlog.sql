ALTER TABLE "tareas" ALTER COLUMN "fecha_inicio" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tareas" ALTER COLUMN "fecha_fin" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_backlog_check" CHECK (("tareas"."fecha_inicio" is null) = ("tareas"."fecha_fin" is null));--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_hito_con_fecha_check" CHECK ("tareas"."tipo" <> 'hito' or "tareas"."fecha_inicio" is not null);