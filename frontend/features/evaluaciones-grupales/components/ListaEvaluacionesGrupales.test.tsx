import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ItemListaEvaluacionGrupal } from '../types';
import ListaEvaluacionesGrupales from './ListaEvaluacionesGrupales';

const mocks = vi.hoisted(() => ({ items: null as unknown }));

vi.mock('@/features/estudiante-panel/useCargaPanel', () => ({
    useCargaPanel: () => ({ datos: mocks.items, error: null, recargar: vi.fn() }),
}));

vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: { listar: vi.fn(), duplicar: vi.fn() },
}));

vi.mock('../useAccion', () => ({
    useAccion: () => ({
        ocupado: false,
        ejecutar: async (accion: () => Promise<unknown>) => accion(),
    }),
    useDuplicarEvaluacionGrupal: () => vi.fn(),
}));

const item = (extra: Partial<ItemListaEvaluacionGrupal>): ItemListaEvaluacionGrupal => ({
    id: 1,
    titulo: 'Proyecto de clase',
    modalidad: 'mixta',
    formato: 'trabajo',
    modo_respuesta: 'colaborativa',
    estado: 'borrador',
    estado_ventana: 'borrador',
    integrantes_por_equipo: 3,
    ver_otros_equipos: false,
    equipos_bloqueados: false,
    evaluacion_pares: false,
    ponderacion_grupal: 100,
    disponible_desde: null,
    disponible_hasta: null,
    calificaciones_publicadas_en: null,
    paralelo_id: 7,
    paralelo: 'A',
    materia: 'Matemática',
    periodo: '2026',
    total_equipos: 0,
    total_entregas: 0,
    total_estudiantes: 0,
    ...extra,
});

beforeEach(() => {
    mocks.items = [
        item({ id: 1, titulo: 'Proyecto de clase' }),
        item({ id: 2, titulo: 'Examen presencial', modalidad: 'preguntas', formato: 'presencial' }),
    ];
});

afterEach(cleanup);

describe('ListaEvaluacionesGrupales', () => {
    it('oculta evaluaciones presenciales y mantiene visibles los proyectos', () => {
        render(<ListaEvaluacionesGrupales />);

        expect(screen.getByText('Proyecto de clase')).toBeTruthy();
        expect(screen.queryByText('Examen presencial')).toBeNull();
    });
});
