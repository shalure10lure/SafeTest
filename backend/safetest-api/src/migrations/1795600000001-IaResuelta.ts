import { MigrationInterface, QueryRunner } from 'typeorm';

// Marca si la propuesta de la IA ya fue resuelta por el docente (aceptada o
// usada para calificar), para que no pueda aceptarse dos veces.
export class IaResuelta1795600000001 implements MigrationInterface {
  name = 'IaResuelta1795600000001';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE "calificacion_equipo" ADD COLUMN "ia_resuelta" boolean NOT NULL DEFAULT false`,
    );
    // Lo que ya tenía una nota originada en la IA cuenta como resuelto.
    await q.query(
      `UPDATE "calificacion_equipo" SET "ia_resuelta" = true WHERE "nota_origen" IN ('ia','ia_editada') AND "ia_estado" = 'lista'`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "calificacion_equipo" DROP COLUMN "ia_resuelta"`);
  }
}
