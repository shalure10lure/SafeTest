import { describe, expect, it } from '@jest/globals';

import {
    calcularAportePregunta,
    normalizarPesosIncisos,
    repartirIgual,
    repartirProporcional,
} from './puntajes-incisos';

const INCISOS = [
    { letra: 'a', puntaje_max: 2 },
    { letra: 'b', puntaje_max: 8 },
];

describe('normalizarPesosIncisos', () => {
    it('acepta un desglose completo que suma el puntaje de la pregunta', () => {
        const pesos = normalizarPesosIncisos({ a: 8, b: 2 }, INCISOS, 10);

        expect(pesos?.get('a')).toBe(8);
        expect(pesos?.get('b')).toBe(2);
    });

    it('rechaza desgloses incompletos o con una suma distinta', () => {
        expect(normalizarPesosIncisos({ a: 8 }, INCISOS, 10)).toBeNull();
        expect(normalizarPesosIncisos({ a: 8, b: 1 }, INCISOS, 10)).toBeNull();
        expect(
            normalizarPesosIncisos({ a: 8, b: 2, c: 0 }, INCISOS, 10),
        ).toBeNull();
        expect(normalizarPesosIncisos({ a: 0, b: 10 }, INCISOS, 10)).toBeNull();
    });
});

describe('calcularAportePregunta', () => {
    it('usa el reparto proporcional del banco cuando no hay pesos propios', () => {
        const aporte = calcularAportePregunta(
            INCISOS,
            [
                { letra: 'a', puntaje_obtenido: 2 },
                { letra: 'b', puntaje_obtenido: 4 },
            ],
            10,
            null,
        );

        // 6 de 10 puntos del banco sobre una pregunta que vale 10.
        expect(aporte).toBe(6);
    });

    it('cambia la nota cuando los pesos de los incisos difieren del banco', () => {
        // El inciso "a" vale poco en el banco (2) pero mucho en la evaluación (8).
        const aporte = calcularAportePregunta(
            INCISOS,
            [
                { letra: 'a', puntaje_obtenido: 2 },
                { letra: 'b', puntaje_obtenido: 4 },
            ],
            10,
            { a: 8, b: 2 },
        );

        // 2 × (8/2) + 4 × (2/8) = 8 + 1 = 9.
        expect(aporte).toBe(9);
    });

    it('cae al reparto del banco si los pesos guardados son inválidos', () => {
        const aporte = calcularAportePregunta(
            INCISOS,
            [
                { letra: 'a', puntaje_obtenido: 2 },
                { letra: 'b', puntaje_obtenido: 4 },
            ],
            10,
            { a: 8, b: 1 },
        );

        expect(aporte).toBe(6);
    });

    it('no inventa puntos por encima del máximo de la evaluación', () => {
        const aporte = calcularAportePregunta(
            INCISOS,
            [
                { letra: 'a', puntaje_obtenido: 2 },
                { letra: 'b', puntaje_obtenido: 8 },
            ],
            5,
            { a: 3, b: 2 },
        );

        expect(aporte).toBe(5);
    });
});

describe('repartos exactos', () => {
    it('reparte en partes iguales conservando la suma', () => {
        expect(repartirIgual(10, 4)).toEqual([2.5, 2.5, 2.5, 2.5]);
        expect(repartirIgual(10, 3)).toEqual([3.34, 3.33, 3.33]);
        expect(repartirIgual(10, 3).reduce((a, b) => a + b, 0)).toBe(10);
    });

    it('reparte proporcionalmente y conserva la suma', () => {
        expect(repartirProporcional(10, [1, 2, 3])).toEqual([1.67, 3.33, 5]);
        expect(repartirProporcional(5, [0, 0])).toEqual([2.5, 2.5]);
        expect(
            repartirProporcional(10, [1, 2, 3]).reduce((a, b) => a + b, 0),
        ).toBe(10);
    });
});
