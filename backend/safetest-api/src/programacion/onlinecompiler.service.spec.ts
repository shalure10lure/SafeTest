import { jest } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';
import { OnlineCompilerService, validarSolicitudCodigo } from './onlinecompiler.service';

const solicitud = { lenguaje: 'python3', codigo: 'print(8)', entrada: '' };
const respuesta = { status: 'success', output: '8\n', error: '', exit_code: 0, truncated: false, time: '0.04', memory: '14000', files: [{ content_base64: 'no reenviar' }] };
function servicio(habilitado = true) {
  return new OnlineCompilerService({ get: (k: string) => k === 'PROGRAMACION_PRUEBAS_DOCENTE' ? String(habilitado) : 'clave-ficticia' } as unknown as ConfigService);
}
afterEach(() => jest.restoreAllMocks());

describe('OnlineCompilerService', () => {
  it('valida los lenguajes del ejercicio', () => {
    expect(() => validarSolicitudCodigo(solicitud, ['cpp'])).toThrow();
  });
  it('rechaza entradas demasiado largas', () => {
    expect(() => validarSolicitudCodigo({ ...solicitud, entrada: 'á'.repeat(5001) }, ['python3'])).toThrow();
  });
  it('no ejecuta cuando está deshabilitado', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    await expect(servicio(false).probarDocente(1, ['python3'], solicitud)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('envía límites propios y devuelve solo el contrato público', async () => {
    const fetchMock = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(respuesta), { status: 200 }));
    const r = await servicio().probarDocente(1, ['python3'], solicitud);
    expect(r.salida).toBe('8\n');
    expect(r).not.toHaveProperty('files');
    const opciones = fetchMock.mock.calls[0][1];
    expect(JSON.parse(String(opciones?.body))).toEqual({ compiler: 'python-3.14', code: 'print(8)', input: '', time_limit: 2, memory_limit: 128 });
  });
  it('rechaza ejecuciones repetidas inmediatamente', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify(respuesta)));
    const s = servicio();
    await s.probarDocente(1, ['python3'], solicitud);
    await expect(s.probarDocente(1, ['python3'], solicitud)).rejects.toThrow('Demasiadas ejecuciones');
  });
  it('marca la salida local recortada', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ...respuesta, output: 'x'.repeat(17000) })));
    const r = await servicio().probarDocente(1, ['python3'], solicitud);
    expect(r.truncado).toBe(true);
    expect(r.salida.length).toBe(16000);
  });
  it('rechaza un resultado incompleto del proveedor', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ status: 'success' })));
    await expect(servicio().probarDocente(1, ['python3'], solicitud)).rejects.toThrow('resultado inválido');
  });
});
