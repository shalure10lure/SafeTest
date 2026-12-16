import type { MigrationInterface, QueryRunner } from 'typeorm';

export class EntregaCodigo1797000002000 implements MigrationInterface {
  name = 'EntregaCodigo1797000002000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "entrega_codigo" (
      "estudiante_id" integer NOT NULL,
      "examen_id" integer NOT NULL,
      "pregunta_id" integer NOT NULL,
      "letra" varchar NOT NULL,
      "borrador" jsonb,
      "configuracion" jsonb,
      "puntaje_max" numeric,
      "estado" varchar NOT NULL DEFAULT 'pendiente',
      "motivo" varchar,
      "entregado_en" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "PK_entrega_codigo" PRIMARY KEY ("estudiante_id", "examen_id", "pregunta_id", "letra"),
      CONSTRAINT "FK_entrega_codigo_respuesta" FOREIGN KEY ("estudiante_id", "examen_id", "pregunta_id", "letra")
        REFERENCES "respuesta_inciso" ("estudiante_id", "examen_id", "pregunta_id", "letra") ON DELETE CASCADE,
      CONSTRAINT "CHK_entrega_codigo_estado" CHECK (("estado" = 'pendiente' AND "motivo" IS NULL AND "configuracion" IS NOT NULL AND "puntaje_max" IS NOT NULL) OR ("estado" = 'requiere_revision' AND "motivo" IS NOT NULL)),
      CONSTRAINT "CHK_entrega_codigo_maximo" CHECK ("puntaje_max" IS NULL OR "puntaje_max" > 0)
    )`);
    await queryRunner.query(`CREATE INDEX "IDX_entrega_codigo_pendientes" ON "entrega_codigo" ("estado", "entregado_en")`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "entrega_codigo"');
  }
}
