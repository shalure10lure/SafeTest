import type { MigrationInterface, QueryRunner } from 'typeorm';

export class BorradorCodigo1797000001000 implements MigrationInterface {
  name = 'BorradorCodigo1797000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "respuesta_inciso" ADD COLUMN "borrador_codigo" jsonb`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "respuesta_inciso" DROP COLUMN "borrador_codigo"`);
  }
}
