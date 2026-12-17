import {
  presencialIniciado,
  problemasDeDisponibilidad,
  repartirEquipo,
  type Candidata,
  type Criterio,
} from './seleccion-presencial.utils';

const criterio = (extra: Partial<Criterio> = {}): Criterio => ({
  alcance: 'individual',
  tema_id: 1,
  dificultad: null,
  cantidad: 1,
  puntaje: null,
  ...extra,
});
const preguntas = (n: number, dificultad = 'facil', desde = 1, tema_id = 1): Candidata[] =>
  Array.from({ length: n }, (_, i) => ({ pregunta_id: desde + i, tema_id, dificultad }));
const sinBarajar = <T>(l: readonly T[]) => [...l];

describe('disponibilidad', () => {
  it('multiplica las individuales por el tamaño del equipo y suma las compartidas', () => {
    const criterios = [criterio({ alcance: 'compartida', cantidad: 2 }), criterio()];
    expect(problemasDeDisponibilidad(criterios, preguntas(5), 3)).toEqual([]);
    expect(problemasDeDisponibilidad(criterios, preguntas(4), 3)).toHaveLength(1);
  });

  it('valida por dificultad aunque el total alcance', () => {
    const pool = [...preguntas(10), ...preguntas(1, 'dificil', 100)];
    const [problema] = problemasDeDisponibilidad([criterio({ dificultad: 'dificil' })], pool, 3);
    expect(problema).toContain('dificultad dificil: se necesitan 3 preguntas y hay 1');
  });

  it('valida por tema aunque el total alcance', () => {
    const pool = preguntas(10);
    expect(problemasDeDisponibilidad([criterio({ tema_id: 2 })], pool, 2)).toHaveLength(1);
  });
});

describe('reparto', () => {
  it('no repite dentro del equipo y entrega la misma cantidad a cada integrante', () => {
    const reparto = repartirEquipo(
      [criterio({ alcance: 'compartida' }), criterio({ cantidad: 2 })],
      preguntas(7),
      [10, 11, 12],
      sinBarajar,
    );
    expect(new Set(reparto.map((r) => r.pregunta_id)).size).toBe(7);
    expect(reparto.filter((r) => r.estudiante_id === null)).toHaveLength(1);
    for (const id of [10, 11, 12]) {
      expect(reparto.filter((r) => r.estudiante_id === id).map((r) => r.orden)).toEqual([2, 3]);
    }
  });

  it('atiende primero la dificultad concreta para no gastarla en "cualquiera"', () => {
    const pool = [...preguntas(1, 'dificil'), ...preguntas(1, 'facil', 50)];
    const reparto = repartirEquipo(
      [criterio({ alcance: 'compartida' }), criterio({ dificultad: 'dificil' })],
      pool,
      [10],
      sinBarajar,
    );
    expect(reparto.find((r) => r.estudiante_id === 10)?.pregunta_id).toBe(1);
  });
});

describe('inicio', () => {
  const ahora = new Date('2026-12-17T12:00:00Z');
  it.each([
    ['borrador', null, false],
    ['publicada', null, true],
    ['publicada', new Date('2026-12-17T11:00:00Z'), true],
    ['publicada', new Date('2026-12-18T11:00:00Z'), false],
  ])('%s %s', (estado, disponible_desde, esperado) => {
    expect(presencialIniciado({ estado, disponible_desde }, ahora)).toBe(esperado);
  });
});
