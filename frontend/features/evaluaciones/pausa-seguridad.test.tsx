import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    liberarSeguridad,
    PAUSA_MAXIMA_MS,
    pausarSeguridad,
    reiniciarPausaSeguridad,
    seguridadPausada,
} from '@/lib/pausa-seguridad';

describe('pausa de seguridad', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        reiniciarPausaSeguridad();
    });
    afterEach(() => vi.useRealTimers());

    it('no está pausada por defecto', () => {
        expect(seguridadPausada()).toBe(false);
    });

    it('se pausa y se vence sola', () => {
        pausarSeguridad(5_000);
        expect(seguridadPausada()).toBe(true);

        vi.advanceTimersByTime(5_001);
        expect(seguridadPausada()).toBe(false);
    });

    it('nunca dura más del máximo, aunque se pida más', () => {
        pausarSeguridad(10 * 60_000);

        vi.advanceTimersByTime(PAUSA_MAXIMA_MS + 1);
        expect(seguridadPausada()).toBe(false);
    });

    it('al liberar deja solo un margen corto', () => {
        pausarSeguridad();
        liberarSeguridad(1_500);
        expect(seguridadPausada()).toBe(true);

        vi.advanceTimersByTime(1_501);
        expect(seguridadPausada()).toBe(false);
    });
});
