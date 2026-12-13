import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PreguntaBanco } from '../types';
import PreguntaBancoItem from './PreguntaBancoItem';

const PREGUNTA: PreguntaBanco = {
    pregunta_id: 1,
    enunciado: 'Pregunta del banco',
    dificultad: null,
    tipo_respuesta: 'opcion_unica',
    puntos: 7.5,
    usada_en: 0,
    tema: { tema_id: 1, nombre_tema: 'Álgebra' },
    materia: { materia_id: 1, nombre: 'Matemática' },
};

afterEach(cleanup);

describe('PreguntaBancoItem — sin puntaje de banco', () => {
    it('no presenta un puntaje para la pregunta del banco', () => {
        render(
            <PreguntaBancoItem
                pregunta={PREGUNTA}
                seleccionada={false}
                onAlternar={vi.fn()}
            />,
        );

        expect(screen.queryByText(/Puntaje de la pregunta:/)).toBeNull();
        expect(screen.queryByText(/7\.5 pts/)).toBeNull();
    });
});
