import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ItemListaEstudiante } from '../types';
import ListaEstudianteGrupal from './ListaEstudianteGrupal';

const mocks = vi.hoisted(() => ({ items: null as unknown }));

vi.mock('@/features/estudiante-panel/useCargaPanel', () => ({
    useCargaPanel: () => ({ datos: mocks.items, cargando: false, error: null, recargar: vi.fn() }),
}));

vi.mock('../services/estudiante-grupal.service', () => ({
    estudianteGrupalService: { listar: vi.fn() },
}));

const item = (extra: Partial<ItemListaEstudiante>): ItemListaEstudiante => ({
    id: 1,
    titulo: 'Proyecto de clase',
    modalidad: 'mixta',
    formato: 'trabajo',
    materia: 'Matemática',
    paralelo: 'A',
    disponible_desde: null,
    disponible_hasta: '2026-12-18T18:00:00.000Z',
    estado_ventana: 'abierta',
    equipo: { id: 4, nombre: 'Equipo 4' },
    entregado: false,
    calificaciones_publicadas: false,
    nota_final: null,
    ...extra,
});

beforeEach(() => {
    mocks.items = [
        item({ id: 1, titulo: 'Proyecto de clase' }),
        item({ id: 2, titulo: 'Examen presencial', modalidad: 'preguntas', formato: 'presencial' }),
    ];
});

afterEach(cleanup);

describe('ListaEstudianteGrupal', () => {
    it('oculta el acceso presencial y conserva el acceso al proyecto', () => {
        render(<ListaEstudianteGrupal />);

        expect(screen.getByRole('link', { name: /Proyecto de clase/ })).toBeTruthy();
        expect(screen.queryByText('Examen presencial')).toBeNull();
    });
});
