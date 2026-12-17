import { jest } from '@jest/globals';
import type { DataSource, EntityManager } from 'typeorm';

import { ExtractorTextoService } from '../materialacademico/extraccion/extractor-texto.service';
import { AccesoGrupalService } from './acceso-grupal.service';
import { AlmacenEntregas } from './almacen-entregas';
import type { CrearEvaluacionGrupalDto } from './dto/evaluacion-grupal.dto';
import { EvaluacionGrupalService } from './evaluacion-grupal.service';
import { AvisoEvaluacionGrupal } from './entity/aviso-evaluacion-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { PreguntaGrupal } from './entity/pregunta-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { Inscripcion } from '../inscripcion/entity/inscripcion.entity';
import { Paralelo } from '../paralelo/entity/paralelo.entity';

function prepararServicio(modoActual: 'individual' | 'colaborativa') {
  const evaluacion = {
    evaluacion_grupal_id: 8,
    estado: 'publicada',
    modalidad: 'preguntas',
    modo_respuesta: 'colaborativa',
  } as unknown as EvaluacionGrupal;
  const pregunta = {
    pregunta_grupal_id: 12,
    evaluacion_grupal_id: 8,
    enunciado: 'Explica tu respuesta',
    puntaje: '10.00',
    orden: 1,
    modo_respuesta: modoActual,
  } as PreguntaGrupal;
  const consultaRespuestas = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getExists: jest.fn().mockResolvedValue(false),
  };
  const repoPreguntas = {
    find: jest.fn().mockResolvedValue([pregunta]),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const repoRespuestas = {
    createQueryBuilder: jest.fn().mockReturnValue(consultaRespuestas),
  };
  const insertarAviso = jest.fn().mockResolvedValue(undefined);
  const manager = {
    getRepository: jest.fn((entidad: unknown) => {
      if (entidad === PreguntaGrupal) return repoPreguntas;
      if (entidad === RespuestaGrupal) return repoRespuestas;
      throw new Error('Repositorio inesperado');
    }),
    insert: insertarAviso,
  };
  const dataSource = {
    transaction: jest.fn(
      (operacion: (manager: EntityManager) => Promise<unknown>) =>
        operacion(manager as unknown as EntityManager),
    ),
  };
  const acceso = {
    evaluacionDelDocente: jest.fn().mockResolvedValue(evaluacion),
  };
  const servicio = new EvaluacionGrupalService(
    dataSource as unknown as DataSource,
    acceso as unknown as AccesoGrupalService,
    {} as AlmacenEntregas,
    {} as ExtractorTextoService,
  );
  jest.spyOn(servicio, 'obtener').mockResolvedValue(null as never);

  return { servicio, insertarAviso, consultaRespuestas };
}

describe('EvaluacionGrupalService.guardarPreguntas', () => {
  it('registra un aviso cuando cambia el modo de respuesta de una evaluación publicada', async () => {
    const contexto = prepararServicio('colaborativa');

    await contexto.servicio.guardarPreguntas(3, 8, {
      preguntas: [
        {
          id: 12,
          enunciado: 'Explica tu respuesta',
          puntaje: 10,
          modo_respuesta: 'individual',
        },
      ],
    });

    expect(contexto.insertarAviso).toHaveBeenCalledWith(
      AvisoEvaluacionGrupal,
      expect.objectContaining({
        evaluacion_grupal_id: 8,
        mensaje: 'Se modificaron las preguntas. Revisa tus respuestas.',
      }),
    );
    expect(contexto.consultaRespuestas.getExists).toHaveBeenCalled();
  });

  it('no registra un aviso si no cambió el modo ni el resto de la pregunta', async () => {
    const contexto = prepararServicio('colaborativa');

    await contexto.servicio.guardarPreguntas(3, 8, {
      preguntas: [
        {
          id: 12,
          enunciado: 'Explica tu respuesta',
          puntaje: 10,
          modo_respuesta: 'colaborativa',
        },
      ],
    });

    expect(contexto.insertarAviso).not.toHaveBeenCalled();
    expect(contexto.consultaRespuestas.getExists).not.toHaveBeenCalled();
  });
});

function prepararPublicacion({
  modalidad = 'preguntas',
  instrucciones = 'Instrucciones generales',
  preguntas = 1,
  equipos = 1,
  integrantes = [{ estudiante_id: 1 }],
  estudiantes = [{ estudiante_id: 1 }],
}: {
  modalidad?: 'documento' | 'preguntas' | 'mixta';
  instrucciones?: string | null;
  preguntas?: number;
  equipos?: number;
  integrantes?: { estudiante_id: number }[];
  estudiantes?: { estudiante_id: number }[];
} = {}) {
  const evaluacion = {
    evaluacion_grupal_id: 8,
    paralelo_id: 4,
    estado: 'borrador',
    modalidad,
    instrucciones,
    guia_clave: null,
    rubrica: null,
    disponible_hasta: null,
  } as unknown as EvaluacionGrupal;
  const repoPreguntas = { countBy: jest.fn().mockResolvedValue(preguntas) };
  const repoEquipos = { countBy: jest.fn().mockResolvedValue(equipos) };
  const repoIntegrantes = { find: jest.fn().mockResolvedValue(integrantes) };
  const repoInscripciones = { countBy: jest.fn() };
  const repoEvaluaciones = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
  const dataSource = {
    getRepository: jest.fn((entidad: unknown) => {
      if (entidad === PreguntaGrupal) return repoPreguntas;
      if (entidad === EquipoGrupal) return repoEquipos;
      if (entidad === EquipoIntegrante) return repoIntegrantes;
      if (entidad === Inscripcion) return repoInscripciones;
      if (entidad === EvaluacionGrupal) return repoEvaluaciones;
      throw new Error('Repositorio inesperado');
    }),
  };
  const acceso = {
    evaluacionDelDocente: jest.fn().mockResolvedValue(evaluacion),
    estudiantesDelParalelo: jest.fn().mockResolvedValue(estudiantes),
  };
  const servicio = new EvaluacionGrupalService(
    dataSource as unknown as DataSource,
    acceso as unknown as AccesoGrupalService,
    {} as AlmacenEntregas,
    {} as ExtractorTextoService,
  );
  jest.spyOn(servicio, 'obtener').mockResolvedValue(null as never);

  return { servicio, repoEvaluaciones, dataSource };
}

describe('EvaluacionGrupalService.publicar', () => {
  it('no publica un examen grupal sin instrucciones no vacías después de trim', async () => {
    const contexto = prepararPublicacion({ instrucciones: '   ' });

    await expect(contexto.servicio.publicar(3, 8)).rejects.toMatchObject({
      response: expect.objectContaining({
        problemas: expect.arrayContaining(['Escribe las instrucciones generales del examen grupal.']),
      }),
    });
    expect(contexto.repoEvaluaciones.update).not.toHaveBeenCalled();
  });

  it('no publica una modalidad con preguntas si todavía no tiene preguntas', async () => {
    const contexto = prepararPublicacion({ preguntas: 0 });

    await expect(contexto.servicio.publicar(3, 8)).rejects.toMatchObject({
      response: expect.objectContaining({
        problemas: expect.arrayContaining(['Agrega al menos una pregunta.']),
      }),
    });
    expect(contexto.repoEvaluaciones.update).not.toHaveBeenCalled();
  });

  it('requiere al menos un equipo antes de publicar', async () => {
    const contexto = prepararPublicacion({ equipos: 0 });

    await expect(contexto.servicio.publicar(3, 8)).rejects.toMatchObject({
      response: expect.objectContaining({
        problemas: expect.arrayContaining(['Forma los equipos (manual o automáticamente).']),
      }),
    });
    expect(contexto.repoEvaluaciones.update).not.toHaveBeenCalled();
  });

  it('no publica si hay estudiantes inscritos sin equipo', async () => {
    const contexto = prepararPublicacion({
      integrantes: [{ estudiante_id: 1 }],
      estudiantes: [{ estudiante_id: 1 }, { estudiante_id: 2 }],
    });

    await expect(contexto.servicio.publicar(3, 8)).rejects.toMatchObject({
      response: expect.objectContaining({
        problemas: expect.arrayContaining([
          'Asigna a todos los estudiantes inscritos a un equipo antes de publicar. Faltan 1.',
        ]),
      }),
    });
    expect(contexto.repoEvaluaciones.update).not.toHaveBeenCalled();
  });
});

describe('EvaluacionGrupalService.crear', () => {
  function prepararCreacion() {
    const repoParalelos = { findOne: jest.fn().mockResolvedValue({ paralelo_id: 4 }) };
    const repoEvaluaciones = {
      create: jest.fn((entrada: unknown) => entrada),
      save: jest.fn().mockImplementation(async (entrada: object) => ({
        ...entrada,
        evaluacion_grupal_id: 9,
      })),
    };
    const dataSource = {
      getRepository: jest.fn((entidad: unknown) =>
        entidad === Paralelo ? repoParalelos : repoEvaluaciones,
      ),
    };
    const servicio = new EvaluacionGrupalService(
      dataSource as unknown as DataSource,
      {} as AccesoGrupalService,
      {} as AlmacenEntregas,
      {} as ExtractorTextoService,
    );
    return { servicio, repoParalelos, repoEvaluaciones };
  }

  const datosBase: CrearEvaluacionGrupalDto = {
    paralelo_id: 4,
    titulo: 'Proyecto de documento',
    modalidad: 'documento',
  };

  it('rechaza títulos compuestos únicamente por espacios', async () => {
    const contexto = prepararCreacion();

    await expect(
      contexto.servicio.crear(3, { ...datosBase, titulo: '   ' }),
    ).rejects.toThrow('El título es obligatorio.');
    expect(contexto.repoParalelos.findOne).not.toHaveBeenCalled();
  });

  it('persiste los proyectos de documento como calificación grupal, sin evaluación entre pares', async () => {
    const contexto = prepararCreacion();

    await contexto.servicio.crear(3, datosBase);

    expect(contexto.repoEvaluaciones.create).toHaveBeenCalledWith(
      expect.objectContaining({
        modalidad: 'documento',
        evaluacion_pares: false,
        ponderacion_grupal: 100,
      }),
    );
  });
});
