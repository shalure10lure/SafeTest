import { jest } from '@jest/globals';
import type { ConfigService } from '@nestjs/config';
import { OnlineCompilerService, validarSolicitudCodigo } from './onlinecompiler.service';
import { CuotaCodigoException, type CuotaCodigoService } from './cuota-codigo.service';
const cuotaSimulada = () => ({ reservar: async () => 'reserva-simulada', liberar: async () => undefined }) as unknown as CuotaCodigoService;

const solicitud = { lenguaje: 'python3', codigo: 'print(8)', entrada: '' };
const respuesta = { status: 'success', output: '8\n', error: '', exit_code: 0, truncated: false, time: '0.04', memory: '14000', files: [{ content_base64: 'no reenviar' }] };
function servicio(habilitado = true) {
  return new OnlineCompilerService({ get: (k: string) => k === 'PROGRAMACION_PRUEBAS_DOCENTE' ? String(habilitado) : 'clave-ficticia' } as unknown as ConfigService, cuotaSimulada());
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


describe('Ejecución de estudiante', () => {
  it('requiere habilitación explícita', async () => {
    const s = new OnlineCompilerService({ get: () => undefined } as unknown as ConfigService, cuotaSimulada());
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    await expect(s.probarEstudiante(1, ['python3'], solicitud)).rejects.toThrow('deshabilitada');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('separa las identidades de docente y estudiante y limita las repeticiones', async () => {
    jest.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify(respuesta)));
    const s = new OnlineCompilerService({ get: (k: string) => k.startsWith('PROGRAMACION_PRUEBAS_') ? 'true' : 'clave-ficticia' } as unknown as ConfigService, cuotaSimulada());
    await s.probarDocente(1, ['python3'], solicitud);
    await s.probarEstudiante(1, ['python3'], solicitud);
    await expect(s.probarEstudiante(1, ['python3'], solicitud)).rejects.toThrow('Demasiadas ejecuciones');
  });
});


describe('Cuota compartida de ejecución', () => {
  it('no consulta al proveedor si la reserva de PostgreSQL se rechaza', async () => {
    const cuota = { reservar: async () => { throw new CuotaCodigoException(); }, liberar: async () => undefined } as unknown as CuotaCodigoService;
    const s = new OnlineCompilerService({ get: (k: string) => k === 'PROGRAMACION_PRUEBAS_DOCENTE' ? 'true' : 'clave-ficticia' } as unknown as ConfigService, cuota);
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    await expect(s.probarDocente(1, ['python3'], solicitud)).rejects.toThrow('Demasiadas ejecuciones');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('trata HTTP 429 del proveedor como espera de cuota', async () => {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 429 }));
    await expect(servicio().probarDocente(1, ['python3'], solicitud)).rejects.toBeInstanceOf(CuotaCodigoException);
  });
  it('rechaza la ejecución en producción sin autorización del proveedor', async () => {
    const s = new OnlineCompilerService({ get: (k: string) => k === 'NODE_ENV' ? 'production' : k === 'PROGRAMACION_PRUEBAS_DOCENTE' ? 'true' : undefined } as unknown as ConfigService, cuotaSimulada());
    const fetchMock = jest.spyOn(globalThis, 'fetch');
    await expect(s.probarDocente(1, ['python3'], solicitud)).rejects.toThrow('no está autorizado');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
