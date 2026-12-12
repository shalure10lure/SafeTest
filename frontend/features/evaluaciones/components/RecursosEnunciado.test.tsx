import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { reiniciarCacheRecursosEnunciado } from '../hooks/useRecursosEnunciado';

import RecursosEnunciado from './RecursosEnunciado';

const getRecursos = vi.fn();

vi.mock('@/features/preguntas/services/preguntas.service', () => ({
    preguntasService: { getRecursos: (...args: unknown[]) => getRecursos(...args) },
}));

describe('RecursosEnunciado', () => {
    beforeEach(() => {
        getRecursos.mockReset();
        reiniciarCacheRecursosEnunciado();
    });

    it('muestra la fórmula del ejercicio para que el docente sepa qué corrige', async () => {
        getRecursos.mockResolvedValue([
            {
                recurso: 'f1',
                tipo: 'formula',
                contenido: '\\lim_{n\\to\\infty}\\frac{n}{\\sqrt{n^2+n}+n}',
                mime_type: null,
                nombre_original: null,
                creado_en: '2026-12-01T00:00:00.000Z',
            },
        ]);

        const { container } = render(<RecursosEnunciado preguntaId={4} />);

        await waitFor(() => expect(container.querySelector('.katex')).not.toBeNull());
        expect(screen.getByText('Lo que vio el estudiante')).toBeTruthy();
    });

    it('no muestra nada si la pregunta no tiene recursos o si la consulta falla', async () => {
        getRecursos.mockResolvedValueOnce([]);
        const vacio = render(<RecursosEnunciado preguntaId={5} />);
        await waitFor(() => expect(getRecursos).toHaveBeenCalledTimes(1));
        expect(vacio.container.textContent).toBe('');

        getRecursos.mockRejectedValueOnce(new Error('sin acceso'));
        const conError = render(<RecursosEnunciado preguntaId={6} />);
        await waitFor(() => expect(getRecursos).toHaveBeenCalledTimes(2));
        expect(conError.container.textContent).toBe('');
    });

    it('pide los recursos una sola vez aunque haya varios incisos de la misma pregunta', async () => {
        getRecursos.mockResolvedValue([]);

        render(
            <>
                <RecursosEnunciado preguntaId={7} />
                <RecursosEnunciado preguntaId={7} />
                <RecursosEnunciado preguntaId={7} />
            </>,
        );

        await waitFor(() => expect(getRecursos).toHaveBeenCalled());
        expect(getRecursos).toHaveBeenCalledTimes(1);
    });
});
