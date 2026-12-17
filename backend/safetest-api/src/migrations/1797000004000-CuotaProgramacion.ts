import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Registro técnico de consumo, sin código, entradas, salidas ni claves de API. */
export class CuotaProgramacion1797000004000 implements MigrationInterface {
  name = 'CuotaProgramacion1797000004000';
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "cuota_programacion" (
      "id" uuid PRIMARY KEY,
      "usuario" varchar(64) NOT NULL,
      "creado_en" timestamptz NOT NULL DEFAULT clock_timestamp(),
      "reserva_hasta" timestamptz,
      CONSTRAINT "CHK_cuota_programacion_usuario" CHECK ("usuario" ~ '^(docente|estudiante):[1-9][0-9]*$' OR "usuario" = 'worker:programacion')
    )`);
    await q.query('CREATE INDEX "IDX_cuota_programacion_fecha" ON "cuota_programacion" ("creado_en")');
    await q.query('CREATE INDEX "IDX_cuota_programacion_usuario_fecha" ON "cuota_programacion" ("usuario", "creado_en")');
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE "cuota_programacion"');
  }
}
