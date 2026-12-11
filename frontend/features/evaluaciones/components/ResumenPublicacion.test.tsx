import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import ResumenPublicacion from './ResumenPublicacion';
import type { ResumenEvaluacion, ResumenPuntajes } from '../types';

const mocks = vi.hoisted(() => ({
    getResumen: vi.fn(),
    guardarPuntajes: vi.fn(),
    push: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: mocks.push }),
}));

vi.mock('../services/evaluaciones.service', () => ({
    evaluacionesService: {
        getResumen: mocks.getResumen,
        guardarPuntajes: mocks.guardarPuntajes,
        publicar: vi.fn(),
        publicarRespuestas: vi.fn(),
    },
}));

function puntajes(
    sobrescribir: Partial<ResumenPuntajes> = {},
): ResumenPuntajes {
    return {
        origen: 'seleccion',
        disponible: true,
        puntaje_total: 15,
        temas: [
            {
                tema_id: 1,
                nombre_tema: 'Álgebra',
                cantidad_candidatas: 2,
                cantidad_seleccionada: 2,
                puntaje_maximo: 10,
                garantizado: true,
                motivo: null,
                detalle: null,
            },
            {
                tema_id: 2,
                nombre_tema: 'Geometría',
                cantidad_candidatas: 1,
                cantidad_seleccionada: 1,
                puntaje_maximo: 5,
                garantizado: true,
                motivo: null,
                detalle: null,
            },
        ],
        preguntas: [],
        preguntas_sin_puntaje: [],
        motivo: null,
        detalle: null,
        ...sobrescribir,
    };
}

function resumen(sobrescribir: Partial<ResumenEvaluacion> = {}): ResumenEvaluacion {
    return {
        examen_id: 24,
        titulo: 'Parcial 1',
        instrucciones: null,
        estado: 'borrador',
        fecha: null,
        modo_seleccion: 'manual',
        orden_preguntas: 'definido',
        duracion_min: 90,
        puntaje_total: null,
        disponible_desde: '2026-11-07T12:00:00.000Z',
        disponible_hasta: '2026-11-07T14:30:00.000Z',
        modo_entrega_nota: 'al_publicar',
        modo_asignacion: 'paralelos',
        materia: { materia_id: 1, nombre: 'Investigación Operativa' },
        semestre: { semestre_id: 1, gestion: '2026-II' },
        paralelos: [{ paralelo_id: 10, nombre_paralelo: 'A' }],
        total_preguntas: 3,
        total_inscritos: 0,
        resultados_publicados_en: null,
        pregunta_ids: [1, 2, 3],
        preguntas: [],
        criterios: [],
        estudiantes_asignados: [],
        total_estudiantes: 0,
        puntajes: puntajes(),
        ...sobrescribir,
    };
}

beforeEach(() => {
    mocks.getResumen.mockReset();
    mocks.guardarPuntajes.mockReset();
    mocks.push.mockReset();
});

afterEach(() => {
    cleanup();
});

async function renderizar(datos: ResumenEvaluacion) {
    mocks.getResumen.mockResolvedValue(datos);

    render(<ResumenPublicacion examenId={datos.examen_id} />);

    await screen.findByRole('heading', { name: /Resumen de la evaluación/ });
}

describe('ResumenPublicacion — puntajes de evaluaciones manuales', () => {
    it('muestra el puntaje total derivado y la cantidad de preguntas', async () => {
        await renderizar(resumen());

        expect(screen.getByText('Suma de puntajes')).toBeDefined();
        // Aparece en la fila del resumen y en el total de la distribución.
        expect(screen.getAllByText('15 pts')).toHaveLength(2);
        expect(screen.getByText('3 preguntas')).toBeDefined();
    });

    it('muestra la distribución de puntos por tema', async () => {
        await renderizar(resumen());

        expect(screen.getByText('Distribución de puntajes')).toBeDefined();
        expect(screen.getByText('Álgebra')).toBeDefined();
        expect(screen.getByText('2 preguntas · 10 pts')).toBeDefined();
        expect(screen.getByText('Geometría')).toBeDefined();
        expect(screen.getByText('1 pregunta · 5 pts')).toBeDefined();
        expect(screen.getAllByText('15 pts')).toHaveLength(2);
    });

    it('muestra el puntaje editable de cada pregunta y si coincide con el total configurado', async () => {
        await renderizar(
            resumen({
                puntaje_total: 16,
                puntajes: puntajes({
                    preguntas: [
                        {
                            pregunta_id: 1,
                            tema_id: 1,
                            enunciado: 'Pregunta sobre álgebra',
                            puntaje_maximo: 10,
                            incisos: [],
                        },
                        {
                            pregunta_id: 2,
                            tema_id: 2,
                            enunciado: 'Pregunta sobre geometría',
                            puntaje_maximo: 5,
                            incisos: [],
                        },
                    ],
                }),
            }),
        );

        expect(screen.getByText('Puntaje por pregunta')).toBeDefined();
        expect(
            (screen.getByLabelText('Puntaje de la pregunta 1') as HTMLInputElement)
                .value,
        ).toBe('10');
        expect(
            (screen.getByLabelText('Puntaje de la pregunta 2') as HTMLInputElement)
                .value,
        ).toBe('5');
        expect(screen.getByText('Puntaje total configurado')).toBeDefined();
        expect(screen.getByText('16 pts')).toBeDefined();
        expect(screen.getByText('La suma no coincide')).toBeDefined();
        expect(
            screen.getByText('Falta 1 punto para llegar al total configurado.'),
        ).toBeDefined();
    });

    it('informa las preguntas sin puntaje válido y su motivo', async () => {
        await renderizar(
            resumen({
                total_preguntas: 4,
                puntajes: puntajes({
                    preguntas_sin_puntaje: [
                        {
                            pregunta_id: 4,
                            enunciado: 'Pregunta sin incisos',
                            motivo: 'sin_incisos',
                        },
                    ],
                }),
            }),
        );

        const alerta = await screen.findByRole('alert');
        expect(alerta.textContent).toContain('Preguntas sin puntaje válido');
        expect(alerta.textContent).toContain('Pregunta sin incisos');
        expect(alerta.textContent).toContain('No tiene incisos.');
        expect(screen.getByText('1 pregunta')).toBeDefined();
    });
});

describe('ResumenPublicacion — edición de puntajes en el paso 5', () => {
    function resumenEditable(): ResumenEvaluacion {
        return resumen({
            puntaje_total: 20,
            puntajes: puntajes({
                puntaje_total: 20,
                preguntas: [
                    {
                        pregunta_id: 1,
                        tema_id: 1,
                        enunciado: 'Pregunta A',
                        puntaje_maximo: 10,
                        incisos: [],
                    },
                    {
                        pregunta_id: 2,
                        tema_id: 1,
                        enunciado: 'Pregunta B',
                        puntaje_maximo: 10,
                        incisos: [],
                    },
                ],
            }),
        });
    }

    function cambiar(indice: number, valor: string) {
        fireEvent.change(
            screen.getByLabelText(`Puntaje de la pregunta ${indice}`),
            { target: { value: valor } },
        );
    }

    it('solo habilita el guardado cuando la suma coincide con el total', async () => {
        await renderizar(resumenEditable());

        const boton = screen.getByRole('button', {
            name: 'Guardar puntajes',
        }) as HTMLButtonElement;

        expect(boton.disabled).toBe(true);

        cambiar(1, '11');
        expect(boton.disabled).toBe(true);
        expect(
            screen.getByText(/supera el puntaje total configurado/),
        ).toBeDefined();

        cambiar(1, '9');
        expect(boton.disabled).toBe(true);
        expect(
            screen.getByText(
                'Falta 1 punto para llegar al total configurado.',
            ),
        ).toBeDefined();

        cambiar(1, '12');
        cambiar(2, '8');
        expect(boton.disabled).toBe(false);
        expect(
            screen.getByText(
                'La suma coincide con el puntaje total configurado.',
            ),
        ).toBeDefined();
    });

    it('guarda los puntajes editados y refresca el resumen', async () => {
        const actualizado = resumen({
            puntaje_total: 20,
            puntajes: puntajes({
                puntaje_total: 20,
                preguntas: [
                    {
                        pregunta_id: 1,
                        tema_id: 1,
                        enunciado: 'Pregunta A',
                        puntaje_maximo: 12,
                        incisos: [],
                    },
                    {
                        pregunta_id: 2,
                        tema_id: 1,
                        enunciado: 'Pregunta B',
                        puntaje_maximo: 8,
                        incisos: [],
                    },
                ],
            }),
        });

        mocks.getResumen
            .mockResolvedValueOnce(resumenEditable())
            .mockResolvedValueOnce(actualizado);
        mocks.guardarPuntajes.mockResolvedValueOnce({ examen_id: 24 });

        render(<ResumenPublicacion examenId={24} />);
        await screen.findByRole('heading', {
            name: /Resumen de la evaluación/,
        });

        cambiar(1, '12');
        cambiar(2, '8');

        const boton = screen.getByRole('button', {
            name: 'Guardar puntajes',
        }) as HTMLButtonElement;
        expect(boton.disabled).toBe(false);
        fireEvent.click(boton);

        await waitFor(() => {
            expect(mocks.guardarPuntajes).toHaveBeenCalledWith(24, {
                puntajes: [
                    { pregunta_id: 1, puntaje: 12 },
                    { pregunta_id: 2, puntaje: 8 },
                ],
            });
        });
        expect(await screen.findByText('Puntajes guardados.')).toBeDefined();
        expect(mocks.getResumen).toHaveBeenCalledTimes(2);
        expect(
            (
                screen.getByLabelText(
                    'Puntaje de la pregunta 1',
                ) as HTMLInputElement
            ).value,
        ).toBe('12');
    });

    it('ofrece edición por tema en un borrador aleatorio pero no si está publicada', async () => {
        await renderizar(
            resumen({
                modo_seleccion: 'aleatorio',
                total_preguntas: 2,
                criterios: [
                    { tema_id: 1, nombre_tema: 'Álgebra', dificultad: 'media', cantidad: 2 },
                ],
                puntaje_total: 20,
                puntajes: puntajes({
                    origen: 'calculo_previo',
                    puntaje_total: 20,
                    temas: [
                        {
                            tema_id: 1,
                            nombre_tema: 'Álgebra',
                            cantidad_candidatas: 4,
                            cantidad_seleccionada: 2,
                            puntaje_maximo: 20,
                            garantizado: true,
                            motivo: null,
                            detalle: null,
                        },
                    ],
                }),
            }),
        );

        expect(
            (
                screen.getByLabelText(
                    'Puntaje de cada pregunta de Álgebra',
                ) as HTMLInputElement
            ).value,
        ).toBe('10');

        cleanup();

        await renderizar(
            resumen({
                estado: 'publicado',
                total_preguntas: 2,
                criterios: [
                    { tema_id: 1, nombre_tema: 'Álgebra', dificultad: 'media', cantidad: 2 },
                ],
                puntaje_total: 20,
                puntajes: puntajes({
                    origen: 'instantanea',
                    puntaje_total: 20,
                    temas: [
                        {
                            tema_id: 1,
                            nombre_tema: 'Álgebra',
                            cantidad_candidatas: 4,
                            cantidad_seleccionada: 2,
                            puntaje_maximo: 20,
                            garantizado: true,
                            motivo: null,
                            detalle: null,
                        },
                    ],
                }),
            }),
        );

        expect(
            screen.queryByLabelText('Puntaje de cada pregunta de Álgebra'),
        ).toBeNull();
    });
});

describe('ResumenPublicacion — borradores aleatorios', () => {
    function resumenAleatorioBorrador(
        sobrescribir: Partial<ResumenPuntajes> = {},
    ): ResumenEvaluacion {
        return resumen({
            modo_seleccion: 'aleatorio',
            total_preguntas: 2,
            pregunta_ids: [],
            criterios: [{ tema_id: 1, nombre_tema: 'Álgebra', dificultad: 'media', cantidad: 2 }],
            puntajes: puntajes({
                origen: 'calculo_previo',
                puntaje_total: 10,
                temas: [
                    {
                        tema_id: 1,
                        nombre_tema: 'Álgebra',
                        cantidad_candidatas: 4,
                        cantidad_seleccionada: 2,
                        puntaje_maximo: 10,
                        garantizado: true,
                        motivo: null,
                        detalle: null,
                    },
                ],
                ...sobrescribir,
            }),
        });
    }

    it('muestra candidatas, seleccionadas y el puntaje garantizado', async () => {
        await renderizar(resumenAleatorioBorrador());

        expect(screen.getByText('Puntaje máximo garantizado')).toBeDefined();
        expect(screen.getAllByText('10 pts')).toHaveLength(2);
        expect(screen.getByText('2 de 4 preguntas · 10 pts')).toBeDefined();
        expect(
            screen.queryByText('No determinable antes de iniciar'),
        ).toBeNull();
    });

    it('permite editar cada pregunta y sincroniza el valor de su tema', async () => {
        await renderizar(
            resumen({
                modo_seleccion: 'aleatorio',
                total_preguntas: 2,
                pregunta_ids: [],
                criterios: [
                    { tema_id: 1, nombre_tema: 'Álgebra', dificultad: 'media', cantidad: 2 },
                ],
                puntaje_total: 20,
                puntajes: puntajes({
                    origen: 'calculo_previo',
                    puntaje_total: 10,
                    temas: [
                        {
                            tema_id: 1,
                            nombre_tema: 'Álgebra',
                            cantidad_candidatas: 2,
                            cantidad_seleccionada: 2,
                            puntaje_maximo: 10,
                            garantizado: true,
                            motivo: null,
                            detalle: null,
                        },
                    ],
                    preguntas: [
                        {
                            pregunta_id: 1,
                            tema_id: 1,
                            enunciado: 'Pregunta A',
                            puntaje_maximo: 5,
                            incisos: [],
                        },
                        {
                            pregunta_id: 2,
                            tema_id: 1,
                            enunciado: 'Pregunta B',
                            puntaje_maximo: 5,
                            incisos: [],
                        },
                    ],
                }),
            }),
        );

        const primera = screen.getByLabelText(
            'Puntaje de la pregunta 1 de Álgebra',
        ) as HTMLInputElement;
        const segunda = screen.getByLabelText(
            'Puntaje de la pregunta 2 de Álgebra',
        ) as HTMLInputElement;

        expect(primera.value).toBe('5');
        expect(segunda.value).toBe('5');

        fireEvent.change(primera, { target: { value: '7' } });

        expect(segunda.value).toBe('7');
    });

    it('valida la suma y guarda el puntaje uniforme de cada tema', async () => {
        function datosAleatorios(
            valores: { algebra: number; geometria: number },
            guardados: boolean,
        ): ResumenEvaluacion {
            return resumen({
                modo_seleccion: 'aleatorio',
                total_preguntas: 4,
                pregunta_ids: [],
                criterios: [
                    { tema_id: 1, nombre_tema: 'Álgebra', dificultad: 'media', cantidad: 2 },
                    { tema_id: 2, nombre_tema: 'Geometría', dificultad: 'dificil', cantidad: 2 },
                ],
                puntaje_total: 20,
                puntajes: puntajes({
                    origen: 'calculo_previo',
                    puntaje_total: 20,
                    temas: [
                        {
                            tema_id: 1,
                            nombre_tema: 'Álgebra',
                            cantidad_candidatas: 4,
                            cantidad_seleccionada: 2,
                            puntaje_maximo: valores.algebra * 2,
                            garantizado: true,
                            motivo: null,
                            detalle: null,
                            ...(guardados
                                ? { puntaje_por_pregunta: valores.algebra }
                                : {}),
                        },
                        {
                            tema_id: 2,
                            nombre_tema: 'Geometría',
                            cantidad_candidatas: 4,
                            cantidad_seleccionada: 2,
                            puntaje_maximo: valores.geometria * 2,
                            garantizado: true,
                            motivo: null,
                            detalle: null,
                            ...(guardados
                                ? { puntaje_por_pregunta: valores.geometria }
                                : {}),
                        },
                    ],
                }),
            });
        }

        mocks.getResumen
            .mockResolvedValueOnce(
                datosAleatorios({ algebra: 5, geometria: 5 }, false),
            )
            .mockResolvedValueOnce(
                datosAleatorios({ algebra: 4, geometria: 6 }, true),
            );
        mocks.guardarPuntajes.mockResolvedValueOnce({ examen_id: 24 });

        render(<ResumenPublicacion examenId={24} />);
        await screen.findByRole('heading', {
            name: /Resumen de la evaluación/,
        });

        const algebra = screen.getByLabelText(
            'Puntaje de cada pregunta de Álgebra',
        ) as HTMLInputElement;
        const geometria = screen.getByLabelText(
            'Puntaje de cada pregunta de Geometría',
        ) as HTMLInputElement;
        const boton = screen.getByRole('button', {
            name: 'Guardar puntajes',
        }) as HTMLButtonElement;

        expect(algebra.value).toBe('5');
        expect(geometria.value).toBe('5');
        expect(boton.disabled).toBe(true);

        fireEvent.change(algebra, { target: { value: '6' } });
        expect(boton.disabled).toBe(true);
        expect(
            screen.getByText(/supera el puntaje total configurado/),
        ).toBeDefined();

        fireEvent.change(algebra, { target: { value: '4' } });
        fireEvent.change(geometria, { target: { value: '6' } });
        expect(
            screen.getByText(
                'La suma coincide con el puntaje total configurado.',
            ),
        ).toBeDefined();
        expect(boton.disabled).toBe(false);

        fireEvent.click(boton);

        await waitFor(() => {
            expect(mocks.guardarPuntajes).toHaveBeenCalledWith(24, {
                puntajes_temas: [
                    { tema_id: 1, puntaje: 4 },
                    { tema_id: 2, puntaje: 6 },
                ],
            });
        });
        expect(await screen.findByText('Puntajes guardados.')).toBeDefined();
        expect(mocks.getResumen).toHaveBeenCalledTimes(2);
        expect(
            (
                screen.getByLabelText(
                    'Puntaje de cada pregunta de Álgebra',
                ) as HTMLInputElement
            ).value,
        ).toBe('4');
    });

    it('advierte y no muestra un total cuando no puede garantizarse', async () => {
        const detalle =
            'El tema "Álgebra" contiene preguntas con puntajes máximos diferentes; solo se puede seleccionar una parte de un pool con puntajes uniformes.';

        await renderizar(
            resumenAleatorioBorrador({
                disponible: false,
                puntaje_total: null,
                motivo: 'puntajes_no_uniformes',
                detalle,
                temas: [
                    {
                        tema_id: 1,
                        nombre_tema: 'Álgebra',
                        cantidad_candidatas: 4,
                        cantidad_seleccionada: 2,
                        puntaje_maximo: null,
                        garantizado: false,
                        motivo: 'puntajes_no_uniformes',
                        detalle,
                    },
                ],
            }),
        );

        expect(
            screen.getByText('No se puede garantizar el puntaje'),
        ).toBeDefined();
        expect(
            screen.getAllByText(detalle).length,
        ).toBeGreaterThan(0);
        expect(screen.getAllByText('No se puede garantizar')).toHaveLength(2);
        expect(screen.getByText('2 de 4 preguntas · Sin garantía')).toBeDefined();
        expect(
            screen.queryByText('No determinable antes de iniciar'),
        ).toBeNull();
    });
});

describe('ResumenPublicacion — evaluaciones publicadas', () => {
    it('muestra las cantidades y el total definitivos de la instantánea', async () => {
        await renderizar(
            resumen({
                estado: 'publicado',
                modo_seleccion: 'aleatorio',
                total_preguntas: 2,
                pregunta_ids: [],
                criterios: [
                    { tema_id: 1, nombre_tema: 'Álgebra', dificultad: 'media', cantidad: 2 },
                ],
                puntajes: puntajes({
                    origen: 'instantanea',
                    puntaje_total: 20,
                    preguntas: [
                        {
                            pregunta_id: 31,
                            tema_id: 1,
                            enunciado: null,
                            puntaje_maximo: 10,
                            incisos: [],
                        },
                    ],
                    temas: [
                        {
                            tema_id: 1,
                            nombre_tema: 'Álgebra',
                            cantidad_candidatas: 4,
                            cantidad_seleccionada: 2,
                            puntaje_maximo: 20,
                            garantizado: true,
                            motivo: null,
                            detalle: null,
                        },
                    ],
                }),
            }),
        );

        expect(screen.getByText('Puntaje máximo total')).toBeDefined();
        expect(screen.getAllByText('20 pts')).toHaveLength(2);
        expect(screen.getByText('2 de 4 preguntas · 20 pts')).toBeDefined();
        expect(
            screen.getByText('Pregunta #31').parentElement?.textContent,
        ).toContain('10 pts');
        expect(
            screen.queryByText('No determinable antes de iniciar'),
        ).toBeNull();
    });

    it('informa la falta de instantánea sin usar el mensaje de borrador', async () => {
        await renderizar(
            resumen({
                estado: 'publicado',
                modo_seleccion: 'aleatorio',
                total_preguntas: 0,
                pregunta_ids: [],
                puntajes: puntajes({
                    origen: 'instantanea',
                    disponible: false,
                    puntaje_total: null,
                    temas: [],
                    motivo: 'sin_instantanea',
                    detalle:
                        'La evaluación está publicada pero no tiene una instantánea del pool aleatorio.',
                }),
            }),
        );

        expect(screen.getAllByText(/Sin instantánea/).length).toBeGreaterThan(0);
        expect(
            screen.queryByText('No determinable antes de iniciar'),
        ).toBeNull();
    });
});
