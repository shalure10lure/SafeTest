import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PreguntaForm from './PreguntaForm';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/features/materias/services/materias.service', () => ({
    materiasService: {
        getAll: vi.fn().mockResolvedValue([]),
    },
}));

vi.mock('@/features/temas/services/temas.service', () => ({
    temasService: {
        getAll: vi.fn().mockResolvedValue([]),
    },
}));

vi.mock('../services/preguntas.service', () => ({
    preguntasService: {
        getRecursos: vi.fn().mockResolvedValue([]),
        create: vi.fn(),
        update: vi.fn(),
        agregarContenido: vi.fn(),
        actualizarContenido: vi.fn(),
        eliminarContenido: vi.fn(),
    },
}));

afterEach(() => {
    cleanup();
});

describe('PreguntaForm — el banco no pide puntajes', () => {
    it('no muestra el campo de puntaje del inciso', async () => {
        render(<PreguntaForm />);

        await screen.findByLabelText('Tipo de pregunta');

        expect(
            screen.queryByLabelText('Puntaje máximo del inciso'),
        ).toBeNull();
        expect(
            screen.queryByText(
                /Se guarda en el inciso que crea este formulario/i,
            ),
        ).toBeNull();
    });
});
