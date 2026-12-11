import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import RevisionGeneracionIa from './RevisionGeneracionIa';
import { iageneracionService } from '../services/iageneracion.service';
import { DESCRIPCIONES_DIFICULTAD } from '../etiquetas';
import type {
    GeneracionIaDetalle,
    PropuestaGeneracionIa,
} from '../types';

vi.mock('../services/iageneracion.service', () => ({
    iageneracionService: {
        obtener: vi.fn(),
        actualizarPropuesta: vi.fn(),
        aceptarPropuesta: vi.fn(),
        descartarPropuesta: vi.fn(),
        insertarPropuesta: vi.fn(),
    },
}));

function propuesta(
    tipo: PropuestaGeneracionIa['tipo_respuesta'],
): PropuestaGeneracionIa {
    const base = {
        propuesta_id: 15,
        tipo_respuesta: tipo,
        estado: 'pendiente' as const,
        pregunta_id: null,
    };

    switch (tipo) {
        case 'opcion_unica':
            return {
                ...base,
                tipo_respuesta: tipo,
                contenido: {
                    enunciado: 'Ãƒâ€šÃ‚Â¿CuÃƒÆ’Ã‚Â¡l es correcta?',
                    dificultad: 'media',
                    puntaje_max: 2,
                    opciones: [
                        { texto_opcion: 'Respuesta A', es_correcta: true },
                        { texto_opcion: 'Respuesta B', es_correcta: false },
                    ],
                },
            };
        case 'opcion_multiple':
            return {
                ...base,
                tipo_respuesta: tipo,
                contenido: {
                    enunciado: 'Selecciona todas las correctas.',
                    dificultad: 'media',
                    puntaje_max: 2,
                    opciones: [
                        { texto_opcion: 'Correcta A', es_correcta: true },
                        { texto_opcion: 'Correcta B', es_correcta: true },
                    ],
                },
            };
        case 'verdadero_falso':
            return {
                ...base,
                tipo_respuesta: tipo,
                contenido: {
                    enunciado: 'La afirmaciÃƒÆ’Ã‚Â³n es correcta.',
                    dificultad: 'facil',
                    puntaje_max: 1,
                    opciones: [
                        { texto_opcion: 'Verdadero', es_correcta: true },
                        { texto_opcion: 'Falso', es_correcta: false },
                    ],
                },
            };
        case 'numerica':
            return {
                ...base,
                tipo_respuesta: tipo,
                contenido: {
                    enunciado: 'Ãƒâ€šÃ‚Â¿CuÃƒÆ’Ã‚Â¡nto es 2 + 2?',
                    dificultad: 'facil',
                    puntaje_max: 1,
                    valor_correcto: 4,
                    tolerancia: 0.1,
                },
            };
        case 'desarrollo':
            return {
                ...base,
                tipo_respuesta: tipo,
                contenido: {
                    enunciado: 'Explica el procedimiento.',
                    dificultad: 'dificil',
                    puntaje_max: 3,
                    solucion_referencia: 'Aplicar la regla indicada.',
                },
            };
    }
}

function detalle(
    propuestas: PropuestaGeneracionIa[],
): GeneracionIaDetalle {
    return {
        generacion_id: 12,
        estado: 'completada',
        tipo_respuesta: propuestas[0]?.tipo_respuesta ?? 'opcion_unica',
        dificultad: 'media',
        cantidad: propuestas.length,
        cantidad_generada: propuestas.length,
        materia_id: 2,
        materia: 'MatemÃƒÆ’Ã‚Â¡tica',
        tema_id: 4,
        tema: 'Funciones',
        proveedor: 'fake',
        modelo: 'fake',
        tokens: { entrada: 1, salida: 2, total: 3 },
        error_mensaje: null,
        iniciada_en: null,
        finalizada_en: null,
        fecha: '2026-11-04T20:00:00.000Z',
        materiales: [{ material_id: 5, titulo: 'Apuntes de funciones' }],
        propuestas,
    };
}

describe('RevisionGeneracionIa', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.restoreAllMocks();
        vi.spyOn(window, 'confirm').mockReturnValue(true);
    });
    afterEach(cleanup);

    it.each([
        ['opcion_unica', 'Ãƒâ€šÃ‚Â¿CuÃƒÆ’Ã‚Â¡l es correcta?'],
        ['opcion_multiple', 'Selecciona todas las correctas.'],
        ['verdadero_falso', 'La afirmaciÃƒÆ’Ã‚Â³n es correcta.'],
        ['numerica', 'Ãƒâ€šÃ‚Â¿CuÃƒÆ’Ã‚Â¡nto es 2 + 2?'],
        ['desarrollo', 'Explica el procedimiento.'],
    ] as const)(
        'muestra preguntas de tipo %s',
        async (tipo, enunciado) => {
            vi.mocked(iageneracionService.obtener).mockResolvedValue(
                detalle([propuesta(tipo)]),
            );

            render(<RevisionGeneracionIa generacionId={12} />);

            expect(await screen.findByText(enunciado)).toBeTruthy();
            expect(
                screen.getByText('Apuntes de funciones'),
            ).toBeTruthy();
            expect(
                screen.getByText('Respuesta de referencia'),
            ).toBeTruthy();
            expect(
                screen.queryByRole('button', { name: 'Insertar en el banco' }),
            ).toBeNull();
        },
    );

    it('identifica el puntaje de la propuesta como puntaje mÃƒÆ’Ã‚Â¡ximo del inciso', async () => {
        vi.mocked(iageneracionService.obtener).mockResolvedValue(
            detalle([propuesta('opcion_unica')]),
        );

        render(<RevisionGeneracionIa generacionId={12} />);

        expect(
            await screen.findByText(/Puntaje máximo del inciso/),
        ).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Editar' }));

        expect(
            await screen.findByLabelText('Puntaje máximo del inciso'),
        ).toBeTruthy();
        expect(
            screen.getByText(
                'Se asignará al inciso que se crea para esta pregunta.',
            ),
        ).toBeTruthy();
    });

    it('muestra correctamente acentos, eÃƒÆ’Ã‚Â±es y signos de interrogaciÃƒÆ’Ã‚Â³n ya normalizados', async () => {
        vi.mocked(iageneracionService.obtener).mockResolvedValue(
            detalle([
                {
                    propuesta_id: 15,
                    tipo_respuesta: 'opcion_unica',
                    estado: 'pendiente',
                    pregunta_id: null,
                    contenido: {
                        enunciado:
                            'Ãƒâ€šÃ‚Â¿CuÃƒÆ’Ã‚Â¡l es la funciÃƒÆ’Ã‚Â³n de la mitocondria en la cÃƒÆ’Ã‚Â©lula?',
                        dificultad: 'media',
                        puntaje_max: 2,
                        opciones: [
                            {
                                texto_opcion: 'Producir energÃƒÆ’Ã‚Â­a para la cÃƒÆ’Ã‚Â©lula',
                                es_correcta: true,
                            },
                            {
                                texto_opcion: 'Almacenar agua y desechos',
                                es_correcta: false,
                            },
                        ],
                        explicacion:
                            'La mitocondria genera energÃƒÆ’Ã‚Â­a; Ãƒâ€šÃ‚Â¡es el motor de la cÃƒÆ’Ã‚Â©lula!',
                    },
                },
            ]),
        );

        render(<RevisionGeneracionIa generacionId={12} />);

        expect(
            await screen.findByText(
                'Ãƒâ€šÃ‚Â¿CuÃƒÆ’Ã‚Â¡l es la funciÃƒÆ’Ã‚Â³n de la mitocondria en la cÃƒÆ’Ã‚Â©lula?',
            ),
        ).toBeTruthy();
        expect(
            screen.getAllByText('Producir energÃƒÆ’Ã‚Â­a para la cÃƒÆ’Ã‚Â©lula').length,
        ).toBeGreaterThan(0);
        expect(
            screen.getAllByText('Almacenar agua y desechos').length,
        ).toBeGreaterThan(0);
        expect(
            screen.getByText(
                /La mitocondria genera energÃƒÆ’Ã‚Â­a; Ãƒâ€šÃ‚Â¡es el motor de la cÃƒÆ’Ã‚Â©lula!/,
            ),
        ).toBeTruthy();
        // No debe quedar ninguna entidad HTML visible en pantalla.
        expect(screen.queryByText(/&(?:uacute|iquest|ntilde);/)).toBeNull();
    });

    it('valida la ediciÃƒÆ’Ã‚Â³n y envÃƒÆ’Ã‚Â­a el contenido vÃƒÆ’Ã‚Â¡lido actualizado', async () => {
        const inicial = detalle([propuesta('opcion_unica')]);
        const propuestaUnica = propuesta('opcion_unica');
        if (propuestaUnica.tipo_respuesta !== 'opcion_unica') {
            throw new Error('El helper debe producir una pregunta de opciÃƒÆ’Ã‚Â³n ÃƒÆ’Ã‚Âºnica');
        }
        const actualizado = detalle([
            {
                ...propuestaUnica,
                contenido: {
                    ...propuestaUnica.contenido,
                    enunciado: 'Enunciado editado',
                },
            },
        ]);
        vi.mocked(iageneracionService.obtener)
            .mockResolvedValueOnce(inicial)
            .mockResolvedValueOnce(actualizado);
        vi.mocked(iageneracionService.actualizarPropuesta).mockResolvedValue({
            propuesta_id: 15,
            contenido: propuestaUnica.contenido,
            estado: 'pendiente',
            pregunta_id: null,
        });

        render(<RevisionGeneracionIa generacionId={12} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));

        fireEvent.change(screen.getByLabelText('Enunciado'), {
            target: { value: '' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'Guardar cambios' }),
        );

        expect(
            await screen.findByText('Escribe el enunciado de la pregunta.'),
        ).toBeTruthy();
        expect(
            iageneracionService.actualizarPropuesta,
        ).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText('Enunciado'), {
            target: { value: 'Enunciado editado' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'Guardar cambios' }),
        );

        await waitFor(() =>
            expect(
                iageneracionService.actualizarPropuesta,
            ).toHaveBeenCalledWith(
                12,
                15,
                expect.objectContaining({
                    enunciado: 'Enunciado editado',
                    dificultad: 'media',
                    opciones: [
                        { texto_opcion: 'Respuesta A', es_correcta: true },
                        { texto_opcion: 'Respuesta B', es_correcta: false },
                    ],
                }),
            ),
        );
        expect(await screen.findByText('Enunciado editado')).toBeTruthy();
    });

    it('descarta una propuesta tras confirmar, sin insertarla', async () => {
        const original = propuesta('opcion_unica');
        const descartada = { ...original, estado: 'descartada' as const };
        vi.mocked(iageneracionService.obtener)
            .mockResolvedValueOnce(detalle([original]))
            .mockResolvedValue(detalle([descartada]));
        vi.mocked(iageneracionService.descartarPropuesta).mockResolvedValue({
            propuesta_id: 15, contenido: original.contenido,
            estado: 'descartada', pregunta_id: null,
        });
        render(<RevisionGeneracionIa generacionId={12} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {
            name: 'Descartar propuesta',
        }));
        expect(await screen.findByText('Descartada')).toBeTruthy();
        expect(iageneracionService.descartarPropuesta).toHaveBeenCalledWith(12, 15);
        expect(iageneracionService.insertarPropuesta).not.toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Aceptar e insertar 0 preguntas' }).hasAttribute('disabled')).toBe(true);
    });

    it('muestra la dificultad de la generaciÃƒÆ’Ã‚Â³n y la de cada propuesta', async () => {
        const propuestaDificil = propuesta('desarrollo');
        vi.mocked(iageneracionService.obtener).mockResolvedValue({
            ...detalle([propuestaDificil]),
            dificultad: 'dificil',
        });

        render(<RevisionGeneracionIa generacionId={12} />);

        await screen.findByText('Explica el procedimiento.');
        expect(screen.getByText('Difícil')).toBeTruthy();
        expect(
            screen.getByTitle(DESCRIPCIONES_DIFICULTAD.dificil),
        ).toBeTruthy();
    });

    it('permite cambiar la dificultad al editar y la envÃƒÆ’Ã‚Â­a al guardar', async () => {
        const original = propuesta('opcion_unica');

        if (original.tipo_respuesta !== 'opcion_unica') {
            throw new Error('El helper debe producir una pregunta de opciÃƒÆ’Ã‚Â³n ÃƒÆ’Ã‚Âºnica');
        }

        const editada: PropuestaGeneracionIa = {
            ...original,
            contenido: {
                ...original.contenido,
                dificultad: 'dificil',
            },
        };
        vi.mocked(iageneracionService.obtener)
            .mockResolvedValueOnce(detalle([original]))
            .mockResolvedValueOnce({ ...detalle([editada]), dificultad: 'dificil' });
        vi.mocked(iageneracionService.actualizarPropuesta).mockResolvedValue({
            propuesta_id: 15,
            contenido: editada.contenido,
            estado: 'pendiente',
            pregunta_id: null,
        });

        render(<RevisionGeneracionIa generacionId={12} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));

        fireEvent.change(screen.getByLabelText('Dificultad'), {
            target: { value: 'dificil' },
        });
        fireEvent.click(
            screen.getByRole('button', { name: 'Guardar cambios' }),
        );

        await waitFor(() =>
            expect(
                iageneracionService.actualizarPropuesta,
            ).toHaveBeenCalledWith(
                12,
                15,
                expect.objectContaining({
                    dificultad: 'dificil',
                    enunciado: 'Ãƒâ€šÃ‚Â¿CuÃƒÆ’Ã‚Â¡l es correcta?',
                }),
            ),
        );
        expect(
            await screen.findByTitle(DESCRIPCIONES_DIFICULTAD.dificil),
        ).toBeTruthy();
    });

    it('acepta e inserta una propuesta pendiente con un solo clic', async () => {
        const original = propuesta('opcion_unica');
        const insertada = { ...original, estado: 'aceptada' as const, pregunta_id: 44 };
        vi.mocked(iageneracionService.obtener)
            .mockResolvedValueOnce(detalle([original]))
            .mockResolvedValue(detalle([insertada]));
        vi.mocked(iageneracionService.aceptarPropuesta).mockResolvedValue({
            propuesta_id: 15, contenido: original.contenido,
            estado: 'aceptada', pregunta_id: null,
        });
        vi.mocked(iageneracionService.insertarPropuesta).mockResolvedValue({
            propuesta_id: 15, pregunta_id: 44, estado: 'aceptada',
            insertada: true, ya_estaba_insertada: false,
        });
        render(<RevisionGeneracionIa generacionId={12} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Aceptar e insertar' }));
        expect(await screen.findByText('Pregunta insertada en el banco con ID 44.')).toBeTruthy();
        expect(iageneracionService.aceptarPropuesta).toHaveBeenCalledWith(12, 15);
        expect(iageneracionService.insertarPropuesta).toHaveBeenCalledWith(12, 15);
        expect(vi.mocked(iageneracionService.aceptarPropuesta).mock.invocationCallOrder[0])
            .toBeLessThan(vi.mocked(iageneracionService.insertarPropuesta).mock.invocationCallOrder[0]);
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Aceptar e insertar' })).toBeNull();
    });

    it('inserta en lote pendientes y aceptadas, excluyendo descartadas e insertadas', async () => {
        const base = propuesta('opcion_unica');
        const inicial: PropuestaGeneracionIa[] = [
            base,
            { ...base, propuesta_id: 16, estado: 'aceptada' },
            { ...base, propuesta_id: 17, estado: 'descartada' },
            { ...base, propuesta_id: 18, estado: 'aceptada', pregunta_id: 48 },
        ];
        const final = inicial.map((p): PropuestaGeneracionIa =>
            p.propuesta_id <= 16 ? { ...p, estado: 'aceptada', pregunta_id: p.propuesta_id + 30 } : p,
        );
        vi.mocked(iageneracionService.obtener)
            .mockResolvedValueOnce(detalle(inicial))
            .mockResolvedValue(detalle(final));
        vi.mocked(iageneracionService.aceptarPropuesta).mockResolvedValue({
            propuesta_id: 15, contenido: base.contenido, estado: 'aceptada', pregunta_id: null,
        });
        vi.mocked(iageneracionService.insertarPropuesta).mockImplementation(async (_generacionId, propuestaId) => ({
            propuesta_id: propuestaId, pregunta_id: propuestaId + 30,
            estado: 'aceptada', insertada: true, ya_estaba_insertada: false,
        }));
        render(<RevisionGeneracionIa generacionId={12} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Aceptar e insertar 2 preguntas' }));
        expect(await screen.findByText('2 de 2 preguntas confirmadas en el banco.')).toBeTruthy();
        expect(iageneracionService.aceptarPropuesta).toHaveBeenCalledTimes(1);
        expect(iageneracionService.aceptarPropuesta).toHaveBeenCalledWith(12, 15);
        expect(vi.mocked(iageneracionService.insertarPropuesta).mock.calls).toEqual([[12, 15], [12, 16]]);
        expect(iageneracionService.obtener).toHaveBeenCalledTimes(2);
        expect(screen.getByRole('button', { name: 'Aceptar e insertar 0 preguntas' }).hasAttribute('disabled')).toBe(true);
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('bloquea el lote y otras acciones mientras se está insertando', async () => {
        const aceptada = { ...propuesta('opcion_unica'), estado: 'aceptada' as const };
        const pendiente = { ...propuesta('opcion_unica'), propuesta_id: 16 };
        vi.mocked(iageneracionService.obtener)
            .mockResolvedValueOnce(detalle([aceptada, pendiente]))
            .mockResolvedValue(detalle([{ ...aceptada, pregunta_id: 44 }, pendiente]));
        let resolver!: (value: Awaited<ReturnType<typeof iageneracionService.insertarPropuesta>>) => void;
        vi.mocked(iageneracionService.insertarPropuesta).mockReturnValue(new Promise((resolve) => { resolver = resolve; }));
        render(<RevisionGeneracionIa generacionId={12} />);
        const boton = await screen.findByRole('button', { name: 'Insertar en el banco' });
        fireEvent.click(boton);
        fireEvent.click(boton);
        const lote = screen.getByRole('button', { name: 'Aceptar e insertar 2 preguntas' });
        expect(lote.hasAttribute('disabled')).toBe(true);
        expect(screen.getByRole('button', { name: 'Editar' }).hasAttribute('disabled')).toBe(true);
        fireEvent.click(lote);
        expect(iageneracionService.insertarPropuesta).toHaveBeenCalledTimes(1);
        expect(iageneracionService.aceptarPropuesta).not.toHaveBeenCalled();
        resolver({ propuesta_id: 15, pregunta_id: 44, estado: 'aceptada', insertada: true, ya_estaba_insertada: false });
        expect(await screen.findByText('Pregunta insertada en el banco con ID 44.')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Aceptar e insertar 1 pregunta' }).hasAttribute('disabled')).toBe(false);
    });

    it('continúa el lote si falla una inserción y reintenta solo la pendiente de insertar', async () => {
        const base = propuesta('opcion_unica');
        const otra = { ...base, propuesta_id: 16, estado: 'aceptada' as const };
        const aceptada = { ...base, estado: 'aceptada' as const };
        const otraGuardada = { ...otra, pregunta_id: 46 };
        vi.mocked(iageneracionService.obtener)
            .mockResolvedValueOnce(detalle([base, otra]))
            .mockResolvedValueOnce(detalle([aceptada, otraGuardada]))
            .mockResolvedValue(detalle([{ ...aceptada, pregunta_id: 45 }, otraGuardada]));
        vi.mocked(iageneracionService.aceptarPropuesta).mockResolvedValue({
            propuesta_id: 15, contenido: base.contenido, estado: 'aceptada', pregunta_id: null,
        });
        vi.mocked(iageneracionService.insertarPropuesta)
            .mockRejectedValueOnce(new Error('Error del servidor'))
            .mockResolvedValueOnce({ propuesta_id: 16, pregunta_id: 46, estado: 'aceptada', insertada: true, ya_estaba_insertada: false })
            .mockResolvedValueOnce({ propuesta_id: 15, pregunta_id: 45, estado: 'aceptada', insertada: true, ya_estaba_insertada: false });
        render(<RevisionGeneracionIa generacionId={12} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Aceptar e insertar 2 preguntas' }));
        expect(await screen.findByText(/No se pudo confirmar 1 de 2 preguntas/)).toBeTruthy();
        expect(screen.getByText('1 de 2 preguntas confirmadas en el banco.')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Aceptar e insertar 1 pregunta' }));
        expect(await screen.findByText('1 de 1 preguntas confirmadas en el banco.')).toBeTruthy();
        expect(iageneracionService.aceptarPropuesta).toHaveBeenCalledTimes(1);
        expect(vi.mocked(iageneracionService.insertarPropuesta).mock.calls).toEqual([[12, 15], [12, 16], [12, 15]]);
    });

    it('impide insertar mientras existe una edición sin guardar', async () => {
        vi.mocked(iageneracionService.obtener).mockResolvedValue(detalle([propuesta('opcion_unica')]));
        render(<RevisionGeneracionIa generacionId={12} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));
        expect(screen.getByRole('button', { name: 'Aceptar e insertar 1 pregunta' }).hasAttribute('disabled')).toBe(true);
        expect(iageneracionService.aceptarPropuesta).not.toHaveBeenCalled();
    });

    it('bloquea un reintento si no se pudo sincronizar el estado con el servidor', async () => {
        const aceptada = { ...propuesta('opcion_unica'), estado: 'aceptada' as const };
        vi.mocked(iageneracionService.obtener)
            .mockResolvedValueOnce(detalle([aceptada]))
            .mockRejectedValueOnce(new Error('Sin conexión'))
            .mockResolvedValue(detalle([aceptada]));
        vi.mocked(iageneracionService.insertarPropuesta).mockRejectedValueOnce(new Error('Sin conexión'));
        render(<RevisionGeneracionIa generacionId={12} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Insertar en el banco' }));
        expect(await screen.findByText(/Actualiza la generación antes de continuar/)).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Insertar en el banco' }).hasAttribute('disabled')).toBe(true);
        fireEvent.click(screen.getByRole('button', { name: 'Actualizar propuestas antes de continuar' }));
        await waitFor(() => expect(screen.getByRole('button', { name: 'Insertar en el banco' }).hasAttribute('disabled')).toBe(false));
    });

    it('muestra errores al cargar y al aceptar una propuesta', async () => {
        vi.mocked(iageneracionService.obtener).mockRejectedValueOnce(
            new Error('FallÃƒÆ’Ã‚Â³ la carga'),
        );
        const { rerender } = render(
            <RevisionGeneracionIa generacionId={12} />,
        );

        expect(
            await screen.findByText(/No se pudo cargar la generaci.n\./),
        ).toBeTruthy();

        vi.mocked(iageneracionService.obtener).mockResolvedValue(
            detalle([propuesta('opcion_unica')]),
        );
        rerender(<RevisionGeneracionIa generacionId={13} />);
        vi.mocked(iageneracionService.aceptarPropuesta).mockRejectedValueOnce(
            new Error('FallÃƒÆ’Ã‚Â³ la aceptaciÃƒÆ’Ã‚Â³n'),
        );
        fireEvent.click(
            await screen.findByRole('button', { name: 'Aceptar e insertar' }),
        );

        expect(
            await screen.findByText(/No se pudo aceptar la propuesta\./),
        ).toBeTruthy();
        expect(iageneracionService.insertarPropuesta).not.toHaveBeenCalled();
    });

    describe('verificación del resultado en preguntas numéricas', () => {
        it('exige marcar la casilla antes de poder aceptar e insertar', async () => {
            vi.mocked(iageneracionService.obtener).mockResolvedValue(
                detalle([propuesta('numerica')]),
            );
            render(<RevisionGeneracionIa generacionId={12} />);

            const boton = await screen.findByRole('button', { name: 'Aceptar e insertar' });
            expect(boton.hasAttribute('disabled')).toBe(true);
            expect(screen.getByText('Verifica el resultado antes de insertar')).toBeTruthy();

            fireEvent.click(screen.getByRole('checkbox', { name: /Verifiqué que el resultado/ }));

            expect(screen.getByRole('button', { name: 'Aceptar e insertar' }).hasAttribute('disabled')).toBe(false);
        });

        it('las preguntas de otros tipos no piden verificación', async () => {
            vi.mocked(iageneracionService.obtener).mockResolvedValue(
                detalle([propuesta('opcion_unica'), propuesta('desarrollo')].map((p, i) => ({ ...p, propuesta_id: 20 + i }))),
            );
            render(<RevisionGeneracionIa generacionId={12} />);

            // Ambas pueden insertarse de inmediato: no hay nada que verificar.
            await screen.findByRole('button', { name: 'Aceptar e insertar 2 preguntas' });
            expect(screen.queryByRole('checkbox')).toBeNull();
            expect(screen.queryByText('Verifica el resultado antes de insertar')).toBeNull();
        });

        it('el lote deja fuera las numéricas sin verificar y las incluye al marcarlas', async () => {
            const numerica = { ...propuesta('numerica'), propuesta_id: 31 };
            const unica = { ...propuesta('opcion_unica'), propuesta_id: 30 };
            vi.mocked(iageneracionService.obtener).mockResolvedValue(detalle([unica, numerica]));
            render(<RevisionGeneracionIa generacionId={12} />);

            expect(await screen.findByRole('button', { name: 'Aceptar e insertar 1 pregunta' })).toBeTruthy();
            expect(screen.getByText(/1 numérica espera tu verificación/)).toBeTruthy();

            fireEvent.click(screen.getByRole('checkbox', { name: /Verifiqué que el resultado/ }));

            expect(screen.getByRole('button', { name: 'Aceptar e insertar 2 preguntas' })).toBeTruthy();
            expect(screen.queryByText(/espera tu verificación/)).toBeNull();
        });

        it('si el docente corrige el valor, la verificación se pierde y debe repetirla', async () => {
            const original = propuesta('numerica');
            const corregida = {
                ...original,
                contenido: { ...original.contenido, valor_correcto: 5 },
            } as PropuestaGeneracionIa;
            vi.mocked(iageneracionService.obtener).mockResolvedValueOnce(detalle([original]));
            render(<RevisionGeneracionIa generacionId={12} />);

            fireEvent.click(await screen.findByRole('checkbox', { name: /Verifiqué que el resultado/ }));
            expect(screen.getByRole('button', { name: 'Aceptar e insertar' }).hasAttribute('disabled')).toBe(false);

            // El servidor devuelve la propuesta con otro valor (tras editarla).
            vi.mocked(iageneracionService.obtener).mockResolvedValue(detalle([corregida]));
            vi.mocked(iageneracionService.actualizarPropuesta).mockResolvedValue({
                propuesta_id: 15, contenido: corregida.contenido, estado: 'pendiente', pregunta_id: null,
            } as never);
            fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
            const campo = await screen.findByLabelText(/Valor correcto/i);
            fireEvent.change(campo, { target: { value: '5' } });
            fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));

            await waitFor(() => {
                expect(screen.getByRole('button', { name: 'Aceptar e insertar' }).hasAttribute('disabled')).toBe(true);
            });
        });
    });

    describe('verificación automática hecha por el backend', () => {
        const conVerificacion = (verificacion: Record<string, unknown>) => {
            const base = propuesta('numerica');
            return { ...base, contenido: { ...base.contenido, verificacion } } as unknown as PropuestaGeneracionIa;
        };

        it('si el resultado ya se verificó con un cálculo independiente, no pide la casilla', async () => {
            vi.mocked(iageneracionService.obtener).mockResolvedValue(
                detalle([
                    conVerificacion({
                        estado: 'verificada',
                        metodo: 'calculo',
                        detalle: 'El cálculo independiente da -0.125.',
                    }),
                ]),
            );
            render(<RevisionGeneracionIa generacionId={12} />);

            const boton = await screen.findByRole('button', { name: 'Aceptar e insertar' });

            expect(boton.hasAttribute('disabled')).toBe(false);
            expect(screen.queryByRole('checkbox')).toBeNull();
            expect(screen.getByText('Resultado verificado con un cálculo independiente')).toBeTruthy();
            expect(screen.getByText('El cálculo independiente da -0.125.')).toBeTruthy();
        });

        it('si solo hubo segunda revisión, muestra la insignia y mantiene la casilla', async () => {
            vi.mocked(iageneracionService.obtener).mockResolvedValue(
                detalle([conVerificacion({ estado: 'verificada', metodo: 'segunda_revision' })]),
            );
            render(<RevisionGeneracionIa generacionId={12} />);

            expect(await screen.findByText('Respuesta confirmada por una segunda revisión')).toBeTruthy();
            expect(screen.getByRole('checkbox', { name: /Verifiqué que el resultado/ })).toBeTruthy();
        });

        it('si no se pudo verificar, avisa que la revise y mantiene la casilla', async () => {
            vi.mocked(iageneracionService.obtener).mockResolvedValue(
                detalle([conVerificacion({ estado: 'sin_verificar', metodo: 'ninguno' })]),
            );
            render(<RevisionGeneracionIa generacionId={12} />);

            expect(await screen.findByText('Sin verificar automáticamente: revisa la respuesta')).toBeTruthy();
            expect(screen.getByRole('button', { name: 'Aceptar e insertar' }).hasAttribute('disabled')).toBe(true);
        });

        it('las propuestas sin información de verificación no muestran insignia', async () => {
            vi.mocked(iageneracionService.obtener).mockResolvedValue(detalle([propuesta('opcion_unica')]));
            render(<RevisionGeneracionIa generacionId={12} />);

            await screen.findByRole('button', { name: 'Aceptar e insertar' });
            expect(screen.queryByText(/verificad/i)).toBeNull();
        });
    });
});



