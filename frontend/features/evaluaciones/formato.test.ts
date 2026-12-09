import { describe, expect, it } from 'vitest';

import {
    formatearPuntos,
    parsearPuntaje,
    repartirIgual,
    repartirProporcional,
    sumarPuntos,
} from './formato';

describe('parsearPuntaje', () => {
    it('acepta enteros y hasta 2 decimales con punto o coma', () => {
        expect(parsearPuntaje('10')).toBe(10);
        expect(parsearPuntaje('7.25')).toBe(7.25);
        expect(parsearPuntaje('7,25')).toBe(7.25);
        expect(parsearPuntaje(' 3.5 ')).toBe(3.5);
    });

    it('rechaza cero, negativos, más de 2 decimales y texto', () => {
        expect(parsearPuntaje('0')).toBeNull();
        expect(parsearPuntaje('-2')).toBeNull();
        expect(parsearPuntaje('2.125')).toBeNull();
        expect(parsearPuntaje('abc')).toBeNull();
        expect(parsearPuntaje('')).toBeNull();
    });
});

describe('formatearPuntos', () => {
    it('elimina ceros decimales innecesarios', () => {
        expect(formatearPuntos(2)).toBe('2');
        expect(formatearPuntos(2.5)).toBe('2.5');
        expect(formatearPuntos(0.1 + 0.2)).toBe('0.3');
    });
});

describe('repartirIgual', () => {
    it('reparte en partes iguales cuando el total es divisible', () => {
        expect(repartirIgual(10, 4)).toEqual([2.5, 2.5, 2.5, 2.5]);
    });

    it('asigna los centésimos sobrantes a las primeras partes', () => {
        expect(repartirIgual(10, 3)).toEqual([3.34, 3.33, 3.33]);
    });

    it('conserva la suma exacta del total', () => {
        expect(sumarPuntos(repartirIgual(10, 3))).toBe(10);
        expect(sumarPuntos(repartirIgual(0.1, 7))).toBe(0.1);
    });

    it('devuelve una lista vacía sin preguntas', () => {
        expect(repartirIgual(10, 0)).toEqual([]);
    });
});

describe('repartirProporcional', () => {
    it('reparte según los puntajes actuales y conserva el total', () => {
        const partes = repartirProporcional(10, [1, 2, 3]);

        expect(partes).toEqual([1.67, 3.33, 5]);
        expect(sumarPuntos(partes)).toBe(10);
    });

    it('cae a partes iguales cuando no hay puntajes válidos', () => {
        expect(repartirProporcional(5, [0, 0])).toEqual([2.5, 2.5]);
    });

    it('ignora partes negativas o no finitas', () => {
        expect(repartirProporcional(6, [-1, 3, 0])).toEqual([0, 6, 0]);
    });
});