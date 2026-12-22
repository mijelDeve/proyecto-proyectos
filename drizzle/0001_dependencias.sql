CREATE TABLE "dependencias" (
	"id" uuid PRIMARY KEY NOT NULL,
	"proyecto_id" uuid NOT NULL,
	"tarea_previa_id" uuid NOT NULL,
	"tarea_siguiente_id" uuid NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	"archivado_en" timestamp with time zone,
	CONSTRAINT "dependencias_distintas_check" CHECK ("dependencias"."tarea_previa_id" <> "dependencias"."tarea_siguiente_id")
);
--> statement-breakpoint
ALTER TABLE "dependencias" ADD CONSTRAINT "dependencias_proyecto_id_proyectos_id_fk" FOREIGN KEY ("proyecto_id") REFERENCES "public"."proyectos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias" ADD CONSTRAINT "dependencias_tarea_previa_id_tareas_id_fk" FOREIGN KEY ("tarea_previa_id") REFERENCES "public"."tareas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias" ADD CONSTRAINT "dependencias_tarea_siguiente_id_tareas_id_fk" FOREIGN KEY ("tarea_siguiente_id") REFERENCES "public"."tareas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dependencias_par_vigente_idx" ON "dependencias" USING btree ("tarea_previa_id","tarea_siguiente_id") WHERE "dependencias"."archivado_en" is null;--> statement-breakpoint
CREATE INDEX "dependencias_proyecto_idx" ON "dependencias" USING btree ("proyecto_id");