import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import RetroalimentacionEstudiante from './RetroalimentacionEstudiante';
import type {
    IncisoRetroalimentacion,
    RetroalimentacionEstudiante as DatosRetroalimentacion,
    TemaRetroalimentacion,
} from '../retroalimentacion.types';

const mocks = vi.hoisted(() => ({
    obtener: vi.fn(),
}));

vi.mock('../retroalimentacion.service', () => ({
    retroalimentacionService: {
        obtener: mocks.obtener,
    },
    mensajeErrorRetroalimentacion: (fallo: unknown) =>
        fallo instanceof Error ? fallo.message : 'Ocurrió un error inesperado.',
}));

function tema(
    sobrescribir: Partial<TemaRetroalimentacion> = {},
): TemaRetroalimentacion {
    return {
        tema_id: 1,
        nombre_tema: 'Álgebra',
        preguntas: 1,
        puntaje_max: 5,
        puntaje_obtenido: 5,
        porcentaje: 100,
        nivel: 'fortaleza',
        etiqueta: 'Fortaleza',
        recomendacion:
            'Dominaste «Álgebra». Mantén la práctica con ejercicios de mayor dificultad.',
        ...sobrescribir,
    };
}

function inciso(
    sobrescribir: Partial<IncisoRetroalimentacion> = {},
): IncisoRetroalimentacion {
    return {
        pregunta_id: 1,
        orden: 1,
        letra: 'a',
        tema_id: 1,
        nombre_tema: 'Álgebra',
        enunciado: 'Resuelve la ecuación',
        enunciado_inciso: 'Halla el valor de x',
        puntaje_max: 5,
        puntaje_obtenido: 5,
        porcentaje: 100,
        estado: 'correcto',
        es_error: false,
        explicacion_error: null,
        explicacion: null,
        retroalimentacion: null,
        respuesta_estudiante: 'x = 3',
        respuesta_correcta: null,
        ...sobrescribir,
    };
}

function datos(
    sobrescribir: Partial<DatosRetroalimentacion> = {},
): DatosRetroalimentacion {
    const algebra = tema();
    const geometria = tema({
        tema_id: 2,
        nombre_tema: 'Geometría',
        puntaje_obtenido: 1,
        porcentaje: 30,
        nivel: 'dificultad',
        etiqueta: 'Por reforzar',
        recomendacion:
            'Refuerza «Geometría»: vuelve a los conceptos base, revisa ejemplos resueltos y practica ejercicios similares.',
    });

    return {
        examen_id: 5,
        titulo: 'Parcial 1',
        materia: 'Matemáticas',
        docente: 'Ana Pérez',
        nota_final: '6.00',
        puntaje_total: '10.00',
        fecha_publicacion: '2026-12-01T10:00:00.000Z',
        respuestas_correctas_disponibles: false,
        resumen: {
            porcentaje_general: 60,
            temas_evaluados: 2,
            fortalezas: 1,
            en_proceso: 0,
            dificultades: 1,
            preguntas_totales: 2,
            preguntas_con_puntaje_completo: 1,
            incisos_totales: 2,
            incisos_correctos: 1,
            incisos_parciales: 1,
            incisos_incorrectos: 0,
            incisos_sin_respuesta: 0,
        },
        temas: [algebra, geometria],
        fortalezas: [algebra],
        temas_a_reforzar: [geometria],
        temas_a_consolidar: [],
        recomendaciones: [
            'Refuerza «Geometría»: dedica una sesión de estudio a los conceptos base y resuelve ejercicios similares a los del examen.',
            'Revisa la explicación de cada inciso marcado como error o respuesta parcial antes de tu próxima evaluación.',
        ],
        incisos: [
            inciso(),
            inciso({
                pregunta_id: 2,
                orden: 2,
                tema_id: 2,
                nombre_tema: 'Geometría',
                enunciado: 'Calcula el área',
                enunciado_inciso: 'Área del triángulo',
                puntaje_obtenido: 1,
                porcentaje: 20,
                estado: 'parcial',
                es_error: true,
                explicacion_error:
                    'Obtuviste 1.00 de 5.00 puntos. Revisa el procedimiento y los criterios de corrección del tema «Geometría».',
                retroalimentacion: 'Revisa la fórmula del área.',
                respuesta_estudiante: '10',
            }),
        ],
        ...sobrescribir,
    };
}

beforeEach(() => {
    mocks.obtener.mockReset();
});

afterEach(() => {
    cleanup();
});

describe('RetroalimentacionEstudiante', () => {
    it('muestra el análisis por tema y las explicaciones sin revelar soluciones', async () => {
        mocks.obtener.mockResolvedValueOnce(datos());

        render(<RetroalimentacionEstudiante examenId={5} />);

        expect(
            await screen.findByRole('heading', {
                name: 'Retroalimentación personalizada',
            }),
        ).toBeDefined();

        expect(screen.getAllByText('Geometría').length).toBeGreaterThan(0);
        expect(
            screen.getByText(
                'Refuerza «Geometría»: vuelve a los conceptos base, revisa ejemplos resueltos y practica ejercicios similares.',
            ),
        ).toBeDefined();
        expect(
            screen.getByText(/Obtuviste 1.00 de 5.00 puntos/),
        ).toBeDefined();
        expect(
            screen.getByText('Revisa la fórmula del área.'),
        ).toBeDefined();

        expect(screen.getByText('Soluciones aún no autorizadas')).toBeDefined();
        expect(screen.queryByText('Solución autorizada')).toBeNull();
        expect(
            screen.queryByText(/La fórmula del área es base por altura/),
        ).toBeNull();
    });

    it('muestra la explicación y la solución cuando el docente las autorizó', async () => {
        const datosAutorizados = datos({
            respuestas_correctas_disponibles: true,
        });
        datosAutorizados.incisos = datosAutorizados.incisos.map((item) =>
            item.pregunta_id === 2
                ? {
                      ...item,
                      explicacion:
                          'La fórmula del área es base por altura dividido entre dos.',
                      respuesta_correcta: {
                          opciones_correctas: [
                              { nro_opcion: 2, texto_opcion: '20 cm²' },
                          ],
                          valor_correcto: null,
                          tolerancia: null,
                          solucion_referencia: null,
                      },
                  }
                : item,
        );
        mocks.obtener.mockResolvedValueOnce(datosAutorizados);

        render(<RetroalimentacionEstudiante examenId={5} />);

        await screen.findByRole('heading', {
            name: 'Retroalimentación personalizada',
        });

        expect(
            screen.getByText(/La fórmula del área es base por altura/),
        ).toBeDefined();
        expect(screen.getByText('Solución autorizada')).toBeDefined();
        expect(screen.getByText(/20 cm²/)).toBeDefined();
        expect(
            screen.queryByText('Soluciones aún no autorizadas'),
        ).toBeNull();
    });

    it('valida el identificador y no consulta el servicio si es inválido', async () => {
        render(<RetroalimentacionEstudiante examenId={0} />);

        expect(
            await screen.findByText(
                'El identificador de la evaluación es inválido.',
            ),
        ).toBeDefined();
        expect(mocks.obtener).not.toHaveBeenCalled();
    });
});
