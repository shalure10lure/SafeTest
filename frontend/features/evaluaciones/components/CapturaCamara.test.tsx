import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import CapturaCamara from './CapturaCamara';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function conCamara(getUserMedia: unknown) {
    Object.defineProperty(navigator, 'mediaDevices', {
        value: getUserMedia === undefined ? undefined : { getUserMedia },
        configurable: true,
    });
}

describe('CapturaCamara', () => {
    it('explica qué hacer si el estudiante niega el permiso', async () => {
        conCamara(vi.fn().mockRejectedValue({ name: 'NotAllowedError' }));
        render(<CapturaCamara onCapturar={vi.fn()} onCerrar={vi.fn()} />);

        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('permiso'));
        expect(screen.getByRole('button', { name: /Reintentar/ })).toBeTruthy();
    });

    it('avisa cuando el dispositivo no tiene cámara', async () => {
        conCamara(vi.fn().mockRejectedValue({ name: 'NotFoundError' }));
        render(<CapturaCamara onCapturar={vi.fn()} onCerrar={vi.fn()} />);

        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('No se encontró una cámara'));
    });

    it('avisa cuando el navegador no expone la cámara (sin https)', async () => {
        conCamara(undefined);
        render(<CapturaCamara onCapturar={vi.fn()} onCerrar={vi.fn()} />);

        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('conexión segura'));
    });

    it('no ofrece ningún selector de archivos', async () => {
        conCamara(vi.fn().mockRejectedValue({ name: 'NotAllowedError' }));
        render(<CapturaCamara onCapturar={vi.fn()} onCerrar={vi.fn()} />);

        await screen.findByRole('alert');
        expect(document.querySelector('input[type=file]')).toBeNull();
    });
});
