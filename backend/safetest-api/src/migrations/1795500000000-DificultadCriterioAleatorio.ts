import { MigrationInterface, QueryRunner } from 'typeorm';

// Nivel de dificultad que comparten las preguntas de un criterio aleatorio.
// Las evaluaciones creadas antes de esta columna conservan NULL: su pool puede
// seguir mezclando dificultades para no invalidar borradores existentes.
export class DificultadCriterioAleatorio1795500000000
  implements MigrationInterface
{
  name = 'DificultadCriterioAleatorio1795500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "examen_tema" ADD COLUMN IF NOT EXISTS "dificultad" varchar(10)`,
    );

    await queryRunner.query(
      `ALTER TABLE "examen_tema" ADD CONSTRAINT "CHK_examen_tema_dificultad" CHECK ("dificultad" IS NULL OR "dificultad" IN ('facil', 'media', 'dificil'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "examen_tema" DROP CONSTRAINT IF EXISTS "CHK_examen_tema_dificultad"`,
    );

    await queryRunner.query(
      `ALTER TABLE "examen_tema" DROP COLUMN IF EXISTS "dificultad"`,
    );
  }
}
