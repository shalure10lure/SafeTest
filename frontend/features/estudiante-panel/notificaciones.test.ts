import { describe, expect, it } from 'vitest';

import { construirNotificaciones, haceTiempo } from './notificaciones';

const AHORA = new Date('2026-11-29T12:00:00.000Z').getTime();

const evaluacion = {
    examen_id: 12,
    titulo: 'Parcial 1',
    materia: 'Física',
    docente: 'Ana Rivas',
    duracion_min: 30,
    disponible_desde: '2026-11-29T10:00:00.000Z',
    disponible_hasta: '2026-11-29T18:00:00.000Z',
    total_preguntas: 5,
    estado_disponibilidad: 'disponible' as const,
};

describe('construirNotificaciones', () => {
    it('avisa de una evaluación disponible y lleva a sus instrucciones', () => {
        const avisos = construirNotificaciones(
            { evaluaciones: [evaluacion], rendiciones: [], resultados: [], invitaciones: [] },
            AHORA,
        );

        expect(avisos).toHaveLength(1);
        expect(avisos[0].tipo).toBe('evaluacion');
        expect(avisos[0].href).toBe('/estudiante/evaluaciones/12/instrucciones');
    });

    it('si el intento está en curso, lleva directo a la rendición', () => {
        const avisos = construirNotificaciones(
            {
                evaluaciones: [evaluacion],
                rendiciones: [
                    { examen_id: 12, estado: 'en_curso', bloqueada_seguridad: false, fecha_envio: null },
                ],
                resultados: [],
                invitaciones: [],
            },
            AHORA,
        );

        expect(avisos[0].href).toBe('/estudiante/evaluaciones/12/rendicion');
    });

    it('no avisa de evaluaciones ya entregadas', () => {
        const avisos = construirNotificaciones(
            {
                evaluaciones: [evaluacion],
                rendiciones: [
                    { examen_id: 12, estado: 'enviada', bloqueada_seguridad: false, fecha_envio: null },
                ],
                resultados: [],
                invitaciones: [],
            },
            AHORA,
        );

        expect(avisos).toHaveLength(0);
    });

    it('avisa de resultados publicados e invitaciones pendientes, lo más reciente primero', () => {
        const avisos = construirNotificaciones(
            {
                evaluaciones: [],
                rendiciones: [],
                resultados: [
                    {
                        examen_id: 5,
                        titulo: 'Quiz 1',
                        materia: 'Cálculo',
                        docente: 'Ana',
                        fecha_envio: null,
                        resultados_publicados_en: '2026-11-29T11:50:00.000Z',
                        estado: 'publicado',
                        nota_final: '4',
                        puntaje_total: '5',
                    },
                    {
                        examen_id: 6,
                        titulo: 'Sin publicar',
                        materia: null,
                        docente: null,
                        fecha_envio: null,
                        resultados_publicados_en: null,
                        estado: 'pendiente',
                        nota_final: null,
                        puntaje_total: null,
                    },
                ],
                invitaciones: [
                    {
                        invitacion_id: 3,
                        correo_institucional: 'a@ucb.edu.bo',
                        estado: 'pendiente',
                        fecha_creacion: '2026-11-27T12:00:00.000Z',
                        fecha_expiracion: '2026-12-27T12:00:00.000Z',
                        paralelo: { paralelo_id: 1, nombre: 'Paralelo A', materia: 'Física', periodo: '2026-II', docente: 'Ana' },
                    },
                    {
                        invitacion_id: 4,
                        correo_institucional: 'a@ucb.edu.bo',
                        estado: 'aceptada',
                        fecha_creacion: '2026-11-27T12:00:00.000Z',
                        fecha_expiracion: '2026-12-27T12:00:00.000Z',
                        paralelo: { paralelo_id: 2, nombre: 'Paralelo B', materia: null, periodo: null, docente: null },
                    },
                ],
            },
            AHORA,
        );

        expect(avisos.map((aviso) => aviso.tipo)).toEqual(['resultado', 'invitacion']);
        expect(avisos[0].href).toBe('/estudiante/resultados/5');
    });
});

describe('haceTiempo', () => {
    it('resume el tiempo transcurrido', () => {
        expect(haceTiempo('2026-11-29T11:50:00.000Z', AHORA)).toBe('Hace 10 min');
        expect(haceTiempo('2026-11-29T09:00:00.000Z', AHORA)).toBe('Hace 3 h');
        expect(haceTiempo('2026-11-27T12:00:00.000Z', AHORA)).toBe('Hace 2 días');
    });
});
