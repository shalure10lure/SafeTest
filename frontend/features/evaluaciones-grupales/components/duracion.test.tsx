import { describe, expect, it } from 'vitest';

import { sumarDuracion } from './FormularioEvaluacionGrupal';

describe('sumarDuracion', () => {
    it('suma días, semana y mes manteniendo la hora', () => {
        expect(sumarDuracion('2026-03-10T08:30', { dias: 1, meses: 0 })).toBe('2026-03-11T08:30');
        expect(sumarDuracion('2026-03-10T08:30', { dias: 7, meses: 0 })).toBe('2026-03-17T08:30');
        expect(sumarDuracion('2026-03-10T08:30', { dias: 0, meses: 1 })).toBe('2026-04-10T08:30');
    });
    it('no inventa fecha si no hay inicio', () => {
        expect(sumarDuracion('', { dias: 1, meses: 0 })).toBe('');
    });
});
