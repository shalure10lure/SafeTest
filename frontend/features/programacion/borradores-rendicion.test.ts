import { describe, it, expect, vi } from 'vitest';
import { BorradoresRendicion } from './borradores-rendicion';
import type { EjercicioCodigoEstudiante, BorradorCodigo } from './types';
const config: EjercicioCodigoEstudiante = { lenguajes_permitidos: ['python3'], codigo_inicial: { python3: '# inicio' }, casos_publicos: [], borrador: null };
const borrador = (codigo: string): BorradorCodigo => ({ lenguaje: 'python3', codigo });
const mensaje = (e: unknown) => String(e);
describe('BorradoresRendicion', () => {
    it('recupera incluso un borrador vacío, sin sustituirlo por la plantilla', async () => {
        const s = new BorradoresRendicion(async () => ({ ...config, borrador: { ...borrador(''), guardado_en: 'fecha' } }), vi.fn(), mensaje);
        await s.cargar('1:a');
        expect(s.getSnapshot()['1:a'].borrador).toEqual(borrador(''));
    });
    it('serializa y consolida los cambios mientras se guarda una versión', async () => {
        let resolver!: () => void;
        const guardar = vi.fn().mockImplementationOnce(() => new Promise<void>(r => { resolver = r; })).mockResolvedValue(undefined);
        const s = new BorradoresRendicion(async () => config, guardar, mensaje);
        await s.cargar('1:a');
        s.cambiar('1:a', borrador('a'));
        await Promise.resolve();
        s.cambiar('1:a', borrador('ab'));
        s.cambiar('1:a', borrador('abc'));
        expect(guardar).toHaveBeenCalledTimes(1);
        resolver();
        expect(await s.esperar()).toEqual([]);
        expect(guardar.mock.calls.map(c => c[1])).toEqual([borrador('a'), borrador('abc')]);
    });
    it('retiene cambios fallidos y permite reintentar', async () => {
        const guardar = vi.fn().mockRejectedValueOnce(new Error('red')).mockResolvedValue(undefined);
        const s = new BorradoresRendicion(async () => config, guardar, mensaje);
        await s.cargar('1:a');
        s.cambiar('1:a', borrador('nuevo'));
        expect(await s.esperar()).toEqual(['1:a']);
        expect(s.getSnapshot()['1:a'].borrador?.codigo).toBe('nuevo');
        await s.reintentar('1:a');
        expect(await s.esperar()).toEqual([]);
    });
    it('reenvía la versión anterior si un fallo dejó incierto el último commit', async () => {
        const guardar = vi.fn().mockRejectedValueOnce(new Error('timeout')).mockResolvedValue(undefined);
        const s = new BorradoresRendicion(async () => config, guardar, mensaje);
        await s.cargar('1:a');
        s.cambiar('1:a', borrador('nuevo'));
        await s.esperar();
        s.cambiar('1:a', borrador('# inicio'));
        expect(await s.esperar()).toEqual([]);
        expect(guardar.mock.calls.map(c => c[1])).toEqual([borrador('nuevo'), borrador('# inicio')]);
    });
    it('no recarga ni pierde el borrador al volver a la pregunta', async () => {
        const leer = vi.fn().mockResolvedValue(config);
        const s = new BorradoresRendicion(leer, vi.fn().mockResolvedValue(undefined), mensaje);
        await s.cargar('1:a');
        s.cambiar('1:a', borrador('conservar'));
        await s.cargar('1:a');
        expect(await s.esperar()).toEqual([]);
        expect(leer).toHaveBeenCalledTimes(1);
        expect(s.getSnapshot()['1:a'].borrador?.codigo).toBe('conservar');
    });
    it('cuenta solo código no vacío confirmado por el servidor', async () => {
        let resolver!: () => void;
        const guardar = vi.fn().mockImplementationOnce(() => new Promise<void>(r => { resolver = r; })).mockResolvedValue(undefined);
        const s = new BorradoresRendicion(async () => config, guardar, mensaje);
        await s.cargar('1:a');
        expect(s.getSnapshot()['1:a'].respondido).toBe(false);
        s.cambiar('1:a', borrador('print(8)'));
        await Promise.resolve();
        expect(s.getSnapshot()['1:a'].respondido).toBe(false);
        resolver();
        await s.esperar();
        expect(s.getSnapshot()['1:a'].respondido).toBe(true);
        s.cambiar('1:a', borrador(''));
        await s.esperar();
        expect(s.getSnapshot()['1:a'].respondido).toBe(false);
    });
    it('reconoce un borrador no vacío recuperado del servidor', async () => {
        const s = new BorradoresRendicion(async () => ({ ...config, borrador: { ...borrador('print(8)'), guardado_en: 'fecha' } }), vi.fn(), mensaje);
        await s.cargar('1:a');
        expect(s.getSnapshot()['1:a'].respondido).toBe(true);
    });
});
