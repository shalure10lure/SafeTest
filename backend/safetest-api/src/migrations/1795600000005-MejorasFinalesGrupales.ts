import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * - tarea_equipo.descripcion: el detalle de una tarea deja de mezclarse con el título (200 caracteres).
 * - calificacion_equipo.ia_detalle: desglose por criterio de la propuesta de la IA (evidencias y advertencias).
 */
export class MejorasFinalesGrupales1795600000005 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "tarea_equipo" ADD COLUMN IF NOT EXISTS "descripcion" text');
    await q.query('ALTER TABLE "calificacion_equipo" ADD COLUMN IF NOT EXISTS "ia_detalle" jsonb');
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "calificacion_equipo" DROP COLUMN IF EXISTS "ia_detalle"');
    await q.query('ALTER TABLE "tarea_equipo" DROP COLUMN IF EXISTS "descripcion"');
  }
}
