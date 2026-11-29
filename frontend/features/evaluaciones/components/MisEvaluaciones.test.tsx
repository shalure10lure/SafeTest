import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import MisEvaluaciones from './MisEvaluaciones';
import type { EvaluacionAsignada } from '../types';

const mocks = vi.hoisted(() => ({
    useEvaluacionesAsignadas: vi.fn(),
}));

vi.mock('../hooks/useEvaluacionesAsignadas', () => ({
    useEvaluacionesAsignadas: mocks.useEvaluacionesAsignadas,
}));

const evaluacion: EvaluacionAsignada = {
    examen_id: 24,
    titulo: 'Parcial 1',
    materia: 'Investigación Operativa',
    docente: 'Juan Pérez',
    disponible_desde: '2026-11-07T12:00:00.000Z',
    disponible_hasta: '2026-11-07T14:30:00.000Z',
    duracion_min: 90,
    total_preguntas: 10,
    estado_disponibilidad: 'disponible',
};

beforeEach(() => {
    mocks.useEvaluacionesAsignadas.mockReturnValue({
        evaluaciones: [evaluacion],
        cargando: false,
        estaVacio: false,
        error: '',
        recargar: vi.fn(),
    });
});

afterEach(() => {
    cleanup();
});

describe('MisEvaluaciones', () => {
    it('navega a las instrucciones desde «Iniciar evaluación»', () => {
        render(<MisEvaluaciones />);

        expect(
            screen.getByRole('link', { name: 'Iniciar evaluación' }).getAttribute(
                'href',
            ),
        ).toBe('/estudiante/evaluaciones/24/instrucciones');
    });

    it('muestra «Entregada» y oculta el botón cuando ya la entregó', () => {
        mocks.useEvaluacionesAsignadas.mockReturnValue({
            evaluaciones: [evaluacion],
            rendiciones: {
                24: {
                    examen_id: 24,
                    estado: 'enviada',
                    bloqueada_seguridad: false,
                    fecha_envio: '2026-11-07T13:00:00.000Z',
                },
            },
            resultados: {},
            cargando: false,
            cargandoEstados: false,
            datosIncompletos: false,
            estaVacio: false,
            error: '',
            recargar: vi.fn(),
        });

        render(<MisEvaluaciones />);

        expect(screen.getByText('Entregada')).toBeTruthy();
        expect(screen.getByText('Resultado no publicado')).toBeTruthy();
        expect(
            screen.queryByRole('link', { name: 'Iniciar evaluación' }),
        ).toBeNull();
    });

    it('filtra por pestaña y avisa cuando no hay evaluaciones', () => {
        render(<MisEvaluaciones />);

        fireEvent.click(screen.getByRole('tab', { name: /Entregadas/ }));

        expect(
            screen.getByText('No hay evaluaciones en esta categoría'),
        ).toBeTruthy();
    });

    it('busca por título sin importar mayúsculas ni tildes', () => {
        render(<MisEvaluaciones />);

        const buscador = screen.getByRole('searchbox', {
            name: 'Buscar evaluaciones',
        });

        fireEvent.change(buscador, { target: { value: 'ZZZ inexistente' } });
        expect(
            screen.getByText('No encontramos evaluaciones con esa búsqueda'),
        ).toBeTruthy();

        fireEvent.change(buscador, { target: { value: 'parcial' } });
        expect(
            screen.getByRole('link', { name: 'Iniciar evaluación' }),
        ).toBeTruthy();
    });
});
