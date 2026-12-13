import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Pregunta } from '../types';
import PreguntaList from './PreguntaList';

const PREGUNTA: Pregunta = {
    pregunta_id: 1,
    enunciado: '¿Cuánto es 2 + 2?',
    tema_id: 1,
    dificultad: 'facil',
    origen: 'manual',
    activo: true,
    creado_en: '2026-11-01T00:00:00.000Z',
    tipo_respuesta: 'opcion_unica',
    puntos: 5,
    tema: { tema_id: 1, nombre_tema: 'Álgebra' },
    materia: { materia_id: 1, nombre: 'Matemática' },
};

afterEach(() => {
    cleanup();
});

describe('PreguntaList — el banco no muestra puntajes', () => {
    it('no presenta el puntaje de la pregunta', () => {
        render(
            <PreguntaList
                preguntas={[PREGUNTA]}
                isLoading={false}
                error={null}
                hayFiltros={false}
                onLimpiarFiltros={vi.fn()}
                onEliminar={vi.fn()}
            />,
        );

        expect(screen.queryByText(/Puntaje de la pregunta:/)).toBeNull();
        expect(screen.queryByText('5 pts')).toBeNull();
    });
});
