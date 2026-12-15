import { MigrationInterface, QueryRunner } from 'typeorm';

// - Documento guía del docente (PDF/DOCX/TXT) en la evaluación.
// - Modo de respuesta por pregunta (equipo o cada integrante).
// - Entrega individual por integrante (respuestas individuales y valoraciones).
// - Avisos del docente a los estudiantes cuando edita una evaluación publicada.
export class EvaluacionGrupalFase11795600000003 implements MigrationInterface {
  name = 'EvaluacionGrupalFase11795600000003';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "evaluacion_grupal"
      ADD COLUMN "guia_nombre" varchar(180),
      ADD COLUMN "guia_clave" varchar(255),
      ADD COLUMN "guia_mime" varchar(100),
      ADD COLUMN "guia_tamano" integer,
      ADD COLUMN "guia_texto" text`);

    await q.query(`ALTER TABLE "pregunta_grupal"
      ADD COLUMN "modo_respuesta" varchar(12) NOT NULL DEFAULT 'colaborativa'`);
    await q.query(`ALTER TABLE "pregunta_grupal"
      ADD CONSTRAINT "CHK_pg_modo" CHECK ("modo_respuesta" IN ('colaborativa','individual'))`);
    // Las preguntas existentes heredan el modo que tenía la evaluación.
    await q.query(`UPDATE "pregunta_grupal" p SET "modo_respuesta" = e."modo_respuesta"
      FROM "evaluacion_grupal" e WHERE e."evaluacion_grupal_id" = p."evaluacion_grupal_id"`);

    await q.query(`ALTER TABLE "equipo_integrante" ADD COLUMN "entregado_en" timestamptz`);

    await q.query(`CREATE TABLE "aviso_evaluacion_grupal" (
      "aviso_id" SERIAL PRIMARY KEY,
      "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
      "mensaje" varchar(600) NOT NULL,
      "creado_en" timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query(`CREATE INDEX "IDX_aviso_eg" ON "aviso_evaluacion_grupal" ("evaluacion_grupal_id", "creado_en" DESC)`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "aviso_evaluacion_grupal"`);
    await q.query(`ALTER TABLE "equipo_integrante" DROP COLUMN "entregado_en"`);
    await q.query(`ALTER TABLE "pregunta_grupal" DROP CONSTRAINT "CHK_pg_modo"`);
    await q.query(`ALTER TABLE "pregunta_grupal" DROP COLUMN "modo_respuesta"`);
    await q.query(`ALTER TABLE "evaluacion_grupal"
      DROP COLUMN "guia_texto", DROP COLUMN "guia_tamano", DROP COLUMN "guia_mime",
      DROP COLUMN "guia_clave", DROP COLUMN "guia_nombre"`);
  }
}
