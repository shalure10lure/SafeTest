import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Estados de lease para la corrección IA de respuestas presenciales grupales. */
export class EstadosCorreccionPresencialGrupal1795700000002
  implements MigrationInterface
{
  name = 'EstadosCorreccionPresencialGrupal1795700000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "respuesta_presencial_grupal"
      DROP CONSTRAINT "respuesta_presencial_grupal_estado_correccion_check"
    `);
    await queryRunner.query(`
      ALTER TABLE "respuesta_presencial_grupal"
      ADD CONSTRAINT "CHK_respuesta_presencial_estado_correccion"
      CHECK ("estado_correccion" IN (
        'pendiente', 'automatica', 'revision', 'ia_pendiente',
        'ia_procesando', 'ia_lista', 'ia_aceptada', 'manual'
      ))
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "respuesta_presencial_grupal"
      DROP CONSTRAINT "CHK_respuesta_presencial_estado_correccion"
    `);
    await queryRunner.query(`
      ALTER TABLE "respuesta_presencial_grupal"
      ADD CONSTRAINT "respuesta_presencial_grupal_estado_correccion_check"
      CHECK ("estado_correccion" IN (
        'pendiente', 'automatica', 'revision', 'ia_pendiente',
        'ia_lista', 'ia_aceptada', 'manual'
      ))
    `);
  }
}
