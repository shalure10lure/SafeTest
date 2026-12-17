import { MigrationInterface, QueryRunner } from 'typeorm';

// Entrega final del equipo: al entregar, el trabajo queda bloqueado.
export class EntregaFinalEquipo1795600000002 implements MigrationInterface {
  name = 'EntregaFinalEquipo1795600000002';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "equipo_grupal" ADD COLUMN "entregado_en" timestamptz`);
    await q.query(
      `ALTER TABLE "equipo_grupal" ADD COLUMN "entregado_por_id" integer REFERENCES "estudiante"("estudiante_id") ON DELETE SET NULL`,
    );
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "equipo_grupal" DROP COLUMN "entregado_por_id"`);
    await q.query(`ALTER TABLE "equipo_grupal" DROP COLUMN "entregado_en"`);
  }
}
