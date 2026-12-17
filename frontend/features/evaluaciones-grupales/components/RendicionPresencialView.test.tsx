import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RendicionPresencialEstudiante } from '../types';
import RendicionPresencialView from './RendicionPresencialView';

const mocks = vi.hoisted(() => ({
    examen: null as unknown,
    obtener: vi.fn(),
    guardar: vi.fn(),
    entregar: vi.fn(),
    recargar: vi.fn(),
    exito: vi.fn(),
    error: vi.fn(),
}));

vi.mock('@/features/estudiante-panel/useCargaPanel', () => ({
    useCargaPanel: () => ({
        datos: mocks.examen,
        cargando: false,
        error: null,
        estado: null,
        recargar: mocks.recargar,
    }),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
    useToast: () => ({ exito: mocks.exito, error: mocks.error }),
}));

vi.mock('../services/estudiante-grupal.service', () => ({
    estudianteGrupalService: {
        obtenerRendicionPresencial: mocks.obtener,
        guardarRespuestaPresencial: mocks.guardar,
        entregarPresencial: mocks.entregar,
        cargarFotoPresencial: vi.fn(),
        subirFotoPresencial: vi.fn(),
        eliminarFotoPresencial: vi.fn(),
    },
}));

function crearPregunta(
    asignacionId: number,
    enunciado: string,
    respuesta: Record<string, { texto?: string }> = {},
): RendicionPresencialEstudiante['preguntas'][number] {
    return {
        asignacion_id: asignacionId,
        alcance: 'compartida',
        orden: asignacionId,
        puntaje_max: 5,
        pregunta: {
            enunciado,
            tema: 'LÃ­mites',
            dificultad: null,
            requiere_procedimiento: false,
            incisos: [{
                letra: 'a',
                enunciado: 'Expresa el resultado como $x^2$.',
                tipo_respuesta: 'desarrollo',
                puntaje_max: 5,
                opciones: [],
            }],
            recursos: [],
        },
        respuesta: {
            contenido: respuesta,
            version: 0,
            actualizado_en: null,
            fotos: [],
        },
    };
}

function crearExamen(): RendicionPresencialEstudiante {
    const ahora = Date.now();
    return {
        evaluacion: {
            id: 9,
            titulo: 'Examen presencial',
            descripcion: null,
            modalidad: 'presencial',
            distribucion: 'compartida',
            disponible_desde: new Date(ahora - 60_000).toISOString(),
            disponible_hasta: new Date(ahora + 60 * 60_000).toISOString(),
            ponderacion_grupal: 100,
            calificaciones_publicadas: false,
        },
        equipo: { id: 3, nombre: 'Equipo 3' },
        server_now: new Date(ahora).toISOString(),
        estado_ventana: 'abierta',
        rendiciones: { compartida: 'en_curso', individual: null },
        calificacion: null,
        preguntas: [
            crearPregunta(1, 'Calcula $$\\lim_{x \\to \\infty} \\frac{1}{x}$$', { a: { texto: '0' } }),
            crearPregunta(2, 'Segunda pregunta'),
        ],
    };
}

beforeEach(() => {
    mocks.examen = crearExamen();
    mocks.obtener.mockImplementation(async () => mocks.examen);
    mocks.guardar.mockResolvedValue({ version: 1 });
    mocks.entregar.mockResolvedValue({ estado: 'entregada' });
});

afterEach(() => {
    cleanup();
    Object.values(mocks).forEach((mock) => {
        if (typeof mock === 'function' && 'mockReset' in mock) {
            (mock as { mockReset: () => void }).mockReset();
        }
    });
});

describe('RendicionPresencialView', () => {
    it('renderiza las fÃ³rmulas LaTeX del enunciado y de los incisos', async () => {
        const { container } = render(<RendicionPresencialView id={9} />);

        await screen.findByText(/Calcula/);
        await waitFor(() => {
            expect(container.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
        });
        expect(container.textContent).not.toContain('$$');
    });

    it('resume pendientes, permite volver a revisar y exige confirmar antes de entregar', async () => {
        render(<RendicionPresencialView id={9} />);

        const botonEntregar = await screen.findByRole('button', { name: 'Entregar respuestas del equipo' });
        await waitFor(() => expect(botonEntregar.hasAttribute('disabled')).toBe(false));
        fireEvent.click(botonEntregar);

        let dialogo = await screen.findByRole('dialog');
        expect(within(dialogo).getByText((_, element) =>
            element?.tagName === 'P' &&
            element.textContent?.replace(/\s+/g, ' ').trim() === 'Respondidas: 1 de 2',
        )).toBeTruthy();
        expect(within(dialogo).getByText((_, element) =>
            element?.tagName === 'P' &&
            element.textContent?.replace(/\s+/g, ' ').trim() === 'Sin responder: 1',
        )).toBeTruthy();
        expect(within(dialogo).getByText((_, element) =>
            element?.tagName === 'LI' &&
            /^Pregunta 2\s*:\s*Segunda pregunta$/.test(
                element.textContent?.replace(/\s+/g, ' ').trim() ?? '',
            ),
        )).toBeTruthy();
        expect(mocks.entregar).not.toHaveBeenCalled();

        fireEvent.click(within(dialogo).getByRole('button', { name: 'Volver y revisar' }));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(mocks.entregar).not.toHaveBeenCalled();

        fireEvent.click(botonEntregar);
        dialogo = await screen.findByRole('dialog');
        fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar entrega' }));

        await waitFor(() => expect(mocks.entregar).toHaveBeenCalledWith(9, 'compartida'));
    });
});
