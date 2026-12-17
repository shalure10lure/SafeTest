import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Persistencia separada para rendiciones presenciales grupales. */
export class RendicionPresencialGrupal1795700000001 implements MigrationInterface {
  name = 'RendicionPresencialGrupal1795700000001';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "rendicion_presencial_grupal" (
      "rendicion_id" SERIAL PRIMARY KEY,
      "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
      "equipo_grupal_id" integer NOT NULL REFERENCES "equipo_grupal"("equipo_grupal_id") ON DELETE CASCADE,
      "estudiante_id" integer REFERENCES "estudiante"("estudiante_id") ON DELETE CASCADE,
      "alcance" varchar(12) NOT NULL CHECK ("alcance" IN ('compartida','individual')),
      "estado" varchar(12) NOT NULL DEFAULT 'en_curso' CHECK ("estado" IN ('en_curso','entregada','cerrada')),
      "iniciada_en" timestamptz NOT NULL DEFAULT now(),
      "entregada_en" timestamptz,
      "cerrada_en" timestamptz,
      CONSTRAINT "CHK_rpg_propietario" CHECK (
        ("alcance" = 'compartida' AND "estudiante_id" IS NULL) OR
        ("alcance" = 'individual' AND "estudiante_id" IS NOT NULL)
      )
    )`);
    await q.query(`CREATE UNIQUE INDEX "UX_rpg_compartida"
      ON "rendicion_presencial_grupal" ("evaluacion_grupal_id", "equipo_grupal_id")
      WHERE "alcance" = 'compartida'`);
    await q.query(`CREATE UNIQUE INDEX "UX_rpg_individual"
      ON "rendicion_presencial_grupal" ("evaluacion_grupal_id", "equipo_grupal_id", "estudiante_id")
      WHERE "alcance" = 'individual'`);
    await q.query(`CREATE INDEX "IX_rpg_vencimiento"
      ON "rendicion_presencial_grupal" ("estado", "cerrada_en")`);

    await q.query(`CREATE TABLE "respuesta_presencial_grupal" (
      "respuesta_id" SERIAL PRIMARY KEY,
      "asignacion_id" integer NOT NULL REFERENCES "asignacion_pregunta_grupal"("asignacion_id") ON DELETE CASCADE,
      "contenido" jsonb NOT NULL DEFAULT '{}'::jsonb,
      "version" integer NOT NULL DEFAULT 1 CHECK ("version" > 0),
      "actualizada_por_id" integer REFERENCES "estudiante"("estudiante_id") ON DELETE RESTRICT,
      "actualizada_en" timestamptz NOT NULL DEFAULT now(),
      "puntaje_obtenido" numeric(8,2) CHECK ("puntaje_obtenido" IS NULL OR "puntaje_obtenido" >= 0),
      "detalle_puntaje" jsonb,
      "retroalimentacion" text,
      "estado_correccion" varchar(16) NOT NULL DEFAULT 'pendiente'
        CHECK ("estado_correccion" IN ('pendiente','automatica','revision','ia_pendiente','ia_lista','ia_aceptada','manual')),
      "ia_propuesta" jsonb
    )`);
    await q.query(`CREATE UNIQUE INDEX "UX_respuesta_presencial_asignacion"
      ON "respuesta_presencial_grupal" ("asignacion_id")`);
    await q.query(`CREATE INDEX "IX_respuesta_presencial_estado"
      ON "respuesta_presencial_grupal" ("estado_correccion")`);

    await q.query(`CREATE TABLE "respuesta_imagen_presencial_grupal" (
      "imagen_id" uuid PRIMARY KEY,
      "respuesta_id" integer NOT NULL REFERENCES "respuesta_presencial_grupal"("respuesta_id") ON DELETE CASCADE,
      "letra" varchar(20) NOT NULL,
      "clave" varchar(200) NOT NULL UNIQUE,
      "mime_type" varchar(30) NOT NULL CHECK ("mime_type" IN ('image/png','image/jpeg','image/webp')),
      "bytes" integer NOT NULL CHECK ("bytes" > 0),
      "creada_en" timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query(`CREATE INDEX "IX_foto_respuesta_presencial"
      ON "respuesta_imagen_presencial_grupal" ("respuesta_id", "letra")`);

    await q.query(`INSERT INTO "rendicion_presencial_grupal"
      ("evaluacion_grupal_id", "equipo_grupal_id", "estudiante_id", "alcance", "estado", "iniciada_en")
      SELECT DISTINCT a."evaluacion_grupal_id", a."equipo_grupal_id", NULL::integer, 'compartida', 'en_curso',
        COALESCE(e."disponible_desde", now())
      FROM "asignacion_pregunta_grupal" a
      JOIN "evaluacion_grupal" e ON e."evaluacion_grupal_id" = a."evaluacion_grupal_id"
      WHERE a."estudiante_id" IS NULL`);
    await q.query(`INSERT INTO "rendicion_presencial_grupal"
      ("evaluacion_grupal_id", "equipo_grupal_id", "estudiante_id", "alcance", "estado", "iniciada_en")
      SELECT DISTINCT a."evaluacion_grupal_id", a."equipo_grupal_id", a."estudiante_id", 'individual', 'en_curso',
        COALESCE(e."disponible_desde", now())
      FROM "asignacion_pregunta_grupal" a
      JOIN "evaluacion_grupal" e ON e."evaluacion_grupal_id" = a."evaluacion_grupal_id"
      WHERE a."estudiante_id" IS NOT NULL`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "respuesta_imagen_presencial_grupal"`);
    await q.query(`DROP TABLE "respuesta_presencial_grupal"`);
    await q.query(`DROP TABLE "rendicion_presencial_grupal"`);
  }
}

