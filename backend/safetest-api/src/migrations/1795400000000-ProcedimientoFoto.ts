import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Foto del procedimiento: el docente marca qué preguntas la piden y el
 * estudiante adjunta hasta 3 imágenes por inciso.
 */
export class ProcedimientoFoto1795400000000 implements MigrationInterface {
  name = 'ProcedimientoFoto1795400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "pregunta"
        ADD COLUMN IF NOT EXISTS "requiere_procedimiento" boolean NOT NULL DEFAULT false
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "respuesta_imagen" (
        "imagen_id" uuid NOT NULL,
        "estudiante_id" integer NOT NULL,
        "examen_id" integer NOT NULL,
        "pregunta_id" integer NOT NULL,
        "letra" character varying NOT NULL,
        "clave" character varying(200) NOT NULL,
        "mime_type" character varying(30) NOT NULL,
        "bytes" integer NOT NULL,
        "creada_en" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_respuesta_imagen" PRIMARY KEY ("imagen_id"),
        CONSTRAINT "FK_respuesta_imagen_rendicion"
          FOREIGN KEY ("examen_id", "estudiante_id")
          REFERENCES "rendicion"("examen_id", "estudiante_id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_respuesta_imagen_inciso"
        ON "respuesta_imagen" ("examen_id", "estudiante_id", "pregunta_id", "letra")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_respuesta_imagen_inciso"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "respuesta_imagen"`);
    await queryRunner.query(
      `ALTER TABLE "pregunta" DROP COLUMN IF EXISTS "requiere_procedimiento"`,
    );
  }
}
