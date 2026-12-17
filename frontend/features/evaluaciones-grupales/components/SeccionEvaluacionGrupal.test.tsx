import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DetalleEvaluacionGrupal } from '../types';
import SeccionEvaluacionGrupal from './SeccionEvaluacionGrupal';

const mocks = vi.hoisted(() => ({ push: vi.fn(), actualizar: vi.fn(), guardarPreguntas: vi.fn() }));

const evaluacion = {
    id: 8,
    titulo: 'Examen',
    modalidad: 'preguntas',
    modo_respuesta: 'colaborativa',
    estado: 'borrador',
    integrantes_por_equipo: 3,
    instrucciones: 'Responder todo',
    preguntas: [{ id: 1, enunciado: '¿Qué es TDD?', puntaje: 1, modo_respuesta: 'colaborativa' }],
} as unknown as DetalleEvaluacionGrupal;

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('../useAccion', () => ({
    useAccion: () => ({
        ocupado: false,
        ejecutar: async (accion: () => Promise<unknown>) => accion().catch(() => null),
    }),
}));
vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: { actualizar: mocks.actualizar, guardarPreguntas: mocks.guardarPreguntas },
}));
// Se reemplazan las partes que no participan en el guardado del paso.
vi.mock('./MarcoEvaluacionGrupal', () => ({
    default: ({ children }: { children: (e: DetalleEvaluacionGrupal, a: () => void) => ReactNode }) => children(evaluacion, () => {}),
}));
vi.mock('./PropuestasPreguntas', () => ({ default: () => null }));
vi.mock('./PestanaEquipos', () => ({ default: () => null }));
vi.mock('./ResultadosGrupal', () => ({ default: () => null }));
vi.mock('./ResumenEvaluacionGrupal', () => ({ default: () => null }));

beforeEach(() => Object.values(mocks).forEach((mock) => mock.mockReset()));
afterEach(cleanup);

const siguiente = () => fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

describe('Paso «actividad» en borrador', () => {
    it('muestra un solo botón de guardado', () => {
        render(<SeccionEvaluacionGrupal id={8} seccion="actividad" />);
        expect(screen.queryByRole('button', { name: /Guardar/ })).toBeNull();
        expect(screen.getAllByRole('button', { name: 'Siguiente' })).toHaveLength(1);
    });

    it('guarda instrucciones y preguntas antes de avanzar', async () => {
        mocks.actualizar.mockResolvedValue(evaluacion);
        mocks.guardarPreguntas.mockResolvedValue(evaluacion);
        render(<SeccionEvaluacionGrupal id={8} seccion="actividad" />);
        siguiente();
        await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
        expect(mocks.actualizar).toHaveBeenCalledTimes(1);
        expect(mocks.guardarPreguntas).toHaveBeenCalledTimes(1);
    });

    it('no avanza si el backend rechaza las preguntas', async () => {
        mocks.actualizar.mockResolvedValue(evaluacion);
        mocks.guardarPreguntas.mockRejectedValue(new Error('falló'));
        render(<SeccionEvaluacionGrupal id={8} seccion="actividad" />);
        siguiente();
        await waitFor(() => expect(mocks.guardarPreguntas).toHaveBeenCalled());
        await waitFor(() => expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveProperty('disabled', false));
        expect(mocks.push).not.toHaveBeenCalled();
    });
});
