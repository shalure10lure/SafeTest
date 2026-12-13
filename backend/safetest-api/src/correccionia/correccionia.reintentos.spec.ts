import { jest } from '@jest/globals';
import { ErrorGeneracionIa } from '../ia/ia.errors';
import {
  conReintentosTransitorios,
  esFalloTransitorio,
} from './correccionia.reintentos';

const saturado = () =>
  new ErrorGeneracionIa('proveedor', 'saturado', {
    estadoHttp: 503,
    reintentable: true,
  });

describe('reintentos ante saturación del proveedor', () => {
  it('reconoce 503 y 429 reintentables como pasajeros', () => {
    expect(esFalloTransitorio(saturado())).toBe(true);
    expect(
      esFalloTransitorio(
        new ErrorGeneracionIa('cuota', 'límite', {
          estadoHttp: 429,
          reintentable: true,
        }),
      ),
    ).toBe(true);
  });

  it('no reintenta timeouts, errores 4xx ni errores desconocidos', () => {
    expect(
      esFalloTransitorio(
        new ErrorGeneracionIa('timeout', 'tarde', { reintentable: true }),
      ),
    ).toBe(false);
    expect(
      esFalloTransitorio(
        new ErrorGeneracionIa('proveedor', 'mal', {
          estadoHttp: 400,
          reintentable: false,
        }),
      ),
    ).toBe(false);
    expect(esFalloTransitorio(new Error('x'))).toBe(false);
  });

  it('reintenta y devuelve el resultado cuando el proveedor se recupera', async () => {
    const operacion = jest
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(saturado())
      .mockRejectedValueOnce(saturado())
      .mockResolvedValue('ok');
    const esperar = jest.fn<(ms: number) => Promise<void>>().mockResolvedValue();

    await expect(
      conReintentosTransitorios(operacion, {
        retrasosMs: [10, 20],
        esperar,
      }),
    ).resolves.toBe('ok');

    expect(operacion).toHaveBeenCalledTimes(3);
    expect(esperar.mock.calls.map((llamada) => llamada[0])).toEqual([10, 20]);
  });

  it('se rinde tras agotar los intentos y propaga el último error', async () => {
    const operacion = jest
      .fn<() => Promise<string>>()
      .mockRejectedValue(saturado());

    await expect(
      conReintentosTransitorios(operacion, {
        retrasosMs: [1, 1],
        esperar: () => Promise.resolve(),
      }),
    ).rejects.toBeInstanceOf(ErrorGeneracionIa);

    expect(operacion).toHaveBeenCalledTimes(3);
  });

  it('un error no transitorio se propaga sin reintentar', async () => {
    const operacion = jest
      .fn<() => Promise<string>>()
      .mockRejectedValue(new Error('boom'));

    await expect(
      conReintentosTransitorios(operacion, {
        esperar: () => Promise.resolve(),
      }),
    ).rejects.toThrow('boom');

    expect(operacion).toHaveBeenCalledTimes(1);
  });
});



