import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ResultadoCodigoEstudiante } from '../codigo-resultado.types';
import ResultadoCodigo from './ResultadoCodigo';

afterEach(cleanup);
const entrega: ResultadoCodigoEstudiante = {
    lenguaje: 'python3', codigo: 'print(8)', porcentaje_motor: 25,
    casos_publicos: [{ orden: 1, estado: 'correcto' }],
};

describe('ResultadoCodigo', () => {
    it('presenta el código y únicamente los casos públicos recibidos', () => {
        render(<ResultadoCodigo entrega={entrega} />);
        expect(screen.getByText('print(8)')).toBeTruthy();
        expect(screen.getByText('25%')).toBeTruthy();
        expect(screen.getByText('Correcto')).toBeTruthy();
        expect(screen.queryByText('Caso 2')).toBeNull();
    });
    it('no inventa una nota del motor si existe una revisión manual', () => {
        render(<ResultadoCodigo entrega={{ ...entrega, porcentaje_motor: null, casos_publicos: [] }} />);
        expect(screen.getByText('No disponible')).toBeTruthy();
        expect(screen.queryByText('Casos públicos')).toBeNull();
    });
    it('distingue ausencia de entrega y cero', () => {
        const { rerender } = render(<ResultadoCodigo entrega={null} />);
        expect(screen.getByText('No hay una entrega de programación disponible.')).toBeTruthy();
        rerender(<ResultadoCodigo entrega={{ ...entrega, porcentaje_motor: 0 }} />);
        expect(screen.getByText('0%')).toBeTruthy();
    });
});
