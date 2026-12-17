import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Examen grupal presencial: configuración, snapshot y asignaciones. Solo añade. */
export class ExamenPresencialGrupal1795700000000 implements MigrationInterface {
  name = 'ExamenPresencialGrupal1795700000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "evaluacion_grupal"
      ADD COLUMN "formato" varchar(12) NOT NULL DEFAULT 'trabajo',
      ADD COLUMN "distribucion" varchar(12),
      ADD COLUMN "modo_seleccion" varchar(12),
      ADD CONSTRAINT "CHK_eg_formato" CHECK ("formato" IN ('trabajo','presencial')),
      ADD CONSTRAINT "CHK_eg_distribucion" CHECK ("distribucion" IN ('compartida','individual','mixta')),
      ADD CONSTRAINT "CHK_eg_modo_seleccion" CHECK ("modo_seleccion" IN ('manual','aleatorio'))`);

    const evaluacion = `"evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE`;

    await q.query(`CREATE TABLE "criterio_grupal" (
      "criterio_grupal_id" SERIAL PRIMARY KEY,
      ${evaluacion},
      "alcance" varchar(12) NOT NULL CHECK ("alcance" IN ('compartida','individual')),
      "tema_id" integer NOT NULL,
      "dificultad" varchar(10),
      "cantidad" integer NOT NULL CHECK ("cantidad" > 0),
      "puntaje" numeric(8,2) CHECK ("puntaje" > 0)
    )`);
    await q.query(`CREATE TABLE "seleccion_pregunta_grupal" (
      ${evaluacion},
      "pregunta_id" integer NOT NULL,
      PRIMARY KEY ("evaluacion_grupal_id", "pregunta_id")
    )`);
    await q.query(`CREATE TABLE "snapshot_pregunta_grupal" (
      "snapshot_id" SERIAL PRIMARY KEY,
      ${evaluacion},
      "pregunta_id" integer NOT NULL,
      "contenido" jsonb NOT NULL,
      CONSTRAINT "UQ_spg_evaluacion_pregunta" UNIQUE ("evaluacion_grupal_id", "pregunta_id")
    )`);
    await q.query(`CREATE TABLE "asignacion_pregunta_grupal" (
      "asignacion_id" SERIAL PRIMARY KEY,
      ${evaluacion},
      "equipo_grupal_id" integer NOT NULL REFERENCES "equipo_grupal"("equipo_grupal_id") ON DELETE CASCADE,
      "estudiante_id" integer REFERENCES "estudiante"("estudiante_id") ON DELETE CASCADE,
      "snapshot_id" integer NOT NULL REFERENCES "snapshot_pregunta_grupal"("snapshot_id") ON DELETE CASCADE,
      "orden" integer NOT NULL,
      "puntaje" numeric(8,2) NOT NULL CHECK ("puntaje" > 0),
      CONSTRAINT "UQ_apg_equipo_snapshot" UNIQUE ("equipo_grupal_id", "snapshot_id")
    )`);
    await q.query(
      `CREATE INDEX "IDX_apg_evaluacion" ON "asignacion_pregunta_grupal" ("evaluacion_grupal_id")`,
    );
    await q.query(`CREATE INDEX "IDX_cg_evaluacion" ON "criterio_grupal" ("evaluacion_grupal_id")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "asignacion_pregunta_grupal"`);
    await q.query(`DROP TABLE "snapshot_pregunta_grupal"`);
    await q.query(`DROP TABLE "seleccion_pregunta_grupal"`);
    await q.query(`DROP TABLE "criterio_grupal"`);
    await q.query(`ALTER TABLE "evaluacion_grupal"
      DROP COLUMN "modo_seleccion", DROP COLUMN "distribucion", DROP COLUMN "formato"`);
  }
}
