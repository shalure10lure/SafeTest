import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import AvisoSesionExpirada from '@/components/ui/AvisoSesionExpirada';
import { EVENTO_SESION_EXPIRADA } from '@/lib/sesion';

afterEach(cleanup);

describe('AvisoSesionExpirada', () => {
    it('no se muestra mientras la sesión esté vigente', () => {
        render(<AvisoSesionExpirada />);
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });

    it('aparece con un mensaje claro y un botón para iniciar sesión', () => {
        render(<AvisoSesionExpirada />);

        act(() => {
            window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
        });

        expect(screen.getByRole('alertdialog')).toBeTruthy();
        expect(screen.getByText('Tu sesión expiró')).toBeTruthy();
        expect(screen.getByRole('button', { name: /Iniciar sesión/ })).toBeTruthy();
    });
});
