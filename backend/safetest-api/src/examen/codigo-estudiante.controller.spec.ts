import { jest } from '@jest/globals';
import { CodigoEstudianteController } from './codigo-estudiante.controller';
import type { RendicionService } from '../rendicion/rendicion.service';
import type { OnlineCompilerService } from '../programacion/onlinecompiler.service';
function preparar() {
  const verificar = jest.fn<() => Promise<{ lenguajes_permitidos: string[] }>>().mockResolvedValue({ lenguajes_permitidos: ['python3'] });
  const ejecutar = jest.fn<() => Promise<{ salida: string }>>().mockResolvedValue({ salida: '8' });
  const controller = new CodigoEstudianteController({ obtenerBorradorCodigo: verificar } as unknown as RendicionService, { probarEstudiante: ejecutar } as unknown as OnlineCompilerService);
  return { controller, verificar, ejecutar };
}
const solicitud = { lenguaje: 'python3', codigo: 'print(8)', entrada: '' };
describe('CodigoEstudianteController', () => {
  it('valida antes y después de la ejecución', async () => {
    const { controller, verificar, ejecutar } = preparar();
    await expect(controller.ejecutar(1, 2, 'a', solicitud, { user: { id: 3 } })).resolves.toEqual({ salida: '8' });
    expect(verificar).toHaveBeenCalledTimes(2);
    expect(verificar).toHaveBeenCalledWith(1, 3, 2, 'a');
    expect(ejecutar).toHaveBeenCalledWith(3, ['python3'], solicitud);
  });
  it('no ejecuta sin acceso a la pregunta', async () => {
    const { controller, verificar, ejecutar } = preparar();
    verificar.mockRejectedValueOnce(new Error('bloqueada'));
    await expect(controller.ejecutar(1, 2, 'a', solicitud, { user: { id: 3 } })).rejects.toThrow('bloqueada');
    expect(ejecutar).not.toHaveBeenCalled();
  });
  it('descarta el resultado si se bloqueó durante la ejecución', async () => {
    const { controller, verificar } = preparar();
    verificar.mockResolvedValueOnce({ lenguajes_permitidos: ['python3'] }).mockRejectedValueOnce(new Error('bloqueada'));
    await expect(controller.ejecutar(1, 2, 'a', solicitud, { user: { id: 3 } })).rejects.toThrow('bloqueada');
  });
});
