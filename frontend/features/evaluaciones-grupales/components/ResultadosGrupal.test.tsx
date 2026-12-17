import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DetalleEvaluacionGrupal } from '../types';

import ResultadosGrupal from './ResultadosGrupal';

const mocks = vi.hoisted(() => ({
    exito: vi.fn(),
    ocultar: vi.fn(),
    tablaOculta: {
        equipos: [],
        evaluacion: {
            id: 12,
            titulo: 'Proyecto grupal',
            ponderacion_grupal: 60,
            calificaciones_publicadas_en: null,
        },
        filas: [],
        resumen: { total: 0, con_nota_final: 0, pendientes: 0, promedio: null },
    },
    tablaPublicada: {
        equipos: [],
        evaluacion: {
            id: 12,
            titulo: 'Proyecto grupal',
            ponderacion_grupal: 60,
            calificaciones_publicadas_en: '2026-12-01T10:00:00.000Z',
        },
        filas: [],
        resumen: { total: 0, con_nota_final: 0, pendientes: 0, promedio: null },
    },
}));

vi.mock('@/features/estudiante-panel/useCargaPanel', () => ({
    useCargaPanel: () => ({ datos: mocks.tablaPublicada, error: null }),
}));
vi.mock('../useAccion', () => ({
    useAccion: () => ({
        ocupado: false,
        ejecutar: async (
            accion: () => Promise<unknown>,
            _contexto: string,
            exito?: string,
        ) => {
            const resultado = await accion();
            if (exito) mocks.exito(exito);
            return resultado;
        },
    }),
}));
vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: { ocultarCalificaciones: mocks.ocultar },
}));

const evaluacion: DetalleEvaluacionGrupal = {
    id: 12,
    titulo: 'Proyecto grupal',
    modalidad: 'preguntas',
    modo_respuesta: 'colaborativa',
    estado: 'publicada',
    estado_ventana: 'abierta',
    integrantes_por_equipo: 3,
    ver_otros_equipos: false,
    equipos_bloqueados: false,
    evaluacion_pares: false,
    ponderacion_grupal: 60,
    disponible_desde: null,
    disponible_hasta: null,
    calificaciones_publicadas_en: '2026-12-01T10:00:00.000Z',
    paralelo_id: 2,
    paralelo: 'A',
    materia: 'Ciencias',
    periodo: null,
    descripcion: null,
    instrucciones: null,
    rubrica: null,
    preguntas: [],
    guia: null,
    avisos: [],
    preparacion: { pasos: [], problemas: [], advertencias: [] },
    tiene_trabajo: true,
};

beforeEach(() => {
    mocks.exito.mockReset();
    mocks.ocultar.mockReset();
});
afterEach(cleanup);

describe('ResultadosGrupal', () => {
    it('presenta el proyecto de documento como calificación del equipo sin columnas individuales', () => {
        render(<ResultadosGrupal evaluacion={{ ...evaluacion, modalidad: 'documento' }} />);

        expect(screen.getByText('Nota del equipo')).toBeTruthy();
        expect(screen.queryByText(/Individual/)).toBeNull();
        expect(screen.queryByText('Compañeros')).toBeNull();
    });

    it('confirma antes de ocultar las notas publicadas', async () => {
        mocks.ocultar.mockResolvedValue(mocks.tablaOculta);
        render(<ResultadosGrupal evaluacion={evaluacion} />);

        fireEvent.click(screen.getByRole('button', { name: 'Ocultar notas' }));

        expect(mocks.ocultar).not.toHaveBeenCalled();
        expect(screen.getByText(/Las calificaciones guardadas no se eliminarán/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Sí, ocultar calificaciones' }));

        await waitFor(() => expect(mocks.ocultar).toHaveBeenCalledWith(12));
        expect(mocks.exito).toHaveBeenCalledWith(
            'Las notas ya no son visibles para los estudiantes.',
        );
    });
});
