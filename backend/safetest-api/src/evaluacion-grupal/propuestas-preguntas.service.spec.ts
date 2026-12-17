import { BadRequestException, ConflictException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { jest } from '@jest/globals';
import type { DataSource } from 'typeorm';

import type { AiProvider } from '../ia/providers/ai.provider';
import { Paralelo } from '../paralelo/entity/paralelo.entity';
import { AccesoGrupalService } from './acceso-grupal.service';
import { GenerarPreguntasIaDto } from './dto/evaluacion-grupal.dto';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { PropuestasPreguntasService } from './propuestas-preguntas.service';

const propuesta = (indice: number) => ({
  enunciado: `Pregunta ${indice}`,
  tipo_respuesta: 'desarrollo',
  solucion_referencia: `Respuesta ${indice}`,
});

function preparar({
  cantidadGenerada = 3,
  instrucciones = 'Instrucciones guardadas',
  rubrica = 'Rúbrica guardada',
  modalidad = 'mixta',
}: {
  cantidadGenerada?: number;
  instrucciones?: string | null;
  rubrica?: string | null;
  modalidad?: 'preguntas' | 'mixta' | 'documento';
} = {}) {
  const evaluacion = {
    evaluacion_grupal_id: 8,
    paralelo_id: 4,
    titulo: 'Evaluación',
    modalidad,
    instrucciones,
    rubrica,
    guia_nombre: 'Guía',
    guia_texto: 'Texto de guía',
  } as unknown as EvaluacionGrupal;
  const repoParalelo = {
    findOneOrFail: jest.fn().mockResolvedValue({
      materia: { materia_id: 2, nombre: 'Ciencias' },
    }),
  };
  const acceso = {
    evaluacionDelDocente: jest.fn().mockResolvedValue(evaluacion),
  };
  const ia = {
    generarPreguntas: jest.fn().mockResolvedValue({
      preguntas: Array.from({ length: cantidadGenerada }, (_, i) => propuesta(i + 1)),
      proveedor: 'fake',
      modelo: 'fake',
      tokens: { entrada: 0, salida: 0, total: 0 },
    }),
  };
  const dataSource = {
    getRepository: jest.fn((entidad: unknown) => {
      if (entidad === Paralelo) return repoParalelo;
      throw new Error('Repositorio inesperado');
    }),
  };
  const servicio = new PropuestasPreguntasService(
    dataSource as unknown as DataSource,
    acceso as unknown as AccesoGrupalService,
    ia as unknown as AiProvider,
  );

  return { servicio, evaluacion, ia, acceso, repoParalelo };
}

describe('PropuestasPreguntasService.generar', () => {
  it.each([0, 6, 1.5])('el DTO rechaza cantidad %s fuera del rango permitido', async (cantidad) => {
    const dto = plainToInstance(GenerarPreguntasIaDto, { cantidad });

    await expect(validate(dto)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ property: 'cantidad' })]),
    );
  });

  it.each([1, 2, 5])('solicita y devuelve exactamente %i preguntas', async (cantidad) => {
    const contexto = preparar({ cantidadGenerada: cantidad, modalidad: 'preguntas' });

    const resultado = await contexto.servicio.generar(3, 8, cantidad);

    expect(resultado).toHaveLength(cantidad);
    expect(contexto.ia.generarPreguntas).toHaveBeenCalledWith(
      expect.objectContaining({
        cantidad,
        materiales: expect.arrayContaining([
          { titulo: 'Instrucciones del docente', texto: 'Instrucciones guardadas' },
          { titulo: 'Rúbrica o criterios de evaluación', texto: 'Rúbrica guardada' },
        ]),
      }),
    );
  });

  it.each([0, 6, 1.5])('rechaza cantidades fuera del rango 1–5: %s', async (cantidad) => {
    const contexto = preparar();

    await expect(contexto.servicio.generar(3, 8, cantidad)).rejects.toBeInstanceOf(BadRequestException);
    expect(contexto.acceso.evaluacionDelDocente).not.toHaveBeenCalled();
    expect(contexto.ia.generarPreguntas).not.toHaveBeenCalled();
  });

  it.each([
    ['instrucciones', { instrucciones: '  ' }],
    ['rúbrica', { rubrica: null }],
  ])('requiere que las %s estén guardadas antes de llamar a la IA', async (_nombre, cambios) => {
    const contexto = preparar(cambios);

    await expect(contexto.servicio.generar(3, 8, 1)).rejects.toThrow(
      'Guarda las instrucciones y la rúbrica antes de generar preguntas con IA.',
    );
    expect(contexto.ia.generarPreguntas).not.toHaveBeenCalled();
  });

  it('informa cuántas preguntas válidas faltaron cuando la IA no completa la cantidad', async () => {
    const contexto = preparar({ cantidadGenerada: 1 });

    await expect(contexto.servicio.generar(3, 8, 2)).rejects.toThrow(
      new ConflictException(
        'La IA generó 1 de 2 preguntas válidas. Ajusta las instrucciones o la rúbrica e inténtalo de nuevo.',
      ),
    );
  });
});
