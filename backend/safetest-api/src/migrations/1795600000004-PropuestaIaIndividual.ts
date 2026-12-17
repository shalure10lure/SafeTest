import type { MigrationInterface, QueryRunner } from 'typeorm';

export class PropuestaIaIndividual1795600000004 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "calificacion_individual" ADD COLUMN IF NOT EXISTS "ia_propuesta" jsonb');
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "calificacion_individual" DROP COLUMN IF EXISTS "ia_propuesta"');
  }
}
