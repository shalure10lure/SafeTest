import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import NotificacionesDocente from './NotificacionesDocente';

const mocks = vi.hoisted(() => ({ recargar: vi.fn(), resumen: { current: null as unknown } }));

vi.mock('@/features/auth/hooks/useAuth', () => ({
    useAuth: () => ({ usuario: { id: 5, nombre: 'Ana', correo: 'ana@ucb.edu.bo' } }),
}));
vi.mock('../hooks/useResumenDocente', () => ({
    useResumenDocente: () => ({
        resumen: mocks.resumen.current,
        cargando: false,
        recargar: mocks.recargar,
    }),
}));

const AVISOS = [
    {
        id: 'correccion:7:3',
        tipo: 'correccion',
        titulo: '3 entregas por corregir',
        detalle: 'Parcial 1',
        fecha: new Date().toISOString(),
        href: '/docente/evaluaciones/7/calificaciones',
    },
    {
        id: 'seguridad:7:1',
        tipo: 'seguridad',
        titulo: '1 estudiante bloqueado por seguridad',
        detalle: 'Parcial 1',
        fecha: new Date().toISOString(),
        href: '/docente/evaluaciones/7/seguridad',
    },
];

beforeEach(() => {
    window.localStorage.clear();
    mocks.recargar.mockReset();
    mocks.resumen.current = { avisos: AVISOS };
});
afterEach(cleanup);

describe('NotificacionesDocente', () => {
    it('muestra cuántos avisos hay sin leer', () => {
        render(<NotificacionesDocente />);

        expect(screen.getByRole('button', { name: 'Notificaciones (2 sin leer)' })).toBeTruthy();
    });

    it('al abrir lista los avisos con su enlace y actualiza los datos', () => {
        render(<NotificacionesDocente />);

        fireEvent.click(screen.getByRole('button', { name: /Notificaciones/ }));

        expect(mocks.recargar).toHaveBeenCalled();
        expect(
            screen.getByRole('link', { name: /3 entregas por corregir/ }).getAttribute('href'),
        ).toBe('/docente/evaluaciones/7/calificaciones');
    });

    it('marcar todo como leído quita el contador y se recuerda por docente', () => {
        render(<NotificacionesDocente />);

        fireEvent.click(screen.getByRole('button', { name: /Notificaciones/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Marcar todo como leído' }));

        expect(screen.getByRole('button', { name: 'Notificaciones' })).toBeTruthy();
        expect(window.localStorage.getItem('safetest-notif-docente:5')).toContain('correccion:7:3');
    });

    it('muestra un mensaje cuando no hay pendientes', () => {
        mocks.resumen.current = { avisos: [] };
        render(<NotificacionesDocente />);

        fireEvent.click(screen.getByRole('button', { name: 'Notificaciones' }));

        expect(screen.getByText('No tienes pendientes por ahora.')).toBeTruthy();
    });
});
