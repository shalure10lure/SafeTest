import { MigrationInterface, QueryRunner } from 'typeorm';

// Puntaje uniforme por pregunta de cada tema en una evaluación aleatoria.
// Cuando es NULL, el puntaje se deriva repartiendo el total configurado entre
// todas las preguntas que recibe cada estudiante.
export class PuntajePreguntaAleatorio1795400000000
  implements MigrationInterface
{
  name = 'PuntajePreguntaAleatorio1795400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "examen_tema" ADD COLUMN IF NOT EXISTS "puntaje_por_pregunta" numeric`,
    );

    await queryRunner.query(
      `ALTER TABLE "examen_tema" ADD CONSTRAINT "CHK_examen_tema_puntaje_por_pregunta" CHECK ("puntaje_por_pregunta" IS NULL OR "puntaje_por_pregunta" > 0)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "examen_tema" DROP CONSTRAINT IF EXISTS "CHK_examen_tema_puntaje_por_pregunta"`,
    );

    await queryRunner.query(
      `ALTER TABLE "examen_tema" DROP COLUMN IF EXISTS "puntaje_por_pregunta"`,
    );
  }
}
