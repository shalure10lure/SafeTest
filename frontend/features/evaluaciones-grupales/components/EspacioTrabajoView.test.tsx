import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EspacioTrabajo } from '../types';
import EspacioTrabajoView from './EspacioTrabajoView';

const mocks = vi.hoisted(() => ({
    espacio: null as unknown,
    error: vi.fn(),
}));

vi.mock('@/features/estudiante-panel/useCargaPanel', () => ({
    useCargaPanel: () => ({
        datos: mocks.espacio,
        cargando: false,
        error: null,
        estado: null,
    }),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
    useToast: () => ({ error: mocks.error }),
}));

beforeEach(() => {
    mocks.espacio = {
        yo: 5,
        evaluacion: {
            id: 8,
            titulo: 'Evaluación presencial',
            descripcion: null,
            instrucciones: null,
            rubrica: null,
            modalidad: 'preguntas',
            formato: 'presencial',
            modo_respuesta: 'colaborativa',
            evaluacion_pares: false,
            ponderacion_grupal: 100,
            disponible_desde: null,
            disponible_hasta: null,
            estado_ventana: 'abierta',
            materia: null,
            paralelo: 'A',
            guia: null,
        },
        equipo: null,
    } as unknown as EspacioTrabajo;
});

afterEach(cleanup);

describe('EspacioTrabajoView', () => {
    it('no muestra la pantalla genérica para una evaluación presencial al abrirla directamente', () => {
        render(<EspacioTrabajoView id={8} />);

        expect(screen.getByText('Esta evaluación no está disponible')).toBeTruthy();
        expect(screen.queryByText('Evaluación presencial')).toBeNull();
        expect(screen.getByRole('link', { name: 'Volver' })).toBeTruthy();
    });
});
