import { cleanup, renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ROUTES } from '@/constants/routes';

import { useAccion, useDuplicarEvaluacionGrupal } from './useAccion';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    exito: vi.fn(),
    error: vi.fn(),
    duplicar: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/components/ui/ToastProvider', () => ({
    useToast: () => ({ exito: mocks.exito, error: mocks.error }),
}));
vi.mock('./services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: { duplicar: mocks.duplicar },
}));

beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
});
afterEach(cleanup);

describe('useDuplicarEvaluacionGrupal', () => {
    it('centraliza la copia, el aviso de éxito y la navegación al borrador', async () => {
        mocks.duplicar.mockResolvedValue({ evaluacion_grupal_id: 99 });
        const { result } = renderHook(() => {
            const accion = useAccion();
            return {
                duplicar: useDuplicarEvaluacionGrupal(accion.ejecutar),
            };
        });

        await act(async () => {
            await result.current.duplicar(7, { titulo: 'Copia', paralelo_id: 3 });
        });

        expect(mocks.duplicar).toHaveBeenCalledWith(7, { titulo: 'Copia', paralelo_id: 3 });
        expect(mocks.exito).toHaveBeenCalledWith('Copia creada como borrador.');
        expect(mocks.push).toHaveBeenCalledWith(
            ROUTES.docente.evaluacionGrupalSeccion(99, 'actividad'),
        );
    });

    it('notifica el error y no navega si falla la copia', async () => {
        mocks.duplicar.mockRejectedValue(new Error('fallo'));
        const { result } = renderHook(() => {
            const accion = useAccion();
            return {
                duplicar: useDuplicarEvaluacionGrupal(accion.ejecutar),
            };
        });

        await act(async () => {
            await result.current.duplicar(7, { titulo: 'Copia', paralelo_id: 3 });
        });

        expect(mocks.error).toHaveBeenCalled();
        expect(mocks.push).not.toHaveBeenCalled();
    });
});
