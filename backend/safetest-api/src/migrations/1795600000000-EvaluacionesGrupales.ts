import { MigrationInterface, QueryRunner } from 'typeorm';

// Evaluaciones grupales: equipos, preguntas, respuestas, entregas por equipo,
// notas grupales/individuales y valoraciones entre compañeros.
// No modifica ninguna tabla existente: las evaluaciones individuales siguen
// funcionando exactamente igual.
export class EvaluacionesGrupales1795600000000 implements MigrationInterface {
  name = 'EvaluacionesGrupales1795600000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE "evaluacion_grupal" (
        "evaluacion_grupal_id" SERIAL PRIMARY KEY,
        "docente_id" integer NOT NULL REFERENCES "docente"("docente_id") ON DELETE CASCADE,
        "paralelo_id" integer NOT NULL REFERENCES "paralelo"("paralelo_id") ON DELETE CASCADE,
        "titulo" varchar(200) NOT NULL,
        "descripcion" text,
        "instrucciones" text,
        "rubrica" text,
        "modalidad" varchar(12) NOT NULL DEFAULT 'documento',
        "modo_respuesta" varchar(12) NOT NULL DEFAULT 'colaborativa',
        "integrantes_por_equipo" integer NOT NULL DEFAULT 3,
        "ver_otros_equipos" boolean NOT NULL DEFAULT false,
        "equipos_bloqueados" boolean NOT NULL DEFAULT false,
        "evaluacion_pares" boolean NOT NULL DEFAULT true,
        "ponderacion_grupal" integer NOT NULL DEFAULT 70,
        "disponible_desde" timestamptz,
        "disponible_hasta" timestamptz,
        "estado" varchar(12) NOT NULL DEFAULT 'borrador',
        "calificaciones_publicadas_en" timestamptz,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_eg_modalidad" CHECK ("modalidad" IN ('documento','preguntas','mixta')),
        CONSTRAINT "CHK_eg_modo_respuesta" CHECK ("modo_respuesta" IN ('colaborativa','individual')),
        CONSTRAINT "CHK_eg_estado" CHECK ("estado" IN ('borrador','publicada')),
        CONSTRAINT "CHK_eg_integrantes" CHECK ("integrantes_por_equipo" BETWEEN 2 AND 10),
        CONSTRAINT "CHK_eg_ponderacion" CHECK ("ponderacion_grupal" BETWEEN 0 AND 100),
        CONSTRAINT "CHK_eg_fechas" CHECK ("disponible_desde" IS NULL OR "disponible_hasta" IS NULL OR "disponible_hasta" > "disponible_desde")
      )`);
    await q.query(`CREATE INDEX "IDX_eg_docente" ON "evaluacion_grupal" ("docente_id")`);
    await q.query(`CREATE INDEX "IDX_eg_paralelo" ON "evaluacion_grupal" ("paralelo_id")`);

    await q.query(`
      CREATE TABLE "equipo_grupal" (
        "equipo_grupal_id" SERIAL PRIMARY KEY,
        "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
        "nombre" varchar(100) NOT NULL,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_equipo_nombre" UNIQUE ("evaluacion_grupal_id", "nombre")
      )`);

    await q.query(`
      CREATE TABLE "equipo_integrante" (
        "equipo_grupal_id" integer NOT NULL REFERENCES "equipo_grupal"("equipo_grupal_id") ON DELETE CASCADE,
        "estudiante_id" integer NOT NULL REFERENCES "estudiante"("estudiante_id") ON DELETE CASCADE,
        "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
        PRIMARY KEY ("equipo_grupal_id", "estudiante_id"),
        CONSTRAINT "UQ_integrante_por_evaluacion" UNIQUE ("evaluacion_grupal_id", "estudiante_id")
      )`);

    await q.query(`
      CREATE TABLE "pregunta_grupal" (
        "pregunta_grupal_id" SERIAL PRIMARY KEY,
        "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
        "enunciado" text NOT NULL,
        "puntaje" numeric(6,2) NOT NULL DEFAULT 1 CHECK ("puntaje" > 0),
        "orden" integer NOT NULL DEFAULT 1
      )`);
    await q.query(`CREATE INDEX "IDX_pg_evaluacion" ON "pregunta_grupal" ("evaluacion_grupal_id")`);

    await q.query(`
      CREATE TABLE "respuesta_grupal" (
        "respuesta_grupal_id" SERIAL PRIMARY KEY,
        "pregunta_grupal_id" integer NOT NULL REFERENCES "pregunta_grupal"("pregunta_grupal_id") ON DELETE CASCADE,
        "equipo_grupal_id" integer NOT NULL REFERENCES "equipo_grupal"("equipo_grupal_id") ON DELETE CASCADE,
        "estudiante_id" integer REFERENCES "estudiante"("estudiante_id") ON DELETE CASCADE,
        "texto" text NOT NULL DEFAULT '',
        "version" integer NOT NULL DEFAULT 1,
        "actualizado_por_id" integer,
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        "puntaje" numeric(6,2),
        "retroalimentacion" text
      )`);
    // Una respuesta por pregunta y equipo (colaborativa) o por estudiante (individual).
    await q.query(`
      CREATE UNIQUE INDEX "UQ_respuesta_grupal"
      ON "respuesta_grupal" ("pregunta_grupal_id", "equipo_grupal_id", COALESCE("estudiante_id", 0))`);

    await q.query(`
      CREATE TABLE "tarea_equipo" (
        "tarea_equipo_id" SERIAL PRIMARY KEY,
        "equipo_grupal_id" integer NOT NULL REFERENCES "equipo_grupal"("equipo_grupal_id") ON DELETE CASCADE,
        "titulo" varchar(200) NOT NULL,
        "estado" varchar(12) NOT NULL DEFAULT 'pendiente',
        "asignada_a_id" integer REFERENCES "estudiante"("estudiante_id") ON DELETE SET NULL,
        "creada_por_id" integer,
        "creada_en" timestamptz NOT NULL DEFAULT now(),
        "actualizada_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_tarea_estado" CHECK ("estado" IN ('pendiente','en_proceso','completada'))
      )`);
    await q.query(`CREATE INDEX "IDX_tarea_equipo" ON "tarea_equipo" ("equipo_grupal_id")`);

    await q.query(`
      CREATE TABLE "actividad_equipo" (
        "actividad_equipo_id" SERIAL PRIMARY KEY,
        "equipo_grupal_id" integer NOT NULL REFERENCES "equipo_grupal"("equipo_grupal_id") ON DELETE CASCADE,
        "estudiante_id" integer REFERENCES "estudiante"("estudiante_id") ON DELETE SET NULL,
        "tipo" varchar(30) NOT NULL,
        "detalle" varchar(300) NOT NULL,
        "creada_en" timestamptz NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX "IDX_actividad_equipo" ON "actividad_equipo" ("equipo_grupal_id", "creada_en" DESC)`);

    await q.query(`
      CREATE TABLE "entrega_grupal" (
        "entrega_grupal_id" SERIAL PRIMARY KEY,
        "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
        "equipo_grupal_id" integer NOT NULL REFERENCES "equipo_grupal"("equipo_grupal_id") ON DELETE CASCADE,
        "nombre_archivo" varchar(180) NOT NULL,
        "clave_archivo" varchar(255) NOT NULL,
        "mime" varchar(100) NOT NULL,
        "tamano_bytes" integer NOT NULL,
        "texto_extraido" text,
        "entregado_por_id" integer REFERENCES "estudiante"("estudiante_id") ON DELETE SET NULL,
        "entregado_en" timestamptz NOT NULL DEFAULT now(),
        "version" integer NOT NULL DEFAULT 1,
        CONSTRAINT "UQ_entrega_equipo" UNIQUE ("evaluacion_grupal_id", "equipo_grupal_id")
      )`);

    await q.query(`
      CREATE TABLE "calificacion_equipo" (
        "calificacion_equipo_id" SERIAL PRIMARY KEY,
        "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
        "equipo_grupal_id" integer NOT NULL REFERENCES "equipo_grupal"("equipo_grupal_id") ON DELETE CASCADE,
        "nota_grupal" numeric(5,2) CHECK ("nota_grupal" IS NULL OR "nota_grupal" BETWEEN 0 AND 100),
        "observaciones" text,
        "nota_origen" varchar(12),
        "calificada_en" timestamptz,
        "ia_estado" varchar(15) NOT NULL DEFAULT 'sin_solicitar',
        "ia_puntaje" numeric(5,2),
        "ia_valoracion" text,
        "ia_explicacion" text,
        "ia_errores" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "ia_confianza" numeric(4,3),
        "ia_proveedor" varchar(30),
        "ia_modelo" varchar(80),
        "ia_solicitada_en" timestamptz,
        "ia_entrega_version" integer,
        "ia_mensaje_error" text,
        CONSTRAINT "UQ_calificacion_equipo" UNIQUE ("evaluacion_grupal_id", "equipo_grupal_id"),
        CONSTRAINT "CHK_ce_ia_estado" CHECK ("ia_estado" IN ('sin_solicitar','procesando','lista','error'))
      )`);

    await q.query(`
      CREATE TABLE "calificacion_individual" (
        "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
        "estudiante_id" integer NOT NULL REFERENCES "estudiante"("estudiante_id") ON DELETE CASCADE,
        "nota_individual" numeric(5,2) CHECK ("nota_individual" IS NULL OR "nota_individual" BETWEEN 0 AND 100),
        "observaciones" text,
        "calificada_en" timestamptz,
        PRIMARY KEY ("evaluacion_grupal_id", "estudiante_id")
      )`);

    await q.query(`
      CREATE TABLE "valoracion_par" (
        "evaluacion_grupal_id" integer NOT NULL REFERENCES "evaluacion_grupal"("evaluacion_grupal_id") ON DELETE CASCADE,
        "evaluador_id" integer NOT NULL REFERENCES "estudiante"("estudiante_id") ON DELETE CASCADE,
        "evaluado_id" integer NOT NULL REFERENCES "estudiante"("estudiante_id") ON DELETE CASCADE,
        "puntaje" smallint NOT NULL CHECK ("puntaje" BETWEEN 1 AND 5),
        "comentario" varchar(500),
        "actualizada_en" timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY ("evaluacion_grupal_id", "evaluador_id", "evaluado_id")
      )`);
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const tabla of [
      'valoracion_par',
      'calificacion_individual',
      'calificacion_equipo',
      'entrega_grupal',
      'actividad_equipo',
      'tarea_equipo',
      'respuesta_grupal',
      'pregunta_grupal',
      'equipo_integrante',
      'equipo_grupal',
      'evaluacion_grupal',
    ]) {
      await q.query(`DROP TABLE IF EXISTS "${tabla}"`);
    }
  }
}
