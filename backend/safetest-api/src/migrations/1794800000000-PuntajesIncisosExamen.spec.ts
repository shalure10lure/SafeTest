import 'reflect-metadata';

import { jest } from '@jest/globals';
import { QueryRunner } from 'typeorm';

import { PuntajesIncisosExamen1794800000000 } from './1794800000000-PuntajesIncisosExamen';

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

describe('Migración PuntajesIncisosExamen1794800000000', () => {
  it('añade la columna jsonb opcional y exige que sea un objeto', async () => {
    const { consultas, queryRunner } = prepararEjecucion();
    const migracion = new PuntajesIncisosExamen1794800000000();

    await migracion.up(queryRunner);

    expect(migracion.name).toBe('PuntajesIncisosExamen1794800000000');
    expect(consultas).toHaveLength(2);
    expect(consultas[0]).toContain(
      'ALTER TABLE "examen_pregunta" ADD COLUMN IF NOT EXISTS "puntajes_incisos" jsonb',
    );
    expect(consultas[1]).toContain(
      'ADD CONSTRAINT "CHK_examen_pregunta_puntajes_incisos_objeto"',
    );
    expect(consultas[1]).toContain(
      'jsonb_typeof("puntajes_incisos") = \'object\'',
    );
    expect(consultas.join('\n')).not.toMatch(/(^|\n)\s*(DELETE|TRUNCATE)\b/im);
  });

  it('revierte la restricción antes que la columna', async () => {
    const { consultas, queryRunner } = prepararEjecucion();

    await new PuntajesIncisosExamen1794800000000().down(queryRunner);

    expect(consultas).toEqual([
      'ALTER TABLE "examen_pregunta" DROP CONSTRAINT IF EXISTS "CHK_examen_pregunta_puntajes_incisos_objeto"',
      'ALTER TABLE "examen_pregunta" DROP COLUMN IF EXISTS "puntajes_incisos"',
    ]);
  });
});
