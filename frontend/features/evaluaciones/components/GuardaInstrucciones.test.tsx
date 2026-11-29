import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import GuardaInstrucciones from './GuardaInstrucciones';

const mocks = vi.hoisted(() => ({
    replace: vi.fn(),
    aviso: vi.fn(),
    getRendiciones: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
    useToast: () => ({ aviso: mocks.aviso }),
}));

vi.mock('../services/evaluaciones.service', () => ({
    evaluacionesService: {
        getRendicionesEstudiante: mocks.getRendiciones,
    },
}));

const fila = (estado: string) => ({
    examen_id: 12,
    estado,
    bloqueada_seguridad: false,
    fecha_envio: null,
});

beforeEach(() => {
    mocks.replace.mockReset();
    mocks.aviso.mockReset();
    mocks.getRendiciones.mockReset();
});

afterEach(cleanup);

describe('GuardaInstrucciones', () => {
    it('muestra las instrucciones si no hay intento previo', async () => {
        mocks.getRendiciones.mockResolvedValue([]);

        render(
            <GuardaInstrucciones examenId={12}>
                <p>Contenido de instrucciones</p>
            </GuardaInstrucciones>,
        );

        expect(await screen.findByText('Contenido de instrucciones')).toBeTruthy();
        expect(mocks.replace).not.toHaveBeenCalled();
    });

    it('devuelve a Mis evaluaciones con un aviso si ya entregó', async () => {
        mocks.getRendiciones.mockResolvedValue([fila('enviada')]);

        render(
            <GuardaInstrucciones examenId={12}>
                <p>Contenido de instrucciones</p>
            </GuardaInstrucciones>,
        );

        await waitFor(() =>
            expect(mocks.replace).toHaveBeenCalledWith('/estudiante/evaluaciones'),
        );
        expect(mocks.aviso).toHaveBeenCalledOnce();
        expect(screen.queryByText('Contenido de instrucciones')).toBeNull();
    });

    it('lleva directo a la rendición si el intento está en curso', async () => {
        mocks.getRendiciones.mockResolvedValue([fila('en_curso')]);

        render(
            <GuardaInstrucciones examenId={12}>
                <p>Contenido de instrucciones</p>
            </GuardaInstrucciones>,
        );

        await waitFor(() =>
            expect(mocks.replace).toHaveBeenCalledWith(
                '/estudiante/evaluaciones/12/rendicion',
            ),
        );
    });

    it('muestra las instrucciones si la consulta falla', async () => {
        mocks.getRendiciones.mockRejectedValue(new Error('sin red'));

        render(
            <GuardaInstrucciones examenId={12}>
                <p>Contenido de instrucciones</p>
            </GuardaInstrucciones>,
        );

        expect(await screen.findByText('Contenido de instrucciones')).toBeTruthy();
    });
});
