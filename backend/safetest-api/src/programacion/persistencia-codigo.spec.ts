import { jest } from '@jest/globals';
import { BadRequestException, ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Inciso } from '../inciso/entity/inciso.entity';
import { EjercicioCodigo } from './entity/ejercicio-codigo.entity';
import { CasoPruebaCodigo } from './entity/caso-prueba-codigo.entity';
import {
  guardarConfiguracionCodigo,
  leerConfiguracionCodigoDocente,
  validarCodigoParaBanco,
} from './persistencia-codigo';

const config = {
  lenguajes_permitidos: ['python3'],
  codigo_inicial: { python3: '  # plantilla\n' },
  casos: [
    { entrada: '1\n', salida_esperada: '1\n', peso: 40, es_publico: true },
    { entrada: '2\n', salida_esperada: '2\n', peso: 60, es_publico: false },
  ],
};

function preparar(existe = false) {
  const ejercicio = { ejercicio_id: 8, pregunta_id: 1, letra: 'a', ...config };
  const manager = {
    queryRunner: { isTransactionActive: true },
    findOneBy: jest.fn(async (entidad: unknown) => entidad === Inciso
      ? { tipo_respuesta: 'codigo' }
      : existe ? ejercicio : null),
    create: jest.fn((_entidad: unknown, datos: Record<string, unknown>) => datos),
    save: jest.fn(async (entidadODatos: Record<string, unknown> | unknown, datos?: unknown) => datos ?? { ...(entidadODatos as Record<string, unknown>), ejercicio_id: 8 }),
    delete: jest.fn(async (_entidad: unknown, _criterio: unknown) => undefined),
    getRepository: jest.fn(() => ({ find: jest.fn(async () => config.casos) })),
  };
  return { manager, em: manager as unknown as EntityManager };
}

describe('persistencia de configuraciÃ³n de cÃ³digo', () => {
  it('crea el ejercicio y los casos en orden', async () => {
    const { manager, em } = preparar();
    expect(await guardarConfiguracionCodigo(em, 1, 'a', config)).toEqual(config);
    expect(manager.create).toHaveBeenCalledWith(EjercicioCodigo, expect.objectContaining({ pregunta_id: 1, letra: 'a' }));
    expect(manager.save).toHaveBeenCalledWith(CasoPruebaCodigo, expect.arrayContaining([
      expect.objectContaining({ ejercicio_id: 8, orden: 1, es_publico: true }),
      expect.objectContaining({ ejercicio_id: 8, orden: 2, es_publico: false }),
    ]));
    expect(manager.delete).not.toHaveBeenCalled();
  });
  it('mantiene el ID al reemplazar los casos', async () => {
    const { manager, em } = preparar(true);
    await guardarConfiguracionCodigo(em, 1, 'a', config);
    expect(manager.create).toHaveBeenCalledWith(EjercicioCodigo, expect.objectContaining({ ejercicio_id: 8 }));
    expect(manager.delete).toHaveBeenCalledWith(CasoPruebaCodigo, { ejercicio_id: 8 });
  });
  it('rechaza una escritura sin transacciÃ³n', async () => {
    const { manager, em } = preparar();
    manager.queryRunner.isTransactionActive = false;
    await expect(guardarConfiguracionCodigo(em, 1, 'a', config)).rejects.toThrow('transacciÃ³n activa');
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('rechaza un inciso tradicional', async () => {
    const { manager, em } = preparar();
    manager.findOneBy.mockResolvedValueOnce({ tipo_respuesta: 'desarrollo' });
    await expect(guardarConfiguracionCodigo(em, 1, 'a', config)).rejects.toBeInstanceOf(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });
  it('rechaza una configuraciÃ³n invÃ¡lida antes de escribir', async () => {
    const { manager, em } = preparar();
    await expect(guardarConfiguracionCodigo(em, 1, 'a', {})).rejects.toBeInstanceOf(BadRequestException);
    expect(manager.save).not.toHaveBeenCalled();
    expect(() => validarCodigoParaBanco(null)).toThrow(BadRequestException);
  });
  it('recupera la configuraciÃ³n completa solo para la ediciÃ³n docente', async () => {
    const { em } = preparar(true);
    expect(await leerConfiguracionCodigoDocente(em, 1, 'a')).toEqual(config);
  });
});
