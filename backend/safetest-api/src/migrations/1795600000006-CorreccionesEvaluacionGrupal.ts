import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Bitácora de correcciones excepcionales sobre evaluaciones grupales ya publicadas. */
export class CorreccionesEvaluacionGrupal1795600000006 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE IF NOT EXISTS "correccion_evaluacion_grupal" (
        "correccion_id" SERIAL PRIMARY KEY,
        "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
        "docente_id" integer NOT NULL,
        "motivo" varchar(400) NOT NULL,
        "cambios" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "creado_en" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await q.query(
      'CREATE INDEX IF NOT EXISTS "idx_correccion_evaluacion_grupal" ON "correccion_evaluacion_grupal" ("evaluacion_grupal_id", "creado_en")',
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE IF EXISTS "correccion_evaluacion_grupal"');
  }
}
