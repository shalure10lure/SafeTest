import { jest } from '@jest/globals';
import {
  BadGatewayException,
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Repository } from 'typeorm';

import type { IaConfig } from '../config/ia.config';
import { ErrorGeneracionIa } from '../ia/ia.errors';
import type { AiProvider } from '../ia/providers/ai.provider';
import type { MaterialAcademico } from './entity/materialacademico.entity';
import type { Tema } from '../tema/entity/tema.entity';
import { SugerenciaTemasService } from './sugerencia-temas.service';

function material(extra: Partial<MaterialAcademico> = {}) {
  return {
    material_id: 4,
    docente_id: 9,
    materia_id: 2,
    titulo: 'Apuntes',
    activo: true,
    autorizado_ia: true,
    texto_extraido: 'Funciones\nLímites',
    materia: { nombre: 'Cálculo' },
    ...extra,
  } as unknown as MaterialAcademico;
}

function montar(opciones: {
  material?: MaterialAcademico | null;
  existentes?: string[];
  proveedor?: Partial<AiProvider>;
}) {
  const materialRepo = {
    findOne: jest.fn().mockResolvedValue(
      opciones.material === undefined ? material() : opciones.material,
    ),
  } as unknown as Repository<MaterialAcademico>;
  const temaRepo = {
    find: jest
      .fn()
      .mockResolvedValue((opciones.existentes ?? []).map((nombre_tema) => ({ nombre_tema }))),
  } as unknown as Repository<Tema>;
  const proveedor = {
    generarPreguntas: jest.fn(),
    corregirRespuesta: jest.fn(),
    sugerirTemas: jest.fn().mockResolvedValue({
      temas: ['Funciones', 'Derivadas'],
      proveedor: 'fake',
      modelo: null,
      tokens: { entrada: null, salida: null, total: null },
    }),
    ...opciones.proveedor,
  } as unknown as AiProvider;

  return {
    servicio: new SugerenciaTemasService(materialRepo, temaRepo, proveedor, {} as IaConfig),
    materialRepo,
    proveedor,
  };
}

describe('SugerenciaTemasService', () => {
  it('sugiere temas y marca los que la materia ya tiene, sin guardar nada', async () => {
    const { servicio, proveedor } = montar({ existentes: ['funciones'] });

    const resultado = await servicio.sugerir(9, 4);

    expect(resultado.sugerencias).toEqual([
      { nombre: 'Funciones', ya_existe: true },
      { nombre: 'Derivadas', ya_existe: false },
    ]);
    expect(proveedor.sugerirTemas).toHaveBeenCalledWith(
      expect.objectContaining({ materia: 'Cálculo', temas_existentes: ['funciones'] }),
    );
  });

  it('solo busca materiales del docente autenticado', async () => {
    const { servicio, materialRepo } = montar({});

    await servicio.sugerir(9, 4);

    expect(materialRepo.findOne).toHaveBeenCalledWith(
      expect.objectContaining({ where: { material_id: 4, docente_id: 9 } }),
    );
  });

  it('responde 404 si el material no es del docente', async () => {
    const { servicio } = montar({ material: null });

    await expect(servicio.sugerir(9, 4)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('no envía nada a la IA si el material no está autorizado', async () => {
    const { servicio, proveedor } = montar({ material: material({ autorizado_ia: false }) });

    await expect(servicio.sugerir(9, 4)).rejects.toBeInstanceOf(ConflictException);
    expect(proveedor.sugerirTemas).not.toHaveBeenCalled();
  });

  it('rechaza materiales inactivos o sin texto', async () => {
    await expect(
      montar({ material: material({ activo: false }) }).servicio.sugerir(9, 4),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      montar({ material: material({ texto_extraido: '  ' }) }).servicio.sugerir(9, 4),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('traduce los errores de la IA a respuestas claras', async () => {
    const insuficiente = montar({
      proveedor: {
        sugerirTemas: jest
          .fn()
          .mockRejectedValue(new ErrorGeneracionIa('material_insuficiente', 'Sin temas claros')),
      },
    });
    await expect(insuficiente.servicio.sugerir(9, 4)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );

    const caido = montar({
      proveedor: { sugerirTemas: jest.fn().mockRejectedValue(new ErrorGeneracionIa('timeout', 'Tardó')) },
    });
    await expect(caido.servicio.sugerir(9, 4)).rejects.toBeInstanceOf(BadGatewayException);
  });
});



