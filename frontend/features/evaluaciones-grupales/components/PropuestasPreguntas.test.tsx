import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PropuestasPreguntas from './PropuestasPreguntas';

const mocks = vi.hoisted(() => ({
    generarPreguntas: vi.fn(),
    bancoPreguntas: vi.fn(),
}));

vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: {
        generarPreguntas: mocks.generarPreguntas,
        bancoPreguntas: mocks.bancoPreguntas,
    },
}));
vi.mock('../useAccion', () => ({
    useAccion: () => ({
        ocupado: false,
        ejecutar: async (accion: () => Promise<unknown>) => {
            try {
                return await accion();
            } catch {
                return null;
            }
        },
    }),
}));

afterEach(() => {
    cleanup();
    mocks.generarPreguntas.mockReset();
    mocks.bancoPreguntas.mockReset();
});

describe('PropuestasPreguntas', () => {
    it('envía la cantidad elegida y mantiene las preguntas como propuestas editables', async () => {
        const propuestas = [
            { enunciado: 'Pregunta A', sin_evidencia: false },
            { enunciado: 'Pregunta B', sin_evidencia: true },
        ];
        mocks.generarPreguntas.mockResolvedValue(propuestas);
        const onAgregar = vi.fn();
        render(
            <PropuestasPreguntas
                evaluacionId={8}
                lleno={false}
                existentes={[]}
                puedeGenerar
                onAgregar={onAgregar}
            />,
        );

        fireEvent.change(screen.getByRole('spinbutton', { name: 'Cantidad de preguntas' }), {
            target: { value: '2' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Generar preguntas con IA' }));

        await waitFor(() => expect(mocks.generarPreguntas).toHaveBeenCalledWith(8, 2));
        expect(screen.getByRole('textbox', { name: 'Propuesta 1' })).toBeTruthy();
        expect(screen.getByRole('textbox', { name: 'Propuesta 2' })).toBeTruthy();
        expect(onAgregar).not.toHaveBeenCalled();
    });

    it('confirma cuántas propuestas únicas agregará y omite duplicados existentes', async () => {
        mocks.generarPreguntas.mockResolvedValue([
            { enunciado: '  Pregunta existente ', sin_evidencia: false },
            { enunciado: 'Pregunta nueva', sin_evidencia: false },
            { enunciado: 'Otra pregunta', sin_evidencia: false },
        ]);
        const onAgregar = vi.fn();
        render(
            <PropuestasPreguntas
                evaluacionId={8}
                lleno={false}
                existentes={['PREGUNTA EXISTENTE']}
                puedeGenerar
                onAgregar={onAgregar}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Generar preguntas con IA' }));
        await waitFor(() => expect(screen.getByRole('button', { name: 'Aceptar todas las preguntas (2)' })).toBeTruthy());

        fireEvent.click(screen.getByRole('button', { name: 'Aceptar todas las preguntas (2)' }));
        expect(screen.getByRole('dialog').textContent).toContain('Se agregarán 2 de 3 propuestas únicas');
        expect(onAgregar).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Aceptar 2 preguntas' }));

        expect(onAgregar.mock.calls).toEqual([['Pregunta nueva'], ['Otra pregunta']]);
        expect((screen.getByRole('textbox', { name: 'Propuesta 1' }) as HTMLTextAreaElement).value).toBe(
            '  Pregunta existente ',
        );
    });

    it('permite editar y aceptar una propuesta individual', async () => {
        mocks.generarPreguntas.mockResolvedValue([{ enunciado: 'Original', sin_evidencia: false }]);
        const onAgregar = vi.fn();
        render(
            <PropuestasPreguntas
                evaluacionId={8}
                lleno={false}
                existentes={[]}
                puedeGenerar
                onAgregar={onAgregar}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Generar preguntas con IA' }));
        await screen.findByRole('textbox', { name: 'Propuesta 1' });
        fireEvent.change(screen.getByRole('textbox', { name: 'Propuesta 1' }), {
            target: { value: 'Editada por el docente' },
        });
        fireEvent.click(screen.getByRole('button', { name: /^Aceptar$/ }));

        expect(onAgregar).toHaveBeenCalledWith('Editada por el docente');
        expect(screen.queryByRole('textbox', { name: 'Propuesta 1' })).toBeNull();
    });

    it('bloquea cantidades fuera de rango y contenido aún no guardado', () => {
        const onAgregar = vi.fn();
        const { rerender } = render(
            <PropuestasPreguntas
                evaluacionId={8}
                lleno={false}
                existentes={[]}
                puedeGenerar
                onAgregar={onAgregar}
            />,
        );
        const cantidad = screen.getByRole('spinbutton', { name: 'Cantidad de preguntas' });
        fireEvent.change(cantidad, { target: { value: '6' } });
        expect(screen.getByRole('button', { name: 'Generar preguntas con IA' })).toHaveProperty('disabled', true);

        rerender(
            <PropuestasPreguntas
                evaluacionId={8}
                lleno={false}
                existentes={[]}
                puedeGenerar={false}
                onAgregar={onAgregar}
            />,
        );
        expect(screen.getByText('Guarda las instrucciones y la rúbrica antes de generar preguntas.')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Generar preguntas con IA' })).toHaveProperty('disabled', true);
        expect(mocks.generarPreguntas).not.toHaveBeenCalled();
    });
});
