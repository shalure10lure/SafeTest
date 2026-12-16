import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CorreccionCodigo1797000003000 implements MigrationInterface {
  name = 'CorreccionCodigo1797000003000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "entrega_codigo" DROP CONSTRAINT "CHK_entrega_codigo_estado",
      ADD COLUMN "resultados" jsonb NOT NULL DEFAULT '[]'::jsonb,
      ADD COLUMN "intentos" integer NOT NULL DEFAULT 0,
      ADD COLUMN "siguiente_intento_en" timestamptz NOT NULL DEFAULT now(),
      ADD COLUMN "lease_token" uuid,
      ADD COLUMN "lease_hasta" timestamptz,
      ADD COLUMN "porcentaje" integer,
      ADD COLUMN "calificado_en" timestamptz,
      ADD CONSTRAINT "CHK_entrega_codigo_estado" CHECK (("estado" IN ('pendiente','procesando','calificada') AND "motivo" IS NULL AND "configuracion" IS NOT NULL AND "puntaje_max" IS NOT NULL) OR ("estado" = 'requiere_revision' AND "motivo" IS NOT NULL)),
      ADD CONSTRAINT "CHK_entrega_codigo_lease" CHECK (("estado" = 'procesando' AND "lease_token" IS NOT NULL AND "lease_hasta" IS NOT NULL) OR ("estado" <> 'procesando' AND "lease_token" IS NULL AND "lease_hasta" IS NULL)),
      ADD CONSTRAINT "CHK_entrega_codigo_progreso" CHECK (jsonb_typeof("resultados") = 'array' AND jsonb_array_length("resultados") <= 10 AND "intentos" BETWEEN 0 AND 3 AND (("estado" = 'calificada' AND "porcentaje" IS NOT NULL AND "porcentaje" BETWEEN 0 AND 100 AND "calificado_en" IS NOT NULL) OR ("estado" <> 'calificada' AND "porcentaje" IS NULL AND "calificado_en" IS NULL)))`);
  }
  async down(q: QueryRunner): Promise<void> {
    const filas = await q.query(`SELECT 1 FROM "entrega_codigo" WHERE "estado" IN ('procesando','calificada') OR "intentos" > 0 OR "resultados" <> '[]'::jsonb LIMIT 1`);
    if (filas.length) throw new Error('No revertir: existen entregas procesadas. Conserva sus resultados.');
    await q.query(`ALTER TABLE "entrega_codigo" DROP CONSTRAINT "CHK_entrega_codigo_progreso", DROP CONSTRAINT "CHK_entrega_codigo_lease", DROP CONSTRAINT "CHK_entrega_codigo_estado",
      DROP COLUMN "resultados", DROP COLUMN "intentos", DROP COLUMN "siguiente_intento_en", DROP COLUMN "lease_token", DROP COLUMN "lease_hasta", DROP COLUMN "porcentaje", DROP COLUMN "calificado_en",
      ADD CONSTRAINT "CHK_entrega_codigo_estado" CHECK (("estado" = 'pendiente' AND "motivo" IS NULL AND "configuracion" IS NOT NULL AND "puntaje_max" IS NOT NULL) OR ("estado" = 'requiere_revision' AND "motivo" IS NOT NULL))`);
  }
}
