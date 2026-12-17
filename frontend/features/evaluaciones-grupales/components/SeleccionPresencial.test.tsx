import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DetalleEvaluacionGrupal, SeleccionPresencial as DatosSeleccionPresencial } from '../types';
import SeleccionPresencial from './SeleccionPresencial';

const mocks = vi.hoisted(() => ({
    obtenerSeleccion: vi.fn(),
    guardarSeleccion: vi.fn(),
    asignaciones: vi.fn(),
    equipos: vi.fn(),
}));

vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: {
        obtenerSeleccion: mocks.obtenerSeleccion,
        guardarSeleccion: mocks.guardarSeleccion,
        asignaciones: mocks.asignaciones,
        equipos: mocks.equipos,
    },
}));
vi.mock('../useAccion', () => ({
    useAccion: () => ({
        ocupado: false,
        ejecutar: async (accion: () => Promise<unknown>) => {
            try {
                return await accion();
            } catch {
                return null;
            }
        },
    }),
}));

const tema = { tema_id: 7, nombre: 'Álgebra' };
const pregunta = {
    pregunta_id: 41,
    tema_id: 7,
    dificultad: 'media',
    enunciado: 'Resuelve 2x = 8',
    puntaje: 2,
};

const seleccionTrabajo: DatosSeleccionPresencial = {
    formato: 'trabajo',
    distribucion: null,
    modo_seleccion: null,
    iniciado: false,
    criterios: [],
    preguntas: [],
    temas: [tema],
    banco: [pregunta],
};

const seleccionManual: DatosSeleccionPresencial = {
    ...seleccionTrabajo,
    formato: 'presencial',
    distribucion: 'compartida',
    modo_seleccion: 'manual',
    criterios: [{
        criterio_grupal_id: 1,
        evaluacion_grupal_id: 8,
        alcance: 'compartida',
        tema_id: 7,
        dificultad: 'media',
        cantidad: 1,
        puntaje: null,
    }],
    preguntas: [41],
};

const equiposVacios = {
    equipos: [],
    sin_equipo: [],
    integrantes_por_equipo: 3,
    equipos_bloqueados: false,
    advertencias: [],
};

const evaluacion = (estado: 'borrador' | 'publicada' = 'borrador') => ({
    id: 8,
    titulo: 'Examen de álgebra',
    modalidad: 'preguntas',
    modo_respuesta: 'colaborativa',
    estado,
    integrantes_por_equipo: 3,
    preguntas: [],
} as unknown as DetalleEvaluacionGrupal);

beforeEach(() => {
    mocks.equipos.mockResolvedValue(equiposVacios);
});

afterEach(() => {
    cleanup();
    Object.values(mocks).forEach((mock) => mock.mockReset());
});

describe('SeleccionPresencial', () => {
    it('guarda preguntas manuales, las recupera al recargar y permite editar la selección', async () => {
        mocks.obtenerSeleccion
            .mockResolvedValueOnce(seleccionTrabajo)
            .mockResolvedValueOnce(seleccionManual);
        mocks.guardarSeleccion
            .mockResolvedValueOnce(seleccionManual)
            .mockResolvedValueOnce({
                ...seleccionManual,
                criterios: [{ ...seleccionManual.criterios[0], cantidad: 2 }],
            });
        const onFormatoPresencial = vi.fn();

        const primeraCarga = render(
            <SeleccionPresencial evaluacion={evaluacion()} onFormatoPresencial={onFormatoPresencial} />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Configurar como examen presencial' }));
        fireEvent.change(screen.getByRole('combobox', { name: 'Modo de selección' }), {
            target: { value: 'manual' },
        });
        const busqueda = screen.getByRole('searchbox', { name: 'Buscar en el banco de la materia' });
        fireEvent.change(busqueda, { target: { value: 'no coincide' } });
        expect(screen.queryByRole('checkbox', { name: /Resuelve 2x = 8/ })).toBeNull();
        fireEvent.change(busqueda, { target: { value: '2x' } });
        fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar preguntas por tema' }), {
            target: { value: '7' },
        });
        fireEvent.click(screen.getByRole('checkbox', { name: /Resuelve 2x = 8/ }));
        expect(screen.getByText(/1 pregunta\(s\) disponible\(s\) para este criterio/)).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Guardar selección' }));
        await waitFor(() => expect(mocks.guardarSeleccion).toHaveBeenCalledTimes(1));
        expect(mocks.guardarSeleccion).toHaveBeenLastCalledWith(8, {
            distribucion: 'compartida',
            modo_seleccion: 'manual',
            criterios: [{
                alcance: 'compartida',
                tema_id: 7,
                dificultad: null,
                cantidad: 1,
                puntaje: null,
            }],
            preguntas: [41],
        });
        expect(onFormatoPresencial).toHaveBeenCalledWith(true);

        primeraCarga.unmount();
        render(<SeleccionPresencial evaluacion={evaluacion()} onFormatoPresencial={onFormatoPresencial} />);
        expect(await screen.findByRole('checkbox', { name: /Resuelve 2x = 8/ })).toHaveProperty('checked', true);
        expect(screen.getByRole('combobox', { name: 'Modo de selección' })).toHaveProperty('value', 'manual');
        expect(screen.getByRole('combobox', { name: 'Dificultad del criterio 1' })).toHaveProperty('value', 'media');

        fireEvent.change(screen.getByRole('spinbutton', { name: 'Cantidad del criterio 1' }), {
            target: { value: '2' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Guardar selección' }));
        await waitFor(() => expect(mocks.guardarSeleccion).toHaveBeenCalledTimes(2));
        expect(mocks.guardarSeleccion).toHaveBeenLastCalledWith(8, expect.objectContaining({
            criterios: [expect.objectContaining({ cantidad: 2 })],
            preguntas: [41],
        }));
    });

    it('permite guardar criterios compartidos e individuales con selección aleatoria', async () => {
        mocks.obtenerSeleccion.mockResolvedValue(seleccionTrabajo);
        mocks.guardarSeleccion.mockResolvedValue({
            ...seleccionTrabajo,
            formato: 'presencial',
            distribucion: 'mixta',
            modo_seleccion: 'aleatorio',
        });

        render(<SeleccionPresencial evaluacion={evaluacion()} onFormatoPresencial={vi.fn()} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Configurar como examen presencial' }));
        fireEvent.change(screen.getByRole('combobox', { name: 'Distribución de preguntas' }), {
            target: { value: 'mixta' },
        });
        expect(screen.getByRole('combobox', { name: 'Alcance del criterio 1' })).toHaveProperty('value', 'compartida');
        expect(screen.getByRole('combobox', { name: 'Alcance del criterio 2' })).toHaveProperty('value', 'individual');

        fireEvent.click(screen.getByRole('button', { name: 'Guardar selección' }));
        await waitFor(() => expect(mocks.guardarSeleccion).toHaveBeenCalledWith(8, {
            distribucion: 'mixta',
            modo_seleccion: 'aleatorio',
            criterios: [
                expect.objectContaining({ alcance: 'compartida', tema_id: 7 }),
                expect.objectContaining({ alcance: 'individual', tema_id: 7 }),
            ],
            preguntas: [],
        }));
    });

    it('permite configurar todas las preguntas como asignaciones individuales', async () => {
        mocks.obtenerSeleccion.mockResolvedValue(seleccionTrabajo);
        mocks.guardarSeleccion.mockResolvedValue({
            ...seleccionTrabajo,
            formato: 'presencial',
            distribucion: 'individual',
            modo_seleccion: 'aleatorio',
        });

        render(<SeleccionPresencial evaluacion={evaluacion()} onFormatoPresencial={vi.fn()} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Configurar como examen presencial' }));
        fireEvent.change(screen.getByRole('combobox', { name: 'Distribución de preguntas' }), {
            target: { value: 'individual' },
        });
        expect(screen.getByRole('combobox', { name: 'Tema del criterio 1' })).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Guardar selección' }));
        await waitFor(() => expect(mocks.guardarSeleccion).toHaveBeenCalledWith(8, {
            distribucion: 'individual',
            modo_seleccion: 'aleatorio',
            criterios: [expect.objectContaining({ alcance: 'individual', tema_id: 7 })],
            preguntas: [],
        }));
    });

    it('muestra las preguntas guardadas por equipo e integrante sin presentar soluciones', async () => {
        mocks.obtenerSeleccion.mockResolvedValue(seleccionManual);
        mocks.asignaciones.mockResolvedValue({
            asignaciones: [
                {
                    asignacion_id: 1,
                    evaluacion_grupal_id: 8,
                    equipo_grupal_id: 12,
                    estudiante_id: null,
                    snapshot_id: 91,
                    orden: 1,
                    puntaje: '2.00',
                },
                {
                    asignacion_id: 2,
                    evaluacion_grupal_id: 8,
                    equipo_grupal_id: 12,
                    estudiante_id: 33,
                    snapshot_id: 92,
                    orden: 2,
                    puntaje: '1.00',
                },
            ],
            preguntas: [
                {
                    snapshot_id: 91,
                    pregunta_id: 41,
                    tema_id: 7,
                    tema: 'Álgebra',
                    dificultad: 'media',
                    enunciado: 'Pregunta compartida del snapshot',
                    incisos: [],
                    solucion: 'No mostrar esta solución',
                },
                {
                    snapshot_id: 92,
                    pregunta_id: 42,
                    tema_id: 7,
                    tema: 'Álgebra',
                    dificultad: null,
                    enunciado: 'Pregunta individual del snapshot',
                    incisos: [{
                        letra: 'a',
                        enunciado: 'Elige una opción',
                        tipo_respuesta: 'seleccion',
                        puntaje_max: 1,
                        opciones: [{ nro_opcion: 1, texto: 'Opción A' }],
                        opciones_correctas: [1],
                    }],
                },
            ],
        });
        mocks.equipos.mockResolvedValue({
            equipos: [{
                id: 12,
                nombre: 'Equipo Norte',
                integrantes: [{
                    estudiante_id: 33,
                    nombre_completo: 'Ana Pérez',
                    correo: 'ana@example.test',
                }],
            }],
            sin_equipo: [],
            integrantes_por_equipo: 3,
            equipos_bloqueados: true,
            advertencias: [],
        });

        render(<SeleccionPresencial evaluacion={evaluacion('publicada')} onFormatoPresencial={vi.fn()} />);

        expect(await screen.findByText('Pregunta compartida del snapshot')).toBeTruthy();
        expect(screen.getByText('Pregunta individual del snapshot')).toBeTruthy();
        expect(screen.getByText('Equipo Norte')).toBeTruthy();
        expect(screen.getByText('Compartida por el equipo')).toBeTruthy();
        expect(screen.getByText('Individual · Ana Pérez')).toBeTruthy();
        expect(screen.getByText(/1\. Opción A/)).toBeTruthy();
        expect(screen.queryByText('No mostrar esta solución')).toBeNull();
        expect(screen.queryByText('opciones_correctas')).toBeNull();
    });
});
