import 'reflect-metadata';

import { jest } from '@jest/globals';
import { QueryRunner } from 'typeorm';

import { DificultadCriterioAleatorio1795500000000 } from './1795500000000-DificultadCriterioAleatorio';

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

describe('Migración DificultadCriterioAleatorio1795500000000', () => {
  it('añade la dificultad opcional y limita sus valores posibles', async () => {
    const { consultas, queryRunner } = prepararEjecucion();
    const migracion = new DificultadCriterioAleatorio1795500000000();

    await migracion.up(queryRunner);

    expect(migracion.name).toBe('DificultadCriterioAleatorio1795500000000');
    expect(consultas).toHaveLength(2);
    expect(consultas[0]).toContain(
      'ALTER TABLE "examen_tema" ADD COLUMN IF NOT EXISTS "dificultad" varchar(10)',
    );
    expect(consultas[1]).toContain(
      'ADD CONSTRAINT "CHK_examen_tema_dificultad"',
    );
    expect(consultas[1]).toContain(
      `"dificultad" IS NULL OR "dificultad" IN ('facil', 'media', 'dificil')`,
    );
    expect(consultas.join('\n')).not.toMatch(/(^|\n)\s*(DELETE|TRUNCATE)\b/im);
  });

  it('revierte la restricción antes que la columna', async () => {
    const { consultas, queryRunner } = prepararEjecucion();

    await new DificultadCriterioAleatorio1795500000000().down(queryRunner);

    expect(consultas).toEqual([
      'ALTER TABLE "examen_tema" DROP CONSTRAINT IF EXISTS "CHK_examen_tema_dificultad"',
      'ALTER TABLE "examen_tema" DROP COLUMN IF EXISTS "dificultad"',
    ]);
  });
});
