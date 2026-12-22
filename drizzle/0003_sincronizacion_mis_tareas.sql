CREATE TABLE "copias_en_mis_tareas" (
	"tarea_id" uuid PRIMARY KEY NOT NULL,
	"id_remoto" text,
	"carga" text,
	"error" text,
	"actualizado_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "estado_de_sincronizacion" (
	"clave" text PRIMARY KEY NOT NULL,
	"valor" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "copias_en_mis_tareas" ADD CONSTRAINT "copias_en_mis_tareas_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;