import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * La corrección con IA guarda, cuando el estudiante adjuntó fotos, una lectura
 * de la foto, si coincide con lo escrito y una valoración del procedimiento.
 */
export class AnalisisFotoCorreccion1795500000000
  implements MigrationInterface
{
  name = 'AnalisisFotoCorreccion1795500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "correccion_ia" ADD COLUMN IF NOT EXISTS "analisis_foto" jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "correccion_ia" DROP COLUMN IF EXISTS "analisis_foto"`,
    );
  }
}
