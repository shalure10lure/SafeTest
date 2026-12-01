import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SugerenciaTemasMaterial from './SugerenciaTemasMaterial';
import type { Material } from '../types';

const mocks = vi.hoisted(() => ({
    sugerirTemas: vi.fn(),
    crearTema: vi.fn(),
    exito: vi.fn(),
    error: vi.fn(),
}));

vi.mock('@/components/ui/ToastProvider', () => ({
    useToast: () => ({ exito: mocks.exito, error: mocks.error }),
}));
vi.mock('../services/materiales.service', () => ({
    materialesService: { sugerirTemas: mocks.sugerirTemas },
}));
vi.mock('@/features/temas/services/temas.service', () => ({
    temasService: { create: mocks.crearTema },
}));

function material(extra: Partial<Material> = {}): Material {
    return {
        material_id: 4,
        titulo: 'Apuntes',
        materia_id: 2,
        materia: 'Cálculo',
        activo: true,
        autorizado_ia: true,
        estado_extraccion: { estado: 'completado', caracteres: 500 },
        ...extra,
    } as Material;
}

beforeEach(() => Object.values(mocks).forEach((mock) => mock.mockReset()));
afterEach(cleanup);

describe('SugerenciaTemasMaterial', () => {
    it('no permite sugerir si el material no está autorizado para IA', () => {
        render(<SugerenciaTemasMaterial material={material({ autorizado_ia: false })} />);

        expect(screen.getByText(/Autoriza el material para IA/)).toBeTruthy();
        expect(
            screen.getByRole('button', { name: 'Sugerir temas con IA' }).hasAttribute('disabled'),
        ).toBe(true);
    });

    it('muestra las sugerencias sin guardarlas y bloquea las que ya existen', async () => {
        mocks.sugerirTemas.mockResolvedValue({
            material_id: 4,
            materia_id: 2,
            materia: 'Cálculo',
            sugerencias: [
                { nombre: 'Límites', ya_existe: false },
                { nombre: 'Funciones', ya_existe: true },
            ],
        });
        render(<SugerenciaTemasMaterial material={material()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Sugerir temas con IA' }));

        expect(await screen.findByDisplayValue('Límites')).toBeTruthy();
        expect(mocks.crearTema).not.toHaveBeenCalled();
        expect(screen.getByText('Ya existe')).toBeTruthy();
        expect(
            screen.getByRole('checkbox', { name: 'Guardar el tema Funciones' }).hasAttribute('disabled'),
        ).toBe(true);
    });

    it('guarda solo lo elegido y con el nombre editado', async () => {
        mocks.sugerirTemas.mockResolvedValue({
            material_id: 4,
            materia_id: 2,
            materia: 'Cálculo',
            sugerencias: [
                { nombre: 'Límites', ya_existe: false },
                { nombre: 'Derivadas', ya_existe: false },
            ],
        });
        mocks.crearTema.mockResolvedValue({});
        render(<SugerenciaTemasMaterial material={material()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Sugerir temas con IA' }));
        await screen.findByDisplayValue('Límites');

        // Se edita el primero, se desmarca el segundo y se agrega uno manual.
        fireEvent.change(screen.getByDisplayValue('Límites'), { target: { value: 'Límites y continuidad' } });
        fireEvent.click(screen.getByRole('checkbox', { name: 'Guardar el tema Derivadas' }));
        fireEvent.change(screen.getByLabelText('Agregar otro tema'), { target: { value: 'Integrales' } });
        fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));

        fireEvent.click(screen.getByRole('button', { name: 'Guardar 2 temas' }));

        await waitFor(() => expect(mocks.crearTema).toHaveBeenCalledTimes(2));
        expect(mocks.crearTema).toHaveBeenCalledWith({ nombre_tema: 'Límites y continuidad', materia_id: 2 });
        expect(mocks.crearTema).toHaveBeenCalledWith({ nombre_tema: 'Integrales', materia_id: 2 });
        expect(mocks.exito).toHaveBeenCalled();
    });

    it('muestra el error del servidor si la IA no pudo sugerir', async () => {
        mocks.sugerirTemas.mockRejectedValue(new Error('fallo'));
        render(<SugerenciaTemasMaterial material={material()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Sugerir temas con IA' }));

        expect(await screen.findByText('No se pudo completar la acción')).toBeTruthy();
    });
});
