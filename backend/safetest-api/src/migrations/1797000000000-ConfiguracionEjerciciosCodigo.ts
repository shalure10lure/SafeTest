import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Solo añade tablas. No altera los tipos de respuesta existentes. */
export class ConfiguracionEjerciciosCodigo1797000000000 implements MigrationInterface {
  name = 'ConfiguracionEjerciciosCodigo1797000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "ejercicio_codigo" (
        "ejercicio_id" SERIAL NOT NULL,
        "pregunta_id" integer NOT NULL,
        "letra" character varying NOT NULL,
        "lenguajes_permitidos" text[] NOT NULL,
        "codigo_inicial" jsonb NOT NULL DEFAULT '{}'::jsonb,
        CONSTRAINT "PK_ejercicio_codigo" PRIMARY KEY ("ejercicio_id"),
        CONSTRAINT "UQ_ejercicio_codigo_inciso" UNIQUE ("pregunta_id", "letra"),
        CONSTRAINT "FK_ejercicio_codigo_inciso" FOREIGN KEY ("pregunta_id", "letra")
          REFERENCES "inciso" ("pregunta_id", "letra") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "CHK_ejercicio_codigo_lenguajes" CHECK (
          cardinality("lenguajes_permitidos") BETWEEN 1 AND 2
          AND "lenguajes_permitidos" <@ ARRAY['python3','cpp']::text[]
          AND array_position("lenguajes_permitidos", NULL) IS NULL
          AND (cardinality("lenguajes_permitidos") = 1 OR "lenguajes_permitidos"[1] <> "lenguajes_permitidos"[2])
        ),
        CONSTRAINT "CHK_ejercicio_codigo_inicial" CHECK (jsonb_typeof("codigo_inicial") = 'object')
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "caso_prueba_codigo" (
        "caso_id" SERIAL NOT NULL,
        "ejercicio_id" integer NOT NULL,
        "orden" integer NOT NULL,
        "entrada" text NOT NULL,
        "salida_esperada" text NOT NULL,
        "peso" integer NOT NULL,
        "es_publico" boolean NOT NULL DEFAULT false,
        CONSTRAINT "PK_caso_prueba_codigo" PRIMARY KEY ("caso_id"),
        CONSTRAINT "UQ_caso_prueba_codigo_orden" UNIQUE ("ejercicio_id", "orden"),
        CONSTRAINT "FK_caso_prueba_codigo_ejercicio" FOREIGN KEY ("ejercicio_id")
          REFERENCES "ejercicio_codigo" ("ejercicio_id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "CHK_caso_prueba_codigo_orden" CHECK ("orden" BETWEEN 1 AND 10),
        CONSTRAINT "CHK_caso_prueba_codigo_peso" CHECK ("peso" BETWEEN 1 AND 100),
        CONSTRAINT "CHK_caso_prueba_codigo_entrada" CHECK (octet_length("entrada") <= 10000),
        CONSTRAINT "CHK_caso_prueba_codigo_salida" CHECK (octet_length("salida_esperada") <= 10000)
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // El orden inverso respeta las claves foráneas. Borra las configuraciones.
    await queryRunner.query('DROP TABLE "caso_prueba_codigo"');
    await queryRunner.query('DROP TABLE "ejercicio_codigo"');
  }
}
