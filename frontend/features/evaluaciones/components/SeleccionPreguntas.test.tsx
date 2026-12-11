import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SeleccionPreguntas from './SeleccionPreguntas';
import type {
    BancoEvaluacion,
    EvaluacionDetalle,
    PreguntaBanco,
    PreguntaSeleccionada,
} from '../types';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    useEvaluacion: vi.fn(),
    useBancoPreguntas: vi.fn(),
    guardarSeleccion: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: mocks.push }),
}));

vi.mock('../hooks/useEvaluacion', () => ({
    useEvaluacion: mocks.useEvaluacion,
}));

vi.mock('../hooks/useBancoPreguntas', () => ({
    useBancoPreguntas: mocks.useBancoPreguntas,
}));

vi.mock('../services/evaluaciones.service', () => ({
    evaluacionesService: {
        guardarSeleccion: mocks.guardarSeleccion,
    },
}));

const evaluacionBanco = {
    examen_id: 5,
    titulo: 'Parcial 1',
    instrucciones: null,
    estado: 'borrador',
    fecha: null,
    modo_seleccion: 'manual',
    orden_preguntas: 'definido',
    duracion_min: 60,
    disponible_desde: null,
    disponible_hasta: null,
    modo_entrega_nota: 'al_publicar',
    modo_asignacion: 'estudiantes',
    materia: { materia_id: 1, nombre: 'Materia A' },
    puntaje_total: 10,
    semestre: { semestre_id: 2, gestion: '2026' },
    paralelos: [],
    total_preguntas: 0,
    total_inscritos: 0,
    resultados_publicados_en: null,
    pregunta_ids: [],
    preguntas: [],
    criterios: [],
} satisfies EvaluacionDetalle;

const pregunta = (preguntaId: number, enunciado: string, temaId: number, nombreTema: string): PreguntaBanco => ({
    pregunta_id: preguntaId,
    enunciado,
    dificultad: 'media',
    tipo_respuesta: 'opcion_unica',
    puntos: 2,
    usada_en: 0,
    tema: { tema_id: temaId, nombre_tema: nombreTema },
    materia: { materia_id: 1, nombre: 'Materia A' },
});

const bancoPreguntasFixture: BancoEvaluacion = {
    materia_id: 1,
    total_banco: 9,
    preguntas: [
        pregunta(10, 'Límites de una función', 2, 'Cálculo'),
        pregunta(11, 'Derivadas básicas', 3, 'Derivación'),
    ],
    temas: [
        { tema_id: 2, nombre_tema: 'Cálculo', disponibles: 1 },
        { tema_id: 3, nombre_tema: 'Derivación', disponibles: 1 },
    ],
};

function preparar(bancoPreguntas: BancoEvaluacion | null = bancoPreguntasFixture) {
    mocks.useEvaluacion.mockReturnValue({
        evaluacion: evaluacionBanco,
        cargando: false,
        error: '',
    });
    mocks.useBancoPreguntas.mockReturnValue({
        banco: bancoPreguntas,
        conocidas: Object.fromEntries(
            (bancoPreguntas?.preguntas ?? []).map((item) => [item.pregunta_id, { ...item, activo: true }]),
        ),
        cargando: false,
        error: '',
    });
}

describe('SeleccionPreguntas', () => {
    beforeEach(() => {
        mocks.push.mockReset();
        mocks.useEvaluacion.mockReset();
        mocks.useBancoPreguntas.mockReset();
        mocks.guardarSeleccion.mockReset().mockResolvedValue({});
        preparar();
    });

    afterEach(cleanup);

    it('carga el banco de la materia de la evaluación, filtra por tema y búsqueda y cuenta el banco visible', () => {
        render(<SeleccionPreguntas examenId={5} />);

        expect(mocks.useBancoPreguntas).toHaveBeenCalledWith(5, 1, []);
        expect(screen.getByLabelText('Filtrar por tema')).toBeTruthy();
        expect(screen.getByText('2 de 2 preguntas en tu banco')).toBeTruthy();

        fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en el banco' }), {
            target: { value: 'limite' },
        });

        expect(screen.getByText('Límites de una función')).toBeTruthy();
        expect(screen.queryByText('Derivadas básicas')).toBeNull();

        fireEvent.change(screen.getByLabelText('Filtrar por tema'), {
            target: { value: '3' },
        });

        expect(screen.getByText('Ninguna pregunta coincide con la búsqueda.')).toBeTruthy();
        expect(screen.getByText('0 de 2 preguntas en tu banco')).toBeTruthy();
    });

    it('evita guardar una selección vacía y envía el orden seleccionado', async () => {
        render(<SeleccionPreguntas examenId={5} />);

        fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }));
        expect(screen.getByRole('alert').textContent).toContain('Selecciona al menos una pregunta.');
        expect(mocks.guardarSeleccion).not.toHaveBeenCalled();

        fireEvent.click(screen.getByText('Límites de una función'));
        fireEvent.click(screen.getByText('Derivadas básicas'));
        fireEvent.click(screen.getByRole('button', { name: 'Siguiente (2) →' }));

        await waitFor(() => {
            expect(mocks.guardarSeleccion).toHaveBeenCalledWith(5, {
                modo_seleccion: 'manual',
                pregunta_ids: [10, 11],
                puntajes: [
                    { pregunta_id: 10, puntaje: 5 },
                    { pregunta_id: 11, puntaje: 5 },
                ],
            });
        });
        expect(mocks.push).toHaveBeenCalledTimes(1);
    });

    it('muestra el error del backend si falla el guardado', async () => {
        mocks.guardarSeleccion.mockRejectedValue({
            isAxiosError: true,
            response: {
                data: { message: 'La evaluación ya no está en borrador.' },
            },
        });
        render(<SeleccionPreguntas examenId={5} />);

        fireEvent.click(screen.getByText('Límites de una función'));
        fireEvent.click(screen.getByRole('button', { name: 'Siguiente (1) →' }));

        expect(await screen.findByText('La evaluación ya no está en borrador.')).toBeTruthy();
        expect(mocks.push).not.toHaveBeenCalled();
    });

    it('envía la dificultad elegida en cada criterio aleatorio', async () => {
        render(<SeleccionPreguntas examenId={5} />);

        fireEvent.click(screen.getByRole('radio', { name: /Aleatorio/ }));
        fireEvent.change(screen.getByLabelText('Tema del criterio 1'), {
            target: { value: '2' },
        });
        fireEvent.change(screen.getByLabelText('Dificultad del criterio 1'), {
            target: { value: 'media' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }));

        await waitFor(() => {
            expect(mocks.guardarSeleccion).toHaveBeenCalledWith(5, {
                modo_seleccion: 'aleatorio',
                criterios: [
                    { tema_id: 2, dificultad: 'media', cantidad: 1 },
                ],
            });
        });
        expect(mocks.push).toHaveBeenCalledTimes(1);
    });

    it('bloquea el guardado aleatorio si falta la dificultad', () => {
        render(<SeleccionPreguntas examenId={5} />);

        fireEvent.click(screen.getByRole('radio', { name: /Aleatorio/ }));
        fireEvent.change(screen.getByLabelText('Tema del criterio 1'), {
            target: { value: '2' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Siguiente →' }));

        expect(screen.getByRole('alert').textContent).toContain(
            'Selecciona un tema y una dificultad en cada criterio',
        );
        expect(mocks.guardarSeleccion).not.toHaveBeenCalled();
    });
});

function preguntaSeleccionada(
    id: number,
    puntaje: number,
): PreguntaSeleccionada {
    return {
        pregunta_id: id,
        enunciado: `Pregunta ${id}`,
        dificultad: null,
        tipo_respuesta: 'opcion_unica',
        puntos: puntaje,
        puntaje,
        usada_en: 0,
        activo: true,
        tema: { tema_id: 1, nombre_tema: 'Álgebra' },
        materia: { materia_id: 1, nombre: 'Matemática' },
    };
}

function evaluacion(puntajeTotal: number | null): EvaluacionDetalle {
    const preguntas = [preguntaSeleccionada(1, 6), preguntaSeleccionada(2, 5)];

    return {
        examen_id: 24,
        titulo: 'Parcial 1',
        instrucciones: null,
        estado: 'borrador',
        fecha: null,
        modo_seleccion: 'manual',
        orden_preguntas: 'definido',
        duracion_min: null,
        puntaje_total: puntajeTotal,
        disponible_desde: null,
        disponible_hasta: null,
        modo_entrega_nota: 'al_publicar',
        modo_asignacion: 'paralelos',
        materia: { materia_id: 1, nombre: 'Matemática' },
        semestre: { semestre_id: 1, gestion: '2026' },
        paralelos: [],
        total_preguntas: preguntas.length,
        total_inscritos: 0,
        resultados_publicados_en: null,
        pregunta_ids: preguntas.map((pregunta) => pregunta.pregunta_id),
        preguntas,
        criterios: [],
    };
}

function banco(): BancoEvaluacion {
    return {
        materia_id: 1,
        total_banco: 2,
        preguntas: [],
        temas: [],
    };
}

beforeEach(() => {
    mocks.push.mockReset();
    mocks.guardarSeleccion.mockReset().mockResolvedValue({
        modo_seleccion: 'manual',
        pregunta_ids: [1, 2],
        criterios: [],
        total_preguntas: 2,
    });
    mocks.useBancoPreguntas.mockReturnValue({
        banco: banco(),
        conocidas: {
            1: preguntaSeleccionada(1, 6),
            2: preguntaSeleccionada(2, 5),
        },
        cargando: false,
        error: '',
        recargar: vi.fn(),
    });
});

afterEach(cleanup);

describe('SeleccionPreguntas — validación de la suma de puntajes', () => {
    it('bloquea el guardado cuando la suma supera el puntaje total', async () => {
        mocks.useEvaluacion.mockReturnValue({
            evaluacion: evaluacion(10),
            cargando: false,
            error: '',
            recargar: vi.fn(),
        });

        render(<SeleccionPreguntas examenId={24} />);

        fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));

        expect(
            await screen.findByText(
                /La suma de los puntajes \(11 pts\) no puede superar el puntaje total configurado \(10 pts\)\./,
            ),
        ).toBeDefined();
        expect(mocks.guardarSeleccion).not.toHaveBeenCalled();
        expect(mocks.push).not.toHaveBeenCalled();
    });

    it('guarda los puntajes cuando la suma cabe en el total', async () => {
        mocks.useEvaluacion.mockReturnValue({
            evaluacion: evaluacion(11),
            cargando: false,
            error: '',
            recargar: vi.fn(),
        });

        render(<SeleccionPreguntas examenId={24} />);

        fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));

        await waitFor(() => {
            expect(mocks.guardarSeleccion).toHaveBeenCalledWith(24, {
                modo_seleccion: 'manual',
                pregunta_ids: [1, 2],
                puntajes: [
                    { pregunta_id: 1, puntaje: 6 },
                    { pregunta_id: 2, puntaje: 5 },
                ],
            });
        });
        expect(mocks.push).toHaveBeenCalledWith(
            '/docente/evaluaciones/24/configuracion',
        );
    });
});

function preguntaConIncisos(
    id: number,
    total: number,
    incisos: { letra: string; puntaje: number }[],
): PreguntaSeleccionada {
    return {
        ...preguntaSeleccionada(id, total),
        incisos: incisos.map((inciso) => ({
            letra: inciso.letra,
            puntaje_max: inciso.puntaje,
            puntaje: inciso.puntaje,
        })),
        puntajes_incisos: null,
    };
}

function evaluacionConIncisos(
    preguntas: PreguntaSeleccionada[],
    puntajeTotal: number | null,
): EvaluacionDetalle {
    return {
        ...evaluacion(puntajeTotal),
        pregunta_ids: preguntas.map((item) => item.pregunta_id),
        preguntas,
        total_preguntas: preguntas.length,
    };
}

describe('SeleccionPreguntas — puntajes por inciso y reparto', () => {
    const primera = preguntaConIncisos(1, 6, [
        { letra: 'a', puntaje: 2 },
        { letra: 'b', puntaje: 4 },
    ]);
    const segunda = preguntaConIncisos(2, 4, [
        { letra: 'a', puntaje: 1 },
        { letra: 'b', puntaje: 3 },
    ]);

    function prepararConIncisos(puntajeTotal: number) {
        mocks.useEvaluacion.mockReturnValue({
            evaluacion: evaluacionConIncisos([primera, segunda], puntajeTotal),
            cargando: false,
            error: '',
            recargar: vi.fn(),
        });
        mocks.useBancoPreguntas.mockReturnValue({
            banco: banco(),
            conocidas: {
                1: primera,
                2: segunda,
            },
            cargando: false,
            error: '',
            recargar: vi.fn(),
        });
    }

    it('envía el desglose solo para preguntas con varios incisos', async () => {
        prepararConIncisos(10);

        render(<SeleccionPreguntas examenId={24} />);

        expect(
            screen.getByLabelText('Puntaje del inciso a de la pregunta 1'),
        ).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));

        await waitFor(() => {
            expect(mocks.guardarSeleccion).toHaveBeenCalledWith(24, {
                modo_seleccion: 'manual',
                pregunta_ids: [1, 2],
                puntajes: [
                    {
                        pregunta_id: 1,
                        puntaje: 6,
                        incisos: [
                            { letra: 'a', puntaje: 2 },
                            { letra: 'b', puntaje: 4 },
                        ],
                    },
                    {
                        pregunta_id: 2,
                        puntaje: 4,
                        incisos: [
                            { letra: 'a', puntaje: 1 },
                            { letra: 'b', puntaje: 3 },
                        ],
                    },
                ],
            });
        });
    });

    it('reescala los incisos al cambiar el total de la pregunta', async () => {
        prepararConIncisos(20);

        render(<SeleccionPreguntas examenId={24} />);

        fireEvent.change(screen.getAllByLabelText('Puntaje')[0], {
            target: { value: '12' },
        });

        expect(
            (
                screen.getByLabelText(
                    'Puntaje del inciso a de la pregunta 1',
                ) as HTMLInputElement
            ).value,
        ).toBe('4');
        expect(
            (
                screen.getByLabelText(
                    'Puntaje del inciso b de la pregunta 1',
                ) as HTMLInputElement
            ).value,
        ).toBe('8');

        fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));

        await waitFor(() => {
            expect(mocks.guardarSeleccion).toHaveBeenCalledWith(
                24,
                expect.objectContaining({
                    puntajes: expect.arrayContaining([
                        {
                            pregunta_id: 1,
                            puntaje: 12,
                            incisos: [
                                { letra: 'a', puntaje: 4 },
                                { letra: 'b', puntaje: 8 },
                            ],
                        },
                    ]),
                }),
            );
        });
    });

    it('bloquea el guardado si los incisos no suman el puntaje de la pregunta', async () => {
        prepararConIncisos(10);

        render(<SeleccionPreguntas examenId={24} />);

        fireEvent.change(
            screen.getByLabelText('Puntaje del inciso a de la pregunta 1'),
            { target: { value: '1' } },
        );
        fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));

        expect(
            await screen.findAllByRole('alert'),
        ).not.toHaveLength(0);
        expect(mocks.guardarSeleccion).not.toHaveBeenCalled();
    });

    it('reparte el total configurado en partes iguales', async () => {
        prepararConIncisos(10);

        render(<SeleccionPreguntas examenId={24} />);

        fireEvent.click(
            screen.getByRole('button', { name: 'Repartir en partes iguales' }),
        );
        fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));

        await waitFor(() => {
            expect(mocks.guardarSeleccion).toHaveBeenCalledWith(
                24,
                expect.objectContaining({
                    puntajes: [
                        {
                            pregunta_id: 1,
                            puntaje: 5,
                            incisos: [
                                { letra: 'a', puntaje: 1.67 },
                                { letra: 'b', puntaje: 3.33 },
                            ],
                        },
                        {
                            pregunta_id: 2,
                            puntaje: 5,
                            incisos: [
                                { letra: 'a', puntaje: 1.25 },
                                { letra: 'b', puntaje: 3.75 },
                            ],
                        },
                    ],
                }),
            );
        });
    });

    it('reparte proporcionalmente hacia un total objetivo', async () => {
        prepararConIncisos(20);

        render(<SeleccionPreguntas examenId={24} />);

        fireEvent.change(screen.getByLabelText('Total objetivo'), {
            target: { value: '20' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'Repartir proporcional' }),
        );
        fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));

        await waitFor(() => {
            expect(mocks.guardarSeleccion).toHaveBeenCalledWith(
                24,
                expect.objectContaining({
                    puntajes: [
                        {
                            pregunta_id: 1,
                            puntaje: 12,
                            incisos: [
                                { letra: 'a', puntaje: 4 },
                                { letra: 'b', puntaje: 8 },
                            ],
                        },
                        {
                            pregunta_id: 2,
                            puntaje: 8,
                            incisos: [
                                { letra: 'a', puntaje: 2 },
                                { letra: 'b', puntaje: 6 },
                            ],
                        },
                    ],
                }),
            );
        });
    });
});
