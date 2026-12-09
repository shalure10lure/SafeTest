import { MigrationInterface, QueryRunner } from 'typeorm';

// Pesos por inciso propios de una evaluación. La columna es opcional: cuando
// falta, la nota mantiene el reparto proporcional del banco. Cuando existe,
// sus claves son las letras de los incisos y la suma debe coincidir con
// `examen_pregunta.puntaje`.
export class PuntajesIncisosExamen1794800000000 implements MigrationInterface {
  name = 'PuntajesIncisosExamen1794800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "examen_pregunta" ADD COLUMN IF NOT EXISTS "puntajes_incisos" jsonb`,
    );

    await queryRunner.query(
      `ALTER TABLE "examen_pregunta" ADD CONSTRAINT "CHK_examen_pregunta_puntajes_incisos_objeto" CHECK ("puntajes_incisos" IS NULL OR jsonb_typeof("puntajes_incisos") = 'object')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "examen_pregunta" DROP CONSTRAINT IF EXISTS "CHK_examen_pregunta_puntajes_incisos_objeto"`,
    );

    await queryRunner.query(
      `ALTER TABLE "examen_pregunta" DROP COLUMN IF EXISTS "puntajes_incisos"`,
    );
  }
}
