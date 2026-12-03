import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import AccionesExtraEvaluacion from './AccionesExtraEvaluacion';
import type { Evaluacion } from '../types';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    exito: vi.fn(),
    error: vi.fn(),
    duplicar: vi.fn(),
    ampliarTiempo: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/components/ui/ToastProvider', () => ({
    useToast: () => ({ exito: mocks.exito, error: mocks.error }),
}));
vi.mock('../services/evaluaciones.service', () => ({
    evaluacionesService: {
        duplicar: mocks.duplicar,
        ampliarTiempo: mocks.ampliarTiempo,
    },
}));

const FUTURO = new Date(Date.now() + 3 * 3600_000).toISOString();
const PASADO = new Date(Date.now() - 3600_000).toISOString();

function evaluacion(extra: Partial<Evaluacion> = {}): Evaluacion {
    return {
        examen_id: 7,
        titulo: 'Parcial 1',
        estado: 'publicado',
        duracion_min: 60,
        disponible_desde: new Date(Date.now() - 3600_000).toISOString(),
        disponible_hasta: FUTURO,
        ...extra,
    } as Evaluacion;
}

beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
});
afterEach(cleanup);

describe('AccionesExtraEvaluacion', () => {
    it('ofrece Seguridad y Ampliar tiempo solo en evaluaciones publicadas y abiertas', () => {
        render(<AccionesExtraEvaluacion evaluacion={evaluacion()} />);

        expect(screen.getByRole('link', { name: 'Seguridad' }).getAttribute('href')).toBe(
            '/docente/evaluaciones/7/seguridad',
        );
        expect(screen.getByRole('button', { name: 'Ampliar tiempo' })).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Reutilizar' })).toBeTruthy();
    });

    it('no ofrece Ampliar tiempo en borradores ni en evaluaciones ya cerradas', () => {
        const { rerender } = render(
            <AccionesExtraEvaluacion evaluacion={evaluacion({ estado: 'borrador' })} />,
        );
        expect(screen.queryByRole('button', { name: 'Ampliar tiempo' })).toBeNull();
        expect(screen.queryByRole('link', { name: 'Seguridad' })).toBeNull();

        rerender(<AccionesExtraEvaluacion evaluacion={evaluacion({ disponible_hasta: PASADO })} />);
        expect(screen.queryByRole('button', { name: 'Ampliar tiempo' })).toBeNull();
    });

    it('reutilizar pide confirmación y lleva al borrador nuevo', async () => {
        mocks.duplicar.mockResolvedValue({ examen_id: 99, titulo: 'Parcial 1 (copia)' });
        render(<AccionesExtraEvaluacion evaluacion={evaluacion()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Reutilizar' }));
        expect(mocks.duplicar).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Sí, crear borrador' }));

        await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/docente/evaluaciones/99/editar'));
        expect(mocks.duplicar).toHaveBeenCalledWith(7);
        expect(mocks.exito).toHaveBeenCalled();
    });

    it('rechaza reducir el tiempo sin llamar al servidor', async () => {
        render(<AccionesExtraEvaluacion evaluacion={evaluacion()} />);

        fireEvent.click(screen.getByRole('button', { name: 'Ampliar tiempo' }));
        fireEvent.change(screen.getByLabelText('Duración por estudiante (minutos)'), { target: { value: '30' } });
        // Hay dos botones con ese nombre: el de la fila y el de confirmar del modal.
        const botones = screen.getAllByRole('button', { name: 'Ampliar tiempo' });
        fireEvent.click(botones[botones.length - 1]);

        expect(await screen.findByText(/Solo puedes aumentar la duración/)).toBeTruthy();
        expect(mocks.ampliarTiempo).not.toHaveBeenCalled();
    });

    it('amplía el tiempo, avisa y recarga la lista', async () => {
        mocks.ampliarTiempo.mockResolvedValue({
            examen_id: 7,
            duracion_min: 90,
            disponible_hasta: FUTURO,
            rendiciones_en_curso: 2,
        });
        const onCambio = vi.fn();
        render(<AccionesExtraEvaluacion evaluacion={evaluacion()} onCambio={onCambio} />);

        fireEvent.click(screen.getByRole('button', { name: 'Ampliar tiempo' }));
        fireEvent.change(screen.getByLabelText('Duración por estudiante (minutos)'), { target: { value: '90' } });
        // El botón de confirmar del modal es el último con ese nombre.
        const botones = screen.getAllByRole('button', { name: 'Ampliar tiempo' });
        fireEvent.click(botones[botones.length - 1]);

        await waitFor(() => expect(onCambio).toHaveBeenCalled());
        expect(mocks.ampliarTiempo).toHaveBeenCalledWith(7, { duracion_min: 90 });
        expect(mocks.exito).toHaveBeenCalled();
    });
});
