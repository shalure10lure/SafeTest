import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PiePaso from './PiePaso';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

afterEach(() => {
    cleanup();
    push.mockReset();
});

const pulsarSiguiente = () => fireEvent.click(screen.getByRole('button', { name: /Siguiente|Guardando/ }));

describe('PiePaso', () => {
    it('avanza cuando el paso se guarda', async () => {
        render(<PiePaso id={8} siguiente="equipos" guardar={async () => true} />);
        pulsarSiguiente();
        await waitFor(() => expect(push).toHaveBeenCalledWith('/docente/evaluaciones-grupales/8/equipos'));
    });

    it('no avanza y permite reintentar si el guardado falla', async () => {
        const guardar = vi.fn().mockResolvedValue(false);
        render(<PiePaso id={8} siguiente="equipos" guardar={guardar} />);
        pulsarSiguiente();
        await waitFor(() => expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveProperty('disabled', false));
        expect(push).not.toHaveBeenCalled();
        pulsarSiguiente();
        expect(guardar).toHaveBeenCalledTimes(2);
    });

    it('no envía dos veces con doble clic', () => {
        const guardar = vi.fn(() => new Promise<boolean>(() => {}));
        render(<PiePaso id={8} siguiente="equipos" guardar={guardar} />);
        pulsarSiguiente();
        pulsarSiguiente();
        expect(guardar).toHaveBeenCalledTimes(1);
    });
});
