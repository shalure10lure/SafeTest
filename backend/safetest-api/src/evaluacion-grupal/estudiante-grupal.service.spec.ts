import { ConflictException } from '@nestjs/common';
import { jest } from '@jest/globals';
import type { DataSource } from 'typeorm';

import { ExtractorTextoService } from '../materialacademico/extraccion/extractor-texto.service';
import { AccesoGrupalService } from './acceso-grupal.service';
import { AlmacenEntregas } from './almacen-entregas';
import { EntregaGrupal } from './entity/entrega-grupal.entity';
import { EstudianteGrupalService } from './estudiante-grupal.service';
import { EvaluacionGrupalService } from './evaluacion-grupal.service';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { PreguntaGrupal } from './entity/pregunta-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { ActividadEquipo } from './entity/actividad-equipo.entity';
import { CalificacionEquipo } from './entity/calificacion-equipo.entity';
import { CalificacionIndividual } from './entity/calificacion-individual.entity';
import { TareaEquipo } from './entity/tarea-equipo.entity';
import { ValoracionPar } from './entity/valoracion-par.entity';

const contextoTexto = 'Respuesta anterior';

const evaluacion = {
  evaluacion_grupal_id: 8,
  modalidad: 'preguntas',
  formato: 'trabajo',
  estado: 'publicada',
  disponible_desde: null,
  disponible_hasta: null,
} as unknown as EvaluacionGrupal;

const preguntaBase = {
  pregunta_grupal_id: 12,
  evaluacion_grupal_id: 8,
  enunciado: 'Explica tu respuesta',
  puntaje: '10.00',
  orden: 1,
};

function prepararServicio(modo: 'individual' | 'colaborativa', texto: string) {
  const respuesta = {
    respuesta_grupal_id: 31,
    pregunta_grupal_id: 12,
    equipo_grupal_id: 24,
    estudiante_id: modo === 'individual' ? 5 : null,
    texto: 'Respuesta anterior',
    version: 3,
    puntaje: '8.00',
    retroalimentacion: 'Comentario anterior',
  } as unknown as RespuestaGrupal;

  const consultaRespuesta = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getOne: jest
      .fn()
      .mockResolvedValueOnce(respuesta)
      .mockResolvedValueOnce({ ...respuesta, texto, version: 4 }),
  };
  let valoresActualizacion: Record<string, unknown> | undefined;
  const actualizacion = {
    update: jest.fn().mockReturnThis(),
    set: jest.fn((valores: Record<string, unknown>) => {
      valoresActualizacion = valores;
      return actualizacion;
    }),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const repoRespuestas = {
    createQueryBuilder: jest.fn((alias?: string) => (alias ? consultaRespuesta : actualizacion)),
  };
  const repoPreguntas = {
    findOne: jest.fn().mockResolvedValue({ ...preguntaBase, modo_respuesta: modo }),
  };
  const repoIntegrantes = {
    findOneBy: jest.fn().mockResolvedValue({ entregado_en: null }),
  };
  const dataSource = {
    getRepository: jest.fn((entidad: unknown) => {
      if (entidad === PreguntaGrupal) return repoPreguntas;
      if (entidad === EquipoIntegrante) return repoIntegrantes;
      if (entidad === RespuestaGrupal) return repoRespuestas;
      throw new Error('Repositorio inesperado');
    }),
  };
  const acceso = {
    evaluacionVisibleParaEstudiante: jest.fn().mockResolvedValue(evaluacion),
    equipoDelEstudiante: jest.fn().mockResolvedValue({
      equipo_grupal_id: 24,
      entregado_en: null,
    }),
    registrarActividad: jest.fn().mockResolvedValue(undefined),
  };
  const servicio = new EstudianteGrupalService(
    dataSource as unknown as DataSource,
    acceso as unknown as AccesoGrupalService,
    {} as AlmacenEntregas,
    {} as ExtractorTextoService,
    {} as EvaluacionGrupalService,
  );

  return {
    servicio,
    consultaRespuesta,
    actualizacion,
    get valoresActualizacion() {
      return valoresActualizacion;
    },
    respuesta,
  };
}

describe('EstudianteGrupalService.guardarRespuesta', () => {
  it('invalida el puntaje cuando cambia el texto', async () => {
    const contexto = prepararServicio('individual', 'Respuesta nueva');

    await contexto.servicio.guardarRespuesta(5, 8, 12, { texto: 'Respuesta nueva', version: 3 });

    expect(contexto.valoresActualizacion).toMatchObject({ texto: 'Respuesta nueva', puntaje: null });
  });

  function prepararConsultaEstudiante(
    modalidad: 'documento' | 'preguntas' | 'mixta',
    verOtrosEquipos: boolean,
  ) {
    const evaluacionConsulta = {
      ...evaluacion,
      modalidad,
      ver_otros_equipos: verOtrosEquipos,
      evaluacion_pares: false,
      ponderacion_grupal: modalidad === 'documento' ? 100 : 70,
      calificaciones_publicadas_en: null,
      guia_clave: null,
    } as EvaluacionGrupal;
    const evalQuery = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOneOrFail: jest.fn().mockResolvedValue({
        paralelo: { nombre_paralelo: 'Paralelo A', materia: { nombre: 'Ciencias' } },
      }),
    };
    const actividadQuery = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([
        { estudiante_id: 5, tipo: 'tarea_creada', detalle: 'Actividad de mi equipo', creada_en: new Date() },
      ]),
    };
    const otrosEquiposQuery = {
      innerJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([
        {
          equipo_grupal_id: 25,
          equipo: { nombre: 'Equipo B', entregado_en: new Date() },
          estudiante: { nombre_completo: 'Bruno', correo_institucional: 'privado@example.test' },
        },
      ]),
    };
    const repoIntegrantes = {
      findOneByOrFail: jest.fn().mockResolvedValue({ estudiante_id: 5, entregado_en: null }),
      createQueryBuilder: jest.fn().mockReturnValue(otrosEquiposQuery),
    };
    const repoTareas = {
      find: jest.fn().mockResolvedValue([
        { tarea_equipo_id: 1, titulo: 'Tarea propia', estado: 'pendiente' },
      ]),
    };
    const repoRespuestas = {
      find: jest.fn().mockResolvedValue([
        { ...preguntaBase, equipo_grupal_id: 24, estudiante_id: null, texto: 'Respuesta propia', version: 1 },
      ]),
    };
    const repoEntregas = {
      findOne: jest.fn().mockResolvedValue({
        nombre_archivo: 'propio.pdf',
        tamano_bytes: 10,
        entregado_en: new Date(),
        version: 1,
      }),
    };
    const repoValoraciones = { find: jest.fn().mockResolvedValue([]) };
    const repoCalificacionEquipo = { findOne: jest.fn().mockResolvedValue(null) };
    const repoCalificacionIndividual = { findOne: jest.fn().mockResolvedValue(null) };
    const repositorios = new Map<unknown, unknown>([
      [EvaluacionGrupal, { createQueryBuilder: jest.fn().mockReturnValue(evalQuery) }],
      [EquipoIntegrante, repoIntegrantes],
      [TareaEquipo, repoTareas],
      [ActividadEquipo, { createQueryBuilder: jest.fn().mockReturnValue(actividadQuery) }],
      [PreguntaGrupal, { find: jest.fn().mockResolvedValue([{ ...preguntaBase, modo_respuesta: 'colaborativa' }]) }],
      [RespuestaGrupal, repoRespuestas],
      [EntregaGrupal, repoEntregas],
      [ValoracionPar, repoValoraciones],
      [CalificacionEquipo, repoCalificacionEquipo],
      [CalificacionIndividual, repoCalificacionIndividual],
    ]);
    const dataSource = {
      getRepository: jest.fn((entidad: unknown) => repositorios.get(entidad)),
    };
    const acceso = {
      evaluacionVisibleParaEstudiante: jest.fn().mockResolvedValue(evaluacionConsulta),
      equipoDelEstudiante: jest.fn().mockResolvedValue({
        equipo_grupal_id: 24,
        nombre: 'Mi equipo',
        entregado_en: null,
        entregado_por_id: null,
      }),
      integrantesDelEquipo: jest.fn().mockResolvedValue([
        { estudiante_id: 5, nombre_completo: 'Ana', correo: 'ana@example.test' },
      ]),
    };
    const avisos = { listarAvisos: jest.fn().mockResolvedValue([]) };
    const servicio = new EstudianteGrupalService(
      dataSource as unknown as DataSource,
      acceso as unknown as AccesoGrupalService,
      {} as AlmacenEntregas,
      {} as ExtractorTextoService,
      avisos as unknown as EvaluacionGrupalService,
    );

    return {
      servicio,
      repoTareas,
      repoRespuestas,
      repoEntregas,
      repoValoraciones,
      repoCalificacionEquipo,
      repoCalificacionIndividual,
      repoIntegrantes,
      actividadQuery,
      otrosEquiposQuery,
    };
  }

  describe('EstudianteGrupalService.obtener · visibilidad de equipos', () => {
    it.each(['documento', 'preguntas', 'mixta'] as const)(
      'mantiene visible el equipo propio y oculta los demás con la opción desactivada (%s)',
      async (modalidad) => {
        const contexto = prepararConsultaEstudiante(modalidad, false);

        const resultado = await contexto.servicio.obtener(5, 8);

        expect(resultado.equipo).toMatchObject({
          nombre: 'Mi equipo',
          integrantes: [{ nombre_completo: 'Ana', soy_yo: true }],
        });
        expect(resultado.evaluacion.formato).toBe('trabajo');
        expect(resultado.otros_equipos).toEqual([]);
        expect(contexto.repoIntegrantes.createQueryBuilder).not.toHaveBeenCalled();
        expect(contexto.repoTareas.find).toHaveBeenCalledWith(
          expect.objectContaining({ where: { equipo_grupal_id: 24 } }),
        );
        expect(contexto.actividadQuery.where).toHaveBeenCalledWith(
          'a.equipo_grupal_id = :equipoId',
          { equipoId: 24 },
        );
        expect(contexto.repoRespuestas.find).toHaveBeenCalledWith({
          where: { equipo_grupal_id: 24 },
        });
        expect(contexto.repoEntregas.findOne).toHaveBeenCalledWith({
          where: { evaluacion_grupal_id: 8, equipo_grupal_id: 24 },
        });
        expect(contexto.repoValoraciones.find).toHaveBeenCalledWith({
          where: { evaluacion_grupal_id: 8, evaluador_id: 5 },
        });
        expect(contexto.repoCalificacionEquipo.findOne).toHaveBeenCalledWith({
          where: { evaluacion_grupal_id: 8, equipo_grupal_id: 24 },
        });
        expect(contexto.repoCalificacionIndividual.findOne).toHaveBeenCalledWith({
          where: { evaluacion_grupal_id: 8, estudiante_id: 5 },
        });
      },
    );

    it.each(['documento', 'preguntas', 'mixta'] as const)(
      'expone únicamente nombres de integrantes de otros equipos cuando se activa (%s)',
      async (modalidad) => {
        const contexto = prepararConsultaEstudiante(modalidad, true);

        const resultado = await contexto.servicio.obtener(5, 8);

        expect(resultado.otros_equipos).toEqual([
          { id: 25, nombre: 'Equipo B', integrantes: ['Bruno'] },
        ]);
        expect(JSON.stringify(resultado.otros_equipos)).not.toContain('privado@example.test');
        expect(JSON.stringify(resultado.otros_equipos)).not.toContain('entregado_en');
        expect(contexto.otrosEquiposQuery.where).toHaveBeenCalledWith(
          'ei.evaluacion_grupal_id = :evaluacionId',
          { evaluacionId: 8 },
        );
        expect(contexto.otrosEquiposQuery.andWhere).toHaveBeenCalledWith(
          'ei.equipo_grupal_id <> :equipoPropioId',
          { equipoPropioId: 24 },
        );
        expect(contexto.repoTareas.find).toHaveBeenCalledWith(
          expect.objectContaining({ where: { equipo_grupal_id: 24 } }),
        );
        expect(contexto.repoRespuestas.find).toHaveBeenCalledWith({
          where: { equipo_grupal_id: 24 },
        });
        expect(contexto.repoEntregas.findOne).toHaveBeenCalledWith({
          where: { evaluacion_grupal_id: 8, equipo_grupal_id: 24 },
        });
        expect(contexto.repoCalificacionEquipo.findOne).toHaveBeenCalledWith({
          where: { evaluacion_grupal_id: 8, equipo_grupal_id: 24 },
        });
      },
    );
  });

  it('invalida la retroalimentación cuando cambia el texto', async () => {
    const contexto = prepararServicio('individual', 'Respuesta nueva');

    await contexto.servicio.guardarRespuesta(5, 8, 12, { texto: 'Respuesta nueva', version: 3 });

    expect(contexto.valoresActualizacion).toMatchObject({ retroalimentacion: null });
  });

  it('conserva puntaje y retroalimentación si el texto guardado es idéntico', async () => {
    const contexto = prepararServicio('individual', contextoTexto);

    await contexto.servicio.guardarRespuesta(5, 8, 12, { texto: contextoTexto, version: 3 });

    expect(contexto.valoresActualizacion).not.toHaveProperty('puntaje');
    expect(contexto.valoresActualizacion).not.toHaveProperty('retroalimentacion');
    expect(contexto.valoresActualizacion).toMatchObject({
      version: expect.any(Function),
      actualizado_por_id: 5,
    });
  });

  describe('EstudianteGrupalService individual-only operations', () => {
    function prepararProyectoDocumento() {
      const evaluacionDocumento = {
        evaluacion_grupal_id: 8,
        modalidad: 'documento',
        estado: 'publicada',
        disponible_desde: null,
        disponible_hasta: null,
        evaluacion_pares: true,
      } as unknown as EvaluacionGrupal;
      const acceso = {
        evaluacionVisibleParaEstudiante: jest.fn().mockResolvedValue(evaluacionDocumento),
        equipoDelEstudiante: jest.fn().mockResolvedValue({
          equipo_grupal_id: 24,
          entregado_en: null,
        }),
      };
      const servicio = new EstudianteGrupalService(
        {} as DataSource,
        acceso as unknown as AccesoGrupalService,
        {} as AlmacenEntregas,
        {} as ExtractorTextoService,
        {} as EvaluacionGrupalService,
      );
      return { servicio };
    }

    it('no solicita ni guarda valoraciones entre compañeros en un proyecto de documento', async () => {
      const contexto = prepararProyectoDocumento();

      await expect(
        contexto.servicio.guardarValoraciones(5, 8, { valoraciones: [] }),
      ).rejects.toThrow('no requiere valoraciones entre compañeros');
    });

    it('no requiere una entrega individual para un proyecto de documento', async () => {
      const contexto = prepararProyectoDocumento();

      await expect(contexto.servicio.entregarParteIndividual(5, 8)).rejects.toThrow(
        'no requiere una entrega individual',
      );
    });
  });

  describe('EstudianteGrupalService.entregarTrabajo', () => {
    it('rechaza una segunda entrega final incluso si dos solicitudes compiten', async () => {
      const actualizacion = {
        update: jest.fn().mockReturnThis(),
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        execute: jest.fn().mockResolvedValue({ affected: 0 }),
      };
      const dataSource = {
        getRepository: jest.fn((entidad: unknown) => {
          if (entidad === EquipoGrupal) {
            return { createQueryBuilder: jest.fn().mockReturnValue(actualizacion) };
          }
          throw new Error('Repositorio inesperado');
        }),
      };
      const acceso = {
        evaluacionVisibleParaEstudiante: jest.fn().mockResolvedValue(evaluacion),
        equipoDelEstudiante: jest.fn().mockResolvedValue({
          equipo_grupal_id: 24,
          entregado_en: null,
        }),
      };
      const servicio = new EstudianteGrupalService(
        dataSource as unknown as DataSource,
        acceso as unknown as AccesoGrupalService,
        {} as AlmacenEntregas,
        {} as ExtractorTextoService,
        {} as EvaluacionGrupalService,
      );

      await expect(servicio.entregarTrabajo(5, 8)).rejects.toBeInstanceOf(ConflictException);
      expect(actualizacion.andWhere).toHaveBeenCalledWith('entregado_en IS NULL');
    });
  });

  describe('EstudianteGrupalService.subirEntrega', () => {
    it('reemplaza el registro de entrega del equipo en lugar de insertar una segunda entrega', async () => {
      const anterior = {
        entrega_grupal_id: 31,
        version: 1,
        clave_archivo: 'entregas/8/24-anterior.txt',
      } as EntregaGrupal;
      const repoEntregas = {
        findOne: jest.fn().mockResolvedValue(anterior),
        update: jest.fn().mockResolvedValue({ affected: 1 }),
        insert: jest.fn(),
      };
      const dataSource = {
        getRepository: jest.fn((entidad: unknown) => {
          if (entidad === EntregaGrupal) return repoEntregas;
          throw new Error('Repositorio inesperado');
        }),
      };
      const evaluacionDocumento = {
        ...evaluacion,
        modalidad: 'mixta',
      } as EvaluacionGrupal;
      const acceso = {
        evaluacionVisibleParaEstudiante: jest.fn().mockResolvedValue(evaluacionDocumento),
        equipoDelEstudiante: jest.fn().mockResolvedValue({
          equipo_grupal_id: 24,
          entregado_en: null,
        }),
        registrarActividad: jest.fn().mockResolvedValue(undefined),
      };
      const almacen = {
        generarClave: jest.fn().mockReturnValue('entregas/8/24-nueva.txt'),
        guardar: jest.fn().mockResolvedValue(undefined),
        eliminar: jest.fn().mockResolvedValue(undefined),
      };
      const extractor = { extraer: jest.fn().mockResolvedValue('Documento final') };
      const servicio = new EstudianteGrupalService(
        dataSource as unknown as DataSource,
        acceso as unknown as AccesoGrupalService,
        almacen as unknown as AlmacenEntregas,
        extractor as unknown as ExtractorTextoService,
        {} as EvaluacionGrupalService,
      );
      jest.spyOn(servicio, 'obtener').mockResolvedValue(null as never);

      await servicio.subirEntrega(5, 8, {
        originalname: 'trabajo.txt',
        mimetype: 'text/plain',
        size: 14,
        buffer: Buffer.from('Documento final', 'utf8'),
      });

      expect(repoEntregas.update).toHaveBeenCalledWith(
        { entrega_grupal_id: 31 },
        expect.objectContaining({ version: 2, entregado_por_id: 5 }),
      );
      expect(repoEntregas.insert).not.toHaveBeenCalled();
      expect(almacen.eliminar).toHaveBeenCalledWith(anterior.clave_archivo);
    });
  });

  it.each([
    { modo: 'individual' as const, filtro: 'r.estudiante_id = :dueno', dueno: 5 },
    { modo: 'colaborativa' as const, filtro: 'r.estudiante_id IS NULL', dueno: null },
  ])('limita la escritura al registro de respuesta propio ($modo)', async ({ modo, filtro, dueno }) => {
    const contexto = prepararServicio(modo, 'Respuesta nueva');

    await contexto.servicio.guardarRespuesta(5, 8, 12, { texto: 'Respuesta nueva', version: 3 });

    expect(contexto.consultaRespuesta.where).toHaveBeenCalledWith(
      'r.pregunta_grupal_id = :preguntaId',
      { preguntaId: 12 },
    );
    expect(contexto.consultaRespuesta.andWhere).toHaveBeenCalledWith(
      'r.equipo_grupal_id = :equipoId',
      { equipoId: 24 },
    );
    expect(contexto.consultaRespuesta.andWhere).toHaveBeenCalledWith(filtro, { dueno });
    expect(contexto.actualizacion.where).toHaveBeenCalledWith(
      'respuesta_grupal_id = :id',
      { id: contexto.respuesta.respuesta_grupal_id },
    );
    expect(contexto.actualizacion.andWhere).toHaveBeenCalledWith('version = :esperada', {
      esperada: 3,
    });
  });
});
