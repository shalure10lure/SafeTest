import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DetalleEvaluacionGrupal } from '../types';
import SeccionEvaluacionGrupal from './SeccionEvaluacionGrupal';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    actualizar: vi.fn(),
    guardarPreguntas: vi.fn(),
    obtenerSeleccion: vi.fn(),
    guardarSeleccion: vi.fn(),
}));

const evaluacion = {
    id: 8,
    titulo: 'Examen',
    modalidad: 'preguntas',
    modo_respuesta: 'colaborativa',
    estado: 'borrador',
    integrantes_por_equipo: 3,
    instrucciones: 'Responder todo',
    rubrica: 'Criterios de respuesta',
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
    evaluacionesGrupalesService: {
        actualizar: mocks.actualizar,
        guardarPreguntas: mocks.guardarPreguntas,
        obtenerSeleccion: mocks.obtenerSeleccion,
        guardarSeleccion: mocks.guardarSeleccion,
    },
}));
// Se reemplazan las partes que no participan en el guardado del paso.
vi.mock('./MarcoEvaluacionGrupal', () => ({
    default: ({ children }: { children: (e: DetalleEvaluacionGrupal, a: () => void) => ReactNode }) => children(evaluacion, () => {}),
}));
vi.mock('./PestanaEquipos', () => ({ default: () => null }));
vi.mock('./ResultadosGrupal', () => ({ default: () => null }));
vi.mock('./ResumenEvaluacionGrupal', () => ({ default: () => null }));

beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.obtenerSeleccion.mockResolvedValue({
        formato: 'trabajo',
        distribucion: null,
        modo_seleccion: null,
        iniciado: false,
        criterios: [],
        preguntas: [],
        temas: [],
        banco: [],
    });
});
afterEach(cleanup);

const siguiente = () => fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

describe('Paso «actividad» en borrador', () => {
    it('muestra el guardado explícito y la navegación del paso', () => {
        render(<SeccionEvaluacionGrupal id={8} seccion="actividad" />);
        expect(screen.getByRole('button', { name: 'Guardar instrucciones y rúbrica' })).toBeTruthy();
        expect(screen.getAllByRole('button', { name: 'Siguiente' })).toHaveLength(1);
    });

    it('bloquea la generación al editar instrucciones y la habilita tras confirmación del servidor', async () => {
        mocks.actualizar.mockResolvedValue(evaluacion);
        render(<SeccionEvaluacionGrupal id={8} seccion="actividad" />);

        const generar = screen.getByRole('button', { name: 'Generar preguntas con IA' }) as HTMLButtonElement;
        expect(generar.disabled).toBe(false);
        fireEvent.change(screen.getByRole('textbox', { name: /Rúbrica o criterios de evaluación/ }), {
            target: { value: 'Criterios no guardados' },
        });
        expect(generar.disabled).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'Guardar instrucciones y rúbrica' }));
        await waitFor(() => expect(mocks.actualizar).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(generar.disabled).toBe(false));
    });

    it('al guardar el formato presencial oculta el flujo de preguntas de trabajo', async () => {
        const seleccionTrabajo = {
            formato: 'trabajo',
            distribucion: null,
            modo_seleccion: null,
            iniciado: false,
            criterios: [],
            preguntas: [],
            temas: [{ tema_id: 7, nombre: 'Álgebra' }],
            banco: [{
                pregunta_id: 41,
                tema_id: 7,
                dificultad: 'media',
                enunciado: 'Resuelve 2x = 8',
                puntaje: 2,
            }],
        };
        mocks.obtenerSeleccion.mockResolvedValue(seleccionTrabajo);
        mocks.guardarSeleccion.mockResolvedValue({
            ...seleccionTrabajo,
            formato: 'presencial',
            distribucion: 'compartida',
            modo_seleccion: 'aleatorio',
        });
        render(<SeccionEvaluacionGrupal id={8} seccion="actividad" />);

        expect(await screen.findByRole('heading', { name: 'Preguntas' })).toBeTruthy();
        fireEvent.click(await screen.findByRole('button', { name: 'Configurar como examen presencial' }));
        fireEvent.click(screen.getByRole('button', { name: 'Guardar selección' }));

        await waitFor(() => expect(mocks.guardarSeleccion).toHaveBeenCalled());
        await waitFor(() => expect(screen.queryByRole('heading', { name: 'Preguntas' })).toBeNull());
        expect(screen.getByRole('heading', { name: 'Selección del examen presencial' })).toBeTruthy();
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
