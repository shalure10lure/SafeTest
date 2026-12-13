import 'reflect-metadata';

import { jest } from '@jest/globals';
import { QueryRunner } from 'typeorm';

import { PuntajePreguntaAleatorio1795400000000 } from './1795400000000-PuntajePreguntaAleatorio';

function prepararEjecucion() {
  const consultas: string[] = [];
  const query = jest.fn(async (sql: string) => {
    consultas.push(sql);
    return [];
  });

  return {
    consultas,
    queryRunner: { query } as unknown as QueryRunner,
  };
}

describe('Migración PuntajePreguntaAleatorio1795400000000', () => {
  it('añade la columna numérica opcional y exige un valor positivo', async () => {
    const { consultas, queryRunner } = prepararEjecucion();
    const migracion = new PuntajePreguntaAleatorio1795400000000();

    await migracion.up(queryRunner);

    expect(migracion.name).toBe('PuntajePreguntaAleatorio1795400000000');
    expect(consultas).toHaveLength(2);
    expect(consultas[0]).toContain(
      'ALTER TABLE "examen_tema" ADD COLUMN IF NOT EXISTS "puntaje_por_pregunta" numeric',
    );
    expect(consultas[1]).toContain(
      'ADD CONSTRAINT "CHK_examen_tema_puntaje_por_pregunta"',
    );
    expect(consultas[1]).toContain(
      '"puntaje_por_pregunta" IS NULL OR "puntaje_por_pregunta" > 0',
    );
    expect(consultas.join('\n')).not.toMatch(/(^|\n)\s*(DELETE|TRUNCATE)\b/im);
  });

  it('revierte la restricción antes que la columna', async () => {
    const { consultas, queryRunner } = prepararEjecucion();

    await new PuntajePreguntaAleatorio1795400000000().down(queryRunner);

    expect(consultas).toEqual([
      'ALTER TABLE "examen_tema" DROP CONSTRAINT IF EXISTS "CHK_examen_tema_puntaje_por_pregunta"',
      'ALTER TABLE "examen_tema" DROP COLUMN IF EXISTS "puntaje_por_pregunta"',
    ]);
  });
});
