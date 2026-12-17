import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SeguimientoEquipo } from '../types';

import SeguimientoEquipoView from './SeguimientoEquipoView';

const mocks = vi.hoisted(() => ({
    calificarEquipo: vi.fn(),
    falla: false,
    datos: null as unknown,
}));

vi.mock('@/features/estudiante-panel/useCargaPanel', () => ({
    useCargaPanel: () => ({ datos: mocks.datos, error: null, recargar: vi.fn() }),
}));
vi.mock('../useAccion', () => ({
    useAccion: () => ({
        ocupado: false,
        ejecutar: async (accion: () => Promise<unknown>) => {
            if (mocks.falla) return null;
            return accion();
        },
    }),
}));
vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: { calificarEquipo: mocks.calificarEquipo },
}));

function seguimiento(nota: number | null, observaciones: string | null): SeguimientoEquipo {
    return {
        evaluacion: {
            id: 5,
            titulo: 'Proyecto final',
            modalidad: 'documento',
            modo_respuesta: 'equipo',
            ponderacion_grupal: 100,
            evaluacion_pares: false,
            estado_ventana: 'abierta',
            calificaciones_publicadas_en: null,
        },
        equipo: { id: 9, nombre: 'Equipo 1', entregado_en: null, entregado_por: null },
        integrantes: [],
        tareas: [
            { id: 1, titulo: 'Investigar', descripcion: 'Buscar tres fuentes completas', estado: 'pendiente', asignada_a_id: null, asignada_a: null },
        ],
        actividad: [
            { id: 1, estudiante: 'Ana', tipo: 'tarea_creada', detalle: 'Creó la tarea «Investigar»', fecha: '2026-12-01T10:00:00.000Z' },
            { id: 2, estudiante: null, tipo: 'x', detalle: '', fecha: '2026-12-01T11:00:00.000Z' },
        ],
        preguntas: [],
        sugerencia_preguntas_equipo: null,
        total_puntos_preguntas: 0,
        entrega: null,
        calificacion: {
            nota_grupal: nota,
            observaciones,
            nota_origen: nota === null ? null : 'ia_editada',
            calificada_en: nota === null ? null : '2026-12-01T12:00:00.000Z',
            ia: {
                estado: 'sin_solicitar',
                puntaje: null,
                valoracion: null,
                explicacion: null,
                errores: [],
                detalle: null,
                confianza: null,
                modelo: null,
                mensaje_error: null,
                resuelta: false,
                desactualizada: false,
            },
        },
    } as unknown as SeguimientoEquipo;
}

describe('SeguimientoEquipoView · nota del equipo', () => {
    beforeEach(() => {
        mocks.falla = false;
        mocks.calificarEquipo.mockReset();
        mocks.datos = seguimiento(null, null);
    });
    afterEach(cleanup);

    it('guarda y solo después del éxito muestra el modal y el indicador «Guardada»', async () => {
        mocks.calificarEquipo.mockResolvedValue(seguimiento(100, 'Muy bien'));
        mocks.datos = seguimiento(null, null);
        render(<SeguimientoEquipoView evaluacionId={5} equipoId={9} />);

        fireEvent.change(screen.getByLabelText(/Nota \(0–100\)/), { target: { value: '100' } });
        expect(screen.queryByText('Nota guardada correctamente')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Guardar nota del equipo' }));

        await waitFor(() => expect(screen.getByText('Nota guardada correctamente')).toBeTruthy());
        expect(mocks.calificarEquipo).toHaveBeenCalledWith(5, 9, 100, '');
        expect(mocks.calificarEquipo).toHaveBeenCalledTimes(1);
    });

    it('con la nota ya guardada deshabilita el botón y lo reactiva al modificar', () => {
        mocks.datos = seguimiento(100, 'Muy bien');
        render(<SeguimientoEquipoView evaluacionId={5} equipoId={9} />);

        const boton = screen.getByRole('button', { name: 'Guardar nota del equipo' }) as HTMLButtonElement;
        expect(screen.getByText('Guardada')).toBeTruthy();
        expect(boton.disabled).toBe(true);

        fireEvent.change(screen.getByLabelText(/Observaciones para el equipo/), { target: { value: 'Muy bien, con mejoras' } });
        expect(boton.disabled).toBe(false);
        expect(screen.getByText('Cambios sin guardar')).toBeTruthy();
    });

    it('si el servidor falla no muestra éxito y permite reintentar', async () => {
        mocks.falla = true;
        render(<SeguimientoEquipoView evaluacionId={5} equipoId={9} />);

        fireEvent.change(screen.getByLabelText(/Nota \(0–100\)/), { target: { value: '70' } });
        const boton = screen.getByRole('button', { name: 'Guardar nota del equipo' }) as HTMLButtonElement;
        fireEvent.click(boton);

        await waitFor(() => expect(boton.disabled).toBe(false));
        expect(screen.queryByText('Nota guardada correctamente')).toBeNull();
        expect(screen.queryByText('Guardada')).toBeNull();
    });

    it('muestra solo actividades reales y la descripción completa de las tareas', () => {
        const { container } = render(<SeguimientoEquipoView evaluacionId={5} equipoId={9} />);
        expect(screen.getByText('Historial de actividad (1)')).toBeTruthy();
        expect(container.querySelectorAll('ol li')).toHaveLength(1);
        expect(screen.getByText('Buscar tres fuentes completas')).toBeTruthy();
    });

    it('no muestra como numérico un criterio sin puntaje en la propuesta ni en el análisis', () => {
        const datos = seguimiento(null, null);
        datos.entrega = {
            nombre_archivo: 'proyecto.pdf',
            tamano_bytes: 100,
            entregado_en: '2026-12-01T10:00:00.000Z',
            entregado_por: 'Ana',
            version: 1,
            tiene_texto: true,
        };
        datos.calificacion.ia = {
            estado: 'lista',
            puntaje: 60,
            valoracion: 'Propuesta calculada a partir de la evidencia verificable de cada criterio.',
            explicacion: 'Fuentes — sin puntaje (máx. 5) — No verificable.',
            errores: [],
            detalle: {
                criterios: [{
                    nombre: 'Fuentes',
                    puntos: null,
                    maximo: 5,
                    estado: 'no_verificable',
                    justificacion: 'No se encontró una cita verificable.',
                    cita: null,
                }],
                advertencias: [],
                puntos_por_verificar: 5,
                desglose: true,
            },
            confianza: 0.5,
            modelo: 'test',
            mensaje_error: null,
            resuelta: false,
            desactualizada: false,
        };
        mocks.datos = datos;
        render(<SeguimientoEquipoView evaluacionId={5} equipoId={9} />);

        expect(screen.getAllByText(/sin puntaje \(máx\. 5\)/)).toHaveLength(2);
        expect(screen.queryByText('0/5')).toBeNull();
    });
});
