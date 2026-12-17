import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DetalleEvaluacionGrupal } from '../types';
import MarcoEvaluacionGrupal from './MarcoEvaluacionGrupal';

const mocks = vi.hoisted(() => ({ evaluacion: null as unknown }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/features/estudiante-panel/useCargaPanel', () => ({
    useCargaPanel: () => ({ datos: mocks.evaluacion, error: null }),
}));

vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: {},
}));

vi.mock('../useAccion', () => ({
    useAccion: () => ({ ocupado: false, ejecutar: vi.fn() }),
    useDuplicarEvaluacionGrupal: () => vi.fn(),
}));

beforeEach(() => {
    mocks.evaluacion = {
        id: 8,
        titulo: 'Examen oculto',
        formato: 'presencial',
        estado: 'borrador',
    } as unknown as DetalleEvaluacionGrupal;
});

afterEach(cleanup);

describe('MarcoEvaluacionGrupal', () => {
    it('no muestra la pantalla del examen al abrir directamente su ruta', () => {
        render(
            <MarcoEvaluacionGrupal id={8} actual="actividad">
                {() => <p>Contenido de la evaluación</p>}
            </MarcoEvaluacionGrupal>,
        );

        expect(screen.getByText('Esta evaluación no está disponible')).toBeTruthy();
        expect(screen.queryByText('Contenido de la evaluación')).toBeNull();
    });
});
