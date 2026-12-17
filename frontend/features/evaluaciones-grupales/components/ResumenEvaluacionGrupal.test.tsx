import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DetalleEvaluacionGrupal } from '../types';

import ResumenEvaluacionGrupal from './ResumenEvaluacionGrupal';

const mocks = vi.hoisted(() => ({
    despublicar: vi.fn(),
    publicar: vi.fn(),
}));

vi.mock('../useAccion', () => ({
    useAccion: () => ({
        ocupado: false,
        ejecutar: async (accion: () => Promise<unknown>) => accion(),
    }),
}));
vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: {
        despublicar: mocks.despublicar,
        publicar: mocks.publicar,
    },
}));

const evaluacion: DetalleEvaluacionGrupal = {
    id: 8,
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
    calificaciones_publicadas_en: null,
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
    tiene_trabajo: false,
};

beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
});
afterEach(cleanup);

describe('ResumenEvaluacionGrupal', () => {
    it('confirma antes de volver a borrador y luego ejecuta la acción', async () => {
        mocks.despublicar.mockResolvedValue({ ...evaluacion, estado: 'borrador' });
        const onCambio = vi.fn();
        render(<ResumenEvaluacionGrupal evaluacion={evaluacion} onCambio={onCambio} />);

        fireEvent.click(screen.getByRole('button', { name: 'Volver a borrador' }));

        expect(mocks.despublicar).not.toHaveBeenCalled();
        expect(screen.getByText(/La evaluación dejará de estar publicada/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Sí, volver a borrador' }));

        await waitFor(() => expect(mocks.despublicar).toHaveBeenCalledWith(8));
        expect(onCambio).toHaveBeenCalledWith({ ...evaluacion, estado: 'borrador' });
    });

    it('mantiene deshabilitado volver a borrador si hay trabajo estudiantil', () => {
        render(
            <ResumenEvaluacionGrupal
                evaluacion={{ ...evaluacion, tiene_trabajo: true }}
                onCambio={vi.fn()}
            />,
        );

        expect(screen.getByRole('button', { name: 'Volver a borrador' })).toHaveProperty(
            'disabled',
            true,
        );
    });
});
