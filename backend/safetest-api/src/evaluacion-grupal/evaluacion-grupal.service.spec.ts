import { jest } from '@jest/globals';
import type { DataSource, EntityManager } from 'typeorm';

import { ExtractorTextoService } from '../materialacademico/extraccion/extractor-texto.service';
import { AccesoGrupalService } from './acceso-grupal.service';
import { AlmacenEntregas } from './almacen-entregas';
import type { CrearEvaluacionGrupalDto } from './dto/evaluacion-grupal.dto';
import { EvaluacionGrupalService } from './evaluacion-grupal.service';
import { AvisoEvaluacionGrupal } from './entity/aviso-evaluacion-grupal.entity';
import { CorreccionEvaluacionGrupal } from './entity/correccion-evaluacion-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { PreguntaGrupal } from './entity/pregunta-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { Inscripcion } from '../inscripcion/entity/inscripcion.entity';
import { Paralelo } from '../paralelo/entity/paralelo.entity';

function prepararServicio(modoActual: 'individual' | 'colaborativa', extra: Record<string, unknown> = {}) {
  const evaluacion = {
    evaluacion_grupal_id: 8,
    estado: 'publicada',
    modalidad: 'preguntas',
    modo_respuesta: 'colaborativa',
    ...extra,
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
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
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
    {} as never,
  );
  jest.spyOn(servicio, 'obtener').mockResolvedValue(null as never);

  return { servicio, insertarAviso, consultaRespuestas, repoRespuestas };
}

describe('EvaluacionGrupalService.guardarPreguntas', () => {
  it('registra la corrección y el aviso con el motivo cuando cambia una evaluación publicada', async () => {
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
      motivo_correccion: 'La pregunta debía responderse por separado',
    });

    expect(contexto.insertarAviso).toHaveBeenCalledWith(
      CorreccionEvaluacionGrupal,
      expect.objectContaining({
        evaluacion_grupal_id: 8,
        docente_id: 3,
        motivo: 'La pregunta debía responderse por separado',
      }),
    );
    expect(contexto.insertarAviso).toHaveBeenCalledWith(
      AvisoEvaluacionGrupal,
      expect.objectContaining({
        evaluacion_grupal_id: 8,
        mensaje: expect.stringContaining('Se modificaron las preguntas. Revisa tus respuestas.') as unknown as string,
      }),
    );
    expect(contexto.consultaRespuestas.getExists).toHaveBeenCalled();
  });

  it('rechaza cambiar una evaluación publicada sin motivo', async () => {
    const contexto = prepararServicio('colaborativa');

    await expect(
      contexto.servicio.guardarPreguntas(3, 8, {
        preguntas: [{ id: 12, enunciado: 'Otro enunciado', puntaje: 10, modo_respuesta: 'colaborativa' }],
        motivo_correccion: 'corto',
      }),
    ).rejects.toThrow(/motivo/);
    expect(contexto.insertarAviso).not.toHaveBeenCalled();
  });

  it('no permite corregir preguntas de una evaluación cerrada', async () => {
    const contexto = prepararServicio('colaborativa', { disponible_hasta: new Date('2020-01-01T00:00:00Z') });

    await expect(
      contexto.servicio.guardarPreguntas(3, 8, {
        preguntas: [{ id: 12, enunciado: 'Otro enunciado', puntaje: 10, modo_respuesta: 'colaborativa' }],
        motivo_correccion: 'Corrección de un error de redacción',
      }),
    ).rejects.toThrow(/cerrada/);
  });

  it('una fecha límite vacía no cuenta como evaluación cerrada', async () => {
    const contexto = prepararServicio('colaborativa', { disponible_hasta: null });

    await contexto.servicio.guardarPreguntas(3, 8, {
      preguntas: [{ id: 12, enunciado: 'Otro enunciado', puntaje: 10, modo_respuesta: 'colaborativa' }],
      motivo_correccion: 'Corrección de un error de redacción',
    });
    expect(contexto.insertarAviso).toHaveBeenCalledWith(CorreccionEvaluacionGrupal, expect.anything());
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

  it('borra respuestas, puntajes y retroalimentación cuando cambia el enunciado', async () => {
    const contexto = prepararServicio('colaborativa');

    await contexto.servicio.guardarPreguntas(3, 8, {
      preguntas: [{ id: 12, enunciado: 'Una pregunta nueva', puntaje: 10, modo_respuesta: 'colaborativa' }],
      motivo_correccion: 'Se corrigió el enunciado',
    });

    expect(contexto.repoRespuestas.update).toHaveBeenCalledWith(
      { pregunta_grupal_id: 12 },
      expect.objectContaining({
        texto: '',
        actualizado_por_id: null,
        puntaje: null,
        retroalimentacion: null,
        version: expect.any(Function),
      }),
    );
  });

  it('conserva el texto de la respuesta pero invalida su nota al cambiar el puntaje máximo', async () => {
    const contexto = prepararServicio('colaborativa');

    await contexto.servicio.guardarPreguntas(3, 8, {
      preguntas: [{ id: 12, enunciado: 'Explica tu respuesta', puntaje: 5, modo_respuesta: 'colaborativa' }],
      motivo_correccion: 'Se ajustó el puntaje máximo',
    });

    const actualizacion = contexto.repoRespuestas.update.mock.calls[0][1] as Record<string, unknown>;
    expect(actualizacion).toMatchObject({
      puntaje: null,
      retroalimentacion: null,
      version: expect.any(Function),
    });
    expect(actualizacion).not.toHaveProperty('texto');
  });

  it('elimina respuestas vacías al cambiar la modalidad de respuesta', async () => {
    const contexto = prepararServicio('colaborativa');

    await contexto.servicio.guardarPreguntas(3, 8, {
      preguntas: [{ id: 12, enunciado: 'Explica tu respuesta', puntaje: 10, modo_respuesta: 'individual' }],
      motivo_correccion: 'Se cambió el tipo de respuesta',
    });

    expect(contexto.repoRespuestas.delete).toHaveBeenCalledWith({ pregunta_grupal_id: 12 });
  });
});

function prepararPublicacion({
  modalidad = 'preguntas',
  instrucciones = 'Instrucciones generales',
  preguntas = 1,
  equipos = 1,
  integrantes = [{ estudiante_id: 1 }],
  estudiantes = [{ estudiante_id: 1 }],
  formato = 'trabajo',
  disponibleDesde = null,
  disponibleHasta = null,
}: {
  modalidad?: 'documento' | 'preguntas' | 'mixta';
  instrucciones?: string | null;
  preguntas?: number;
  equipos?: number;
  integrantes?: { estudiante_id: number }[];
  estudiantes?: { estudiante_id: number }[];
  formato?: 'trabajo' | 'presencial';
  disponibleDesde?: Date | null;
  disponibleHasta?: Date | null;
} = {}) {
  const evaluacion = {
    evaluacion_grupal_id: 8,
    paralelo_id: 4,
    estado: 'borrador',
    modalidad,
    formato,
    instrucciones,
    guia_clave: null,
    rubrica: null,
    disponible_desde: disponibleDesde,
    disponible_hasta: disponibleHasta,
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
  const presencial = {
    problemas: jest.fn().mockResolvedValue([]),
    publicar: jest.fn(),
  };
  const servicio = new EvaluacionGrupalService(
    dataSource as unknown as DataSource,
    acceso as unknown as AccesoGrupalService,
    {} as AlmacenEntregas,
    {} as ExtractorTextoService,
    presencial as never,
  );
  jest.spyOn(servicio, 'obtener').mockResolvedValue(null as never);

  return { servicio, repoEvaluaciones, dataSource, presencial };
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

  it('requiere una hora de cierre para publicar un examen presencial', async () => {
    const contexto = prepararPublicacion({
      formato: 'presencial',
      disponibleDesde: new Date('2099-01-01T10:00:00.000Z'),
    });

    await expect(contexto.servicio.publicar(3, 8)).rejects.toMatchObject({
      response: expect.objectContaining({
        problemas: expect.arrayContaining(['Define la fecha y hora de cierre del examen.']),
      }),
    });
    expect(contexto.presencial.publicar).not.toHaveBeenCalled();
  });

  it('requiere una hora de inicio para publicar un examen presencial', async () => {
    const contexto = prepararPublicacion({
      formato: 'presencial',
      disponibleHasta: new Date('2099-01-01T11:00:00.000Z'),
    });

    await expect(contexto.servicio.publicar(3, 8)).rejects.toMatchObject({
      response: expect.objectContaining({
        problemas: expect.arrayContaining(['Define la fecha y hora de inicio del examen.']),
      }),
    });
    expect(contexto.presencial.publicar).not.toHaveBeenCalled();
  });

  it('rechaza un cierre anterior o igual al inicio del examen presencial', async () => {
    const contexto = prepararPublicacion({
      formato: 'presencial',
      disponibleDesde: new Date('2099-01-01T11:00:00.000Z'),
      disponibleHasta: new Date('2099-01-01T11:00:00.000Z'),
    });

    await expect(contexto.servicio.publicar(3, 8)).rejects.toMatchObject({
      response: expect.objectContaining({
        problemas: expect.arrayContaining([
          'La fecha y hora de cierre debe ser posterior al inicio.',
        ]),
      }),
    });
    expect(contexto.presencial.publicar).not.toHaveBeenCalled();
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
      {} as never,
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

describe('EvaluacionGrupalService.actualizar en evaluaciones publicadas', () => {
  function preparar(extra: Record<string, unknown> = {}) {
    const evaluacion = {
      evaluacion_grupal_id: 8,
      estado: 'publicada',
      titulo: 'Proyecto',
      descripcion: null,
      instrucciones: 'Instrucciones',
      rubrica: null,
      modalidad: 'mixta',
      modo_respuesta: 'colaborativa',
      integrantes_por_equipo: 3,
      ver_otros_equipos: false,
      equipos_bloqueados: false,
      evaluacion_pares: true,
      ponderacion_grupal: 70,
      disponible_desde: null,
      disponible_hasta: null,
      ...extra,
    } as unknown as EvaluacionGrupal;
    const actualizar = jest.fn().mockResolvedValue({ affected: 1 });
    const insertar = jest.fn().mockResolvedValue(undefined);
    const repositorioEvaluaciones = { update: actualizar };
    const manager = {
      getRepository: jest.fn((entidad: unknown) => {
        if (entidad === EvaluacionGrupal) return repositorioEvaluaciones;
        throw new Error('Repositorio inesperado');
      }),
      insert: insertar,
    };
    const transaction = jest.fn(
      (operacion: (manager: EntityManager) => Promise<unknown>) =>
        operacion(manager as unknown as EntityManager),
    );
    const almacen = {
      eliminar: jest.fn().mockResolvedValue(undefined),
      generarClaveGuia: jest.fn().mockReturnValue('guias/8/guia-00000000-0000-4000-8000-000000000001.txt'),
      guardar: jest.fn().mockResolvedValue(undefined),
    };
    const extractor = { extraer: jest.fn().mockResolvedValue('Texto extraído') };
    const dataSource = {
      transaction,
    };
    const acceso = { evaluacionDelDocente: jest.fn().mockResolvedValue(evaluacion) };
    const servicio = new EvaluacionGrupalService(
      dataSource as unknown as DataSource,
      acceso as unknown as AccesoGrupalService,
      almacen as unknown as AlmacenEntregas,
      extractor as unknown as ExtractorTextoService,
      {} as never,
    );
    jest.spyOn(servicio, 'obtener').mockResolvedValue(null as never);
    jest.spyOn(servicio as unknown as { tieneTrabajo: () => Promise<boolean> }, 'tieneTrabajo').mockResolvedValue(false);
    return { servicio, actualizar, insertar, transaction, almacen };
  }

  it('exige motivo para corregir la configuración académica', async () => {
    const { servicio, actualizar } = preparar();
    await expect(servicio.actualizar(3, 8, { titulo: 'Proyecto corregido' })).rejects.toThrow(/motivo/);
    expect(actualizar).not.toHaveBeenCalled();
  });

  it('con motivo guarda, registra la corrección y avisa a los estudiantes', async () => {
    const { servicio, actualizar, insertar } = preparar();
    await servicio.actualizar(3, 8, { titulo: 'Proyecto corregido', motivo_correccion: 'Había un error de ortografía en el título' });
    expect(actualizar).toHaveBeenCalled();
    expect(insertar).toHaveBeenCalledWith(CorreccionEvaluacionGrupal, expect.objectContaining({ motivo: 'Había un error de ortografía en el título' }));
    expect(insertar).toHaveBeenCalledWith(AvisoEvaluacionGrupal, expect.anything());
  });

  it('bloquear equipos es gestión de equipos y no pide motivo', async () => {
    const { servicio, actualizar, insertar } = preparar();
    await servicio.actualizar(3, 8, { equipos_bloqueados: true });
    expect(actualizar).toHaveBeenCalled();
    expect(insertar).not.toHaveBeenCalled();
  });

  it('guarda y registra el cambio de visibilidad de otros equipos', async () => {
    const { servicio, actualizar, insertar } = preparar();

    await servicio.actualizar(3, 8, {
      ver_otros_equipos: true,
      motivo_correccion: 'Se habilita compartir la composición de los equipos',
    });

    expect(actualizar).toHaveBeenCalledWith(
      { evaluacion_grupal_id: 8 },
      expect.objectContaining({ ver_otros_equipos: true }),
    );
    expect(insertar).toHaveBeenCalledWith(
      AvisoEvaluacionGrupal,
      expect.objectContaining({
        mensaje: expect.stringContaining('Ahora podrás ver la composición de los demás equipos.'),
      }),
    );
  });

  it('en una evaluación cerrada solo se puede ampliar la fecha límite', async () => {
    const { servicio } = preparar({ disponible_hasta: new Date('2020-01-01T00:00:00Z') });
    await expect(servicio.actualizar(3, 8, { titulo: 'Otro', motivo_correccion: 'Intento de cambio de título' })).rejects.toThrow(/cerrada/);
  });

  it('ampliar la fecha límite a una fecha futura es posible con motivo', async () => {
    const { servicio, insertar, transaction } = preparar({ disponible_hasta: new Date('2020-01-01T00:00:00Z') });
    await servicio.actualizar(3, 8, { disponible_hasta: '2099-01-01T00:00:00.000Z', motivo_correccion: 'Se amplía el plazo por un feriado' });
    expect(insertar).toHaveBeenCalledWith(CorreccionEvaluacionGrupal, expect.anything());
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('no permite cambiar la fecha de inicio de una evaluación cerrada', async () => {
    const { servicio, actualizar } = preparar({ disponible_hasta: new Date('2020-01-01T00:00:00Z') });
    await expect(
      servicio.actualizar(3, 8, {
        disponible_desde: '2019-12-31T00:00:00.000Z',
        motivo_correccion: 'Se intenta mover el inicio',
      }),
    ).rejects.toThrow(/solo puedes ampliar la fecha límite/);
    expect(actualizar).not.toHaveBeenCalled();
  });

  it.each([
    ['acortarla', '2020-06-01T00:00:00.000Z'],
    ['quitarla', null],
    ['extenderla sin reabrir', '2021-01-01T00:00:00.000Z'],
  ])('no permite %s en una evaluación cerrada', async (_caso, disponible_hasta) => {
    const { servicio, actualizar } = preparar({ disponible_hasta: new Date('2020-01-01T00:00:00Z') });
    await expect(
      servicio.actualizar(3, 8, {
        disponible_hasta,
        motivo_correccion: 'Se intenta modificar el plazo',
      }),
    ).rejects.toThrow(/solo puedes ampliar la fecha límite/);
    expect(actualizar).not.toHaveBeenCalled();
  });

  it('registra la corrección de configuración dentro de la misma transacción del cambio', async () => {
    const { servicio, actualizar, insertar, transaction } = preparar();

    await servicio.actualizar(3, 8, {
      titulo: 'Proyecto corregido',
      motivo_correccion: 'Había un error de ortografía en el título',
    });

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(actualizar).toHaveBeenCalledWith({ evaluacion_grupal_id: 8 }, expect.objectContaining({ titulo: 'Proyecto corregido' }));
    expect(insertar).toHaveBeenCalledWith(AvisoEvaluacionGrupal, expect.anything());
  });

  it('propaga el fallo del registro de corrección desde la transacción', async () => {
    const { servicio, actualizar, insertar, transaction } = preparar();
    insertar.mockRejectedValue(new Error('Error guardando corrección'));

    await expect(
      servicio.actualizar(3, 8, {
        titulo: 'Proyecto corregido',
        motivo_correccion: 'Había un error de ortografía en el título',
      }),
    ).rejects.toThrow('Error guardando corrección');
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(actualizar).toHaveBeenCalled();
  });

  it('actualiza la guía y registra corrección y aviso en una transacción', async () => {
    const { servicio, actualizar, insertar, transaction, almacen } = preparar({
      guia_clave: 'guias/8/guia-00000000-0000-4000-8000-000000000002.txt',
      guia_nombre: 'guia-anterior.txt',
    });

    await servicio.subirGuia(
      3,
      8,
      { originalname: 'guia.txt', mimetype: 'text/plain', buffer: Buffer.from('Nueva guía') },
      'Revisa la guía',
      'La anterior tenía instrucciones incorrectas',
    );

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(actualizar).toHaveBeenCalledWith(
      { evaluacion_grupal_id: 8 },
      expect.objectContaining({ guia_nombre: 'guia.txt', guia_texto: 'Texto extraído' }),
    );
    expect(insertar).toHaveBeenCalledWith(AvisoEvaluacionGrupal, expect.anything());
    expect(almacen.eliminar).toHaveBeenCalledWith('guias/8/guia-00000000-0000-4000-8000-000000000002.txt');
  });

  it('elimina el nuevo archivo si falla la transacción al registrar la corrección', async () => {
    const { servicio, insertar, almacen } = preparar();
    insertar.mockRejectedValue(new Error('Error guardando corrección'));

    await expect(
      servicio.subirGuia(
        3,
        8,
        { originalname: 'guia.txt', mimetype: 'text/plain', buffer: Buffer.from('Nueva guía') },
        undefined,
        'Se corrige la guía',
      ),
    ).rejects.toThrow('Error guardando corrección');

    expect(almacen.eliminar).toHaveBeenCalledWith('guias/8/guia-00000000-0000-4000-8000-000000000001.txt');
  });

  it('quita la guía y registra corrección y aviso en una transacción', async () => {
    const { servicio, actualizar, insertar, transaction, almacen } = preparar({
      guia_clave: 'guias/8/guia-00000000-0000-4000-8000-000000000002.txt',
      guia_nombre: 'guia-anterior.txt',
    });

    await servicio.quitarGuia(3, 8, 'Revisa el cambio', 'Se adjuntó una guía nueva');

    expect(transaction).toHaveBeenCalledTimes(1);
    expect(actualizar).toHaveBeenCalledWith(
      { evaluacion_grupal_id: 8 },
      { guia_nombre: null, guia_clave: null, guia_mime: null, guia_tamano: null, guia_texto: null },
    );
    expect(insertar).toHaveBeenCalledWith(AvisoEvaluacionGrupal, expect.anything());
    expect(almacen.eliminar).toHaveBeenCalledWith('guias/8/guia-00000000-0000-4000-8000-000000000002.txt');
  });
});
