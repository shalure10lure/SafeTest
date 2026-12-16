import { jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import type { GuardarRespuestaEstudianteDto } from './dto/guardar-respuesta-estudiante.dto';

class AsignacionPregunta {}
class Examen {}
class ExamenPregunta {}
class ExamenPoolSnapshot {}
class ExamenPoolSnapshotPregunta {}
class ExamenPoolSnapshotTema {}
class ExamenTema {}
class FormulaElegida {}
class Inciso {}
class Inscripcion {}
class ModeloFormula {}
class Opcion {}
class OpcionMarcada {}
class ParaleloExamen {}
class Pregunta {}
class PreguntaModelo {}
class RespuestaInciso {}
class RespuestaModelo {}
class Rendicion {}

let RendicionService: typeof import('./rendicion.service').RendicionService;

beforeAll(async () => {
  jest.unstable_mockModule(
    '../asignacionpregunta/entity/asignacionpregunta.entity',
    () => ({ AsignacionPregunta }),
  );
  jest.unstable_mockModule('../examen/entity/examen.entity', () => ({
    Examen,
  }));
  jest.unstable_mockModule('../examen/examen-acceso.service', () => ({
    ExamenAccesoService: class ExamenAccesoService {},
  }));
  jest.unstable_mockModule(
    '../examenpregunta/entity/examenpregunta.entity',
    () => ({ ExamenPregunta }),
  );
  jest.unstable_mockModule(
    '../formulaelegida/entity/formulaelegida.entity',
    () => ({ FormulaElegida }),
  );
  jest.unstable_mockModule('../examentema/entity/examentema.entity', () => ({
    ExamenTema,
  }));
  jest.unstable_mockModule('../inciso/entity/inciso.entity', () => ({
    Inciso,
  }));
  jest.unstable_mockModule(
    '../modeloformula/entity/modeloformula.entity',
    () => ({
      ModeloFormula,
    }),
  );
  jest.unstable_mockModule('../opcion/entity/opcion.entity', () => ({
    Opcion,
  }));
  jest.unstable_mockModule(
    '../opcionmarcada/entity/opcionmarcada.entity',
    () => ({ OpcionMarcada }),
  );
  jest.unstable_mockModule('../inscripcion/entity/inscripcion.entity', () => ({
    Inscripcion,
  }));
  jest.unstable_mockModule(
    '../paraleloexamen/entity/paraleloexamen.entity',
    () => ({ ParaleloExamen }),
  );
  jest.unstable_mockModule('../pregunta/entity/pregunta.entity', () => ({
    Pregunta,
  }));
  jest.unstable_mockModule(
    '../preguntamodelo/entity/preguntamodelo.entity',
    () => ({ PreguntaModelo }),
  );
  jest.unstable_mockModule(
    '../respuestainciso/entity/respuestainciso.entity',
    () => ({ RespuestaInciso }),
  );
  jest.unstable_mockModule(
    '../respuestamodelo/entity/respuestamodelo.entity',
    () => ({ RespuestaModelo }),
  );
  jest.unstable_mockModule('./entity/rendicion.entity', () => ({ Rendicion }));
  jest.unstable_mockModule(
    '../examenpoolsnapshot/entity/examen-pool-snapshot.entity',
    () => ({ ExamenPoolSnapshot }),
  );
  jest.unstable_mockModule(
    '../examenpoolsnapshot/entity/examen-pool-snapshot-pregunta.entity',
    () => ({ ExamenPoolSnapshotPregunta }),
  );
  jest.unstable_mockModule(
    '../examenpoolsnapshot/entity/examen-pool-snapshot-tema.entity',
    () => ({ ExamenPoolSnapshotTema }),
  );
  jest.unstable_mockModule(
    '../reglacorreccion/correccion-rendicion.service',
    () => ({
      CorreccionRendicionService: class CorreccionRendicionService {},
    }),
  );

  ({ RendicionService } = await import('./rendicion.service'));
});

/**
 * Las entidades solo se usan como tokens de repositorio. Se trabaja con
 * repositorios simulados; no se toca ninguna base de datos.
 */

function valoresDeIn(criterio: unknown): number[] {
  if (typeof criterio !== 'object' || criterio === null) return [];

  const valor = (criterio as { _value?: unknown })._value;
  return Array.isArray(valor)
    ? valor.filter((elemento): elemento is number => typeof elemento === 'number')
    : [];
}

function prepararServicio({
  examen = {
    duracion_min: null,
    disponible_hasta: null,
    al_terminar_tiempo: 'enviar_automatico',
  },
  modoSeleccion,
  paraleloRelacionado = 1,
  inscripcion = 1,
  preguntasManual = [{ pregunta_id: 21, orden: 1 }],
  snapshot = null,
  temasSnapshot = [],
  preguntasSnapshot = [],
  rendicionActiva = {
    estudiante_id: 9,
    examen_id: 5,
    paralelo_id: 7,
    estado: 'en_curso',
    fecha_inicio: new Date('2026-11-08T14:00:00.000Z'),
    // HU-43: sin esta marca el servicio considera la rendición bloqueada.
    bloqueada_seguridad_en: null,
  },
  asignacionesRendicion = [{ pregunta_id: 21, orden: 1 }],
  filasPreguntas = [
    {
      pregunta_id: 21,
      enunciado: 'Enunciado seguro',
      letra: 'a',
      enunciado_inciso: 'Inciso seguro',
      tipo_respuesta: 'opcion_unica',
      nro_opcion: 1,
      texto_opcion: 'Alternativa',
    },
  ],
  respuestas = [],
  opcionesMarcadas = [],
  inciso = {
    pregunta_id: 21,
    letra: 'a',
    tipo_respuesta: 'opcion_unica',
  },
  incisos = inciso ? [inciso] : [],
  opcionesDisponibles = [{ nro_opcion: 1, texto_opcion: 'Alternativa' }],
  preguntaModeloDisponible = {
    pregunta_id: 21,
    modelo_id: 3,
    modelo: {
      modelo_id: 3,
      variables: {},
      activo: true,
    },
  },
  formulasPermitidas = [{ formula_id: 101 }, { formula_id: 102 }],
  preguntaModelosRendicion = [
    {
      pregunta_id: 21,
      modelo_id: 3,
      modelo: {
        modelo_id: 3,
        nombre: 'Modelo de prueba',
        descripcion: null,
        variables: {},
        activo: true,
      },
    },
  ],
  formulasDisponiblesPorModelo = [
    {
      modelo_id: 3,
      formula_id: 101,
      formula: { formula_id: 101, expresion: 'x + 1' },
    },
    {
      modelo_id: 3,
      formula_id: 102,
      formula: { formula_id: 102, expresion: 'x + 2' },
    },
  ],
  respuestasModelo = [],
  formulasElegidas = [],
}: {
  examen?: Record<string, unknown> | null;
  modoSeleccion?: 'manual' | 'aleatorio';
  paraleloRelacionado?: number;
  inscripcion?: number;
  preguntasManual?: { pregunta_id: number; orden: number }[];
  snapshot?: Record<string, unknown> | null;
  temasSnapshot?: {
    examen_id: number;
    tema_id: number;
    cantidad_seleccionada: number;
    cantidad_candidatas: number;
  }[];
  preguntasSnapshot?: {
    examen_id: number;
    tema_id: number;
    pregunta_id: number;
  }[];
  rendicionActiva?: Record<string, unknown> | null;
  asignacionesRendicion?: { pregunta_id: number; orden: number }[];
  filasPreguntas?: Record<string, unknown>[];
  respuestas?: Record<string, unknown>[];
  opcionesMarcadas?: Record<string, unknown>[];
  inciso?: Record<string, unknown> | null;
  incisos?: Record<string, unknown>[];
  opcionesDisponibles?: Record<string, unknown>[];
  preguntaModeloDisponible?: Record<string, unknown> | null;
  formulasPermitidas?: { formula_id: number }[];
  preguntaModelosRendicion?: Record<string, unknown>[];
  formulasDisponiblesPorModelo?: Record<string, unknown>[];
  respuestasModelo?: Record<string, unknown>[];
  formulasElegidas?: Record<string, unknown>[];
} = {}) {
  const builder = {
    insert: jest.fn(),
    values: jest.fn(),
    orIgnore: jest.fn(),
    returning: jest.fn(),
    execute: jest.fn(),
  };
  builder.insert.mockReturnValue(builder);
  builder.values.mockReturnValue(builder);
  builder.orIgnore.mockReturnValue(builder);
  builder.returning.mockReturnValue(builder);
  builder.execute.mockResolvedValue({ raw: [{ estudiante_id: 9 }] });

  const rendicionRepository = {
    findOne: jest.fn().mockResolvedValue(rendicionActiva),
    save: jest.fn().mockResolvedValue(undefined),
    createQueryBuilder: jest.fn().mockReturnValue(builder),
  };
  const examenRepository = {
    findOne: jest.fn().mockResolvedValue(examen),
  };
  const asignacionRepository = {
    insert: jest.fn(),
    find: jest.fn().mockResolvedValue(asignacionesRendicion),
    findOne: jest.fn().mockResolvedValue({ pregunta_id: 21 }),
  };
  const examenPreguntaRepository = {
    find: jest.fn().mockResolvedValue(preguntasManual),
  };
  const examenTemaRepository = {
    find: jest.fn().mockResolvedValue([]),
  };
  const snapshotRepository = {
    findOne: jest.fn().mockResolvedValue(snapshot),
  };
  const snapshotTemaRepository = {
    find: jest.fn().mockResolvedValue(temasSnapshot),
  };
  const snapshotPreguntaRepository = {
    find: jest.fn().mockResolvedValue(preguntasSnapshot),
  };
  const paraleloExamenRepository = {
    count: jest.fn().mockResolvedValue(paraleloRelacionado),
  };
  const inscripcionRepository = {
    count: jest.fn().mockResolvedValue(inscripcion),
  };
  const preguntaQueryBuilder = {
    innerJoin: jest.fn(),
    leftJoin: jest.fn(),
    select: jest.fn(),
    addSelect: jest.fn(),
    where: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    getRawMany: jest.fn().mockResolvedValue(filasPreguntas),
  };
  for (const metodo of [
    'innerJoin',
    'leftJoin',
    'select',
    'addSelect',
    'where',
    'orderBy',
    'addOrderBy',
  ] as const) {
    preguntaQueryBuilder[metodo].mockReturnValue(preguntaQueryBuilder);
  }
  const preguntaRepository = {
    find: jest.fn().mockResolvedValue([]),
    createQueryBuilder: jest.fn().mockReturnValue(preguntaQueryBuilder),
  };
  const respuestasGuardadas = [...respuestas];
  const respuestaRepository = {
    find: jest.fn().mockImplementation(async () => respuestasGuardadas),
    findOne: jest.fn().mockImplementation(async ({ where }) =>
      respuestasGuardadas.find(
        (existente) =>
          existente.estudiante_id === where.estudiante_id &&
          existente.examen_id === where.examen_id &&
          existente.pregunta_id === where.pregunta_id &&
          existente.letra === where.letra,
      ) ?? null,
    ),
    upsert: jest
      .fn()
      .mockImplementation(async (respuesta: Record<string, unknown>) => {
        const indice = respuestasGuardadas.findIndex(
          (existente) =>
            existente.estudiante_id === respuesta.estudiante_id &&
            existente.examen_id === respuesta.examen_id &&
            existente.pregunta_id === respuesta.pregunta_id &&
            existente.letra === respuesta.letra,
        );
        if (indice === -1) respuestasGuardadas.push(respuesta);
        else respuestasGuardadas[indice] = respuesta;
        return {};
      }),
    insert: jest.fn().mockImplementation(async (respuesta) => {
      respuestasGuardadas.push(respuesta);
      return {};
    }),
  };
  const opcionesMarcadasGuardadas = [...opcionesMarcadas];
  const opcionMarcadaRepository = {
    find: jest.fn().mockImplementation(async () => opcionesMarcadasGuardadas),
    delete: jest.fn().mockImplementation(async (clave) => {
      for (
        let indice = opcionesMarcadasGuardadas.length - 1;
        indice >= 0;
        indice--
      ) {
        const opcion = opcionesMarcadasGuardadas[indice];
        if (
          opcion.estudiante_id === clave.estudiante_id &&
          opcion.examen_id === clave.examen_id &&
          opcion.pregunta_id === clave.pregunta_id &&
          opcion.letra === clave.letra
        ) {
          opcionesMarcadasGuardadas.splice(indice, 1);
        }
      }
      return { affected: 0 };
    }),
    insert: jest.fn().mockImplementation(async (nuevasOpciones) => {
      opcionesMarcadasGuardadas.push(...nuevasOpciones);
      return {};
    }),
  };
  const incisoRepository = {
    findOne: jest
      .fn()
      .mockImplementation(
        async ({ where }) =>
          incisos.find(
            (item) =>
              item.pregunta_id === where.pregunta_id &&
              item.letra === where.letra,
          ) ?? null,
      ),
    find: jest.fn().mockResolvedValue(incisos),
  };
  const opcionRepository = {
    find: jest.fn().mockResolvedValue(opcionesDisponibles),
  };
  const preguntaModeloRepository = {
    findOne: jest.fn().mockResolvedValue(preguntaModeloDisponible),
    find: jest.fn().mockImplementation(async ({ where }) => {
      const preguntaIds =
        typeof where.pregunta_id === 'number'
          ? [where.pregunta_id]
          : valoresDeIn(where.pregunta_id);
      return preguntaModelosRendicion.filter((asociacion) => {
        const modelo = asociacion.modelo as
          | { activo?: boolean }
          | undefined;
        return (
          preguntaIds.includes(asociacion.pregunta_id as number) &&
          (where.modelo?.activo !== true || modelo?.activo === true)
        );
      });
    }),
  };
  const modeloFormulaRepository = {
    find: jest.fn().mockImplementation(async ({ where }) => {
      if (typeof where.modelo_id === 'number') {
        const formulaIds = valoresDeIn(where.formula_id);
        return formulasPermitidas.filter(
          (formula) =>
            formulaIds.includes(formula.formula_id) &&
            where.modelo_id === preguntaModeloDisponible?.modelo_id,
        );
      }

      const modeloIds = valoresDeIn(where.modelo_id);
      return formulasDisponiblesPorModelo.filter((asociacion) =>
        modeloIds.includes(asociacion.modelo_id as number),
      );
    }),
  };
  const respuestasModeloGuardadas = [...respuestasModelo];
  const respuestaModeloRepository = {
    find: jest.fn().mockImplementation(async ({ where }) => {
      const preguntaIds =
        typeof where.pregunta_id === 'number'
          ? [where.pregunta_id]
          : valoresDeIn(where.pregunta_id);
      return respuestasModeloGuardadas.filter(
        (respuesta) =>
          respuesta.estudiante_id === where.estudiante_id &&
          respuesta.examen_id === where.examen_id &&
          preguntaIds.includes(respuesta.pregunta_id as number),
      );
    }),
    save: jest.fn().mockImplementation(async (respuesta) => {
      const indice = respuestasModeloGuardadas.findIndex(
        (existente) =>
          existente.estudiante_id === respuesta.estudiante_id &&
          existente.examen_id === respuesta.examen_id &&
          existente.pregunta_id === respuesta.pregunta_id &&
          existente.letra === respuesta.letra,
      );
      if (indice === -1) respuestasModeloGuardadas.push(respuesta);
      else respuestasModeloGuardadas[indice] = respuesta;
      return respuesta;
    }),
  };
  const formulasElegidasGuardadas = [...formulasElegidas];
  const formulaElegidaRepository = {
    find: jest.fn().mockImplementation(async ({ where }) => {
      const preguntaIds =
        typeof where.pregunta_id === 'number'
          ? [where.pregunta_id]
          : valoresDeIn(where.pregunta_id);
      return formulasElegidasGuardadas.filter(
        (formula) =>
          formula.estudiante_id === where.estudiante_id &&
          formula.examen_id === where.examen_id &&
          preguntaIds.includes(formula.pregunta_id as number),
      );
    }),
    delete: jest.fn().mockImplementation(async (clave) => {
      for (
        let indice = formulasElegidasGuardadas.length - 1;
        indice >= 0;
        indice--
      ) {
        const formula = formulasElegidasGuardadas[indice];
        if (
          formula.estudiante_id === clave.estudiante_id &&
          formula.examen_id === clave.examen_id &&
          formula.pregunta_id === clave.pregunta_id &&
          formula.letra === clave.letra
        ) {
          formulasElegidasGuardadas.splice(indice, 1);
        }
      }
      return { affected: 0 };
    }),
    insert: jest.fn().mockImplementation(async (nuevasFormulas) => {
      formulasElegidasGuardadas.push(...nuevasFormulas);
      return {};
    }),
  };
  const repositorios = new Map([
    [Rendicion, rendicionRepository],
    [Examen, examenRepository],
    [AsignacionPregunta, asignacionRepository],
    [ExamenPregunta, examenPreguntaRepository],
    [ExamenTema, examenTemaRepository],
    [ExamenPoolSnapshot, snapshotRepository],
    [ExamenPoolSnapshotTema, snapshotTemaRepository],
    [ExamenPoolSnapshotPregunta, snapshotPreguntaRepository],
    [ParaleloExamen, paraleloExamenRepository],
    [Inscripcion, inscripcionRepository],
    [Pregunta, preguntaRepository],
    [RespuestaInciso, respuestaRepository],
    [FormulaElegida, formulaElegidaRepository],
    [ModeloFormula, modeloFormulaRepository],
    [PreguntaModelo, preguntaModeloRepository],
    [RespuestaModelo, respuestaModeloRepository],
    [OpcionMarcada, opcionMarcadaRepository],
    [Inciso, incisoRepository],
    [Opcion, opcionRepository],
  ]);
  const manager = {
    getRepository: jest.fn((entidad: unknown) => repositorios.get(entidad)),
  };
  const dataSource = {
    transaction: jest.fn(
      async (ejecutar: (manager: EntityManager) => Promise<unknown>) =>
        ejecutar(manager as unknown as EntityManager),
    ),
  };
  const examenAccesoService = {
    obtenerExamenParaRendicion: jest.fn().mockResolvedValue({
      modo_asignacion: 'estudiantes',
      modo_seleccion: modoSeleccion ?? 'manual',
      orden_preguntas: 'definido',
    }),
  };
  const correccionRendicionService = {
    corregirRendicion: jest.fn().mockResolvedValue({
      respuestasAutomaticas: 0,
      pendientesRevision: 0,
      notaFinal: null,
      completa: false,
    }),
  };
  const monitoreo = {
    notificarCambio: jest.fn(),
  };


  const service = new RendicionService(
    dataSource as unknown as DataSource,
    examenAccesoService as never,
    correccionRendicionService as never,
    monitoreo as never,
  );

  return {
    service,
    dataSource,
    examenAccesoService,
    correccionRendicionService,
    manager,
    builder,
    rendicionRepository,
    examenRepository,
    asignacionRepository,
    examenPreguntaRepository,
    examenTemaRepository,
    snapshotRepository,
    snapshotTemaRepository,
    snapshotPreguntaRepository,
    paraleloExamenRepository,
    inscripcionRepository,
    preguntaRepository,
    preguntaQueryBuilder,
    respuestaRepository,
    respuestasGuardadas,
    respuestaModeloRepository,
    preguntaModeloRepository,
    modeloFormulaRepository,
    formulaElegidaRepository,
    formulasElegidasGuardadas,
    opcionMarcadaRepository,
    opcionesMarcadasGuardadas,
    incisoRepository,
    opcionRepository,
  };
}

const RENDICION_NUEVA = {
  estudiante_id: 9,
  examen_id: 5,
  paralelo_id: 7,
  estado: 'en_curso',
  fecha_inicio: new Date('2026-11-08T14:00:00.000Z'),
  // HU-43: una rendición normal no está bloqueada por seguridad.
  bloqueada_seguridad_en: null,
};

/**
 * iniciarORecuperar lee la rendición tres veces (HU-17):
 * 1) finalizarSiVencida, 2) lectura con bloqueo, 3) lectura tras el INSERT.
 */
function secuenciaIniciar(
  montaje: ReturnType<typeof prepararServicio>,
  existente: Record<string, unknown> | null,
  creada: Record<string, unknown> | null = RENDICION_NUEVA,
) {
  montaje.rendicionRepository.findOne.mockReset();
  montaje.rendicionRepository.findOne
    .mockResolvedValueOnce(existente)
    .mockResolvedValueOnce(existente)
    .mockResolvedValueOnce(creada);
}

describe('RendicionService.iniciarORecuperar', () => {
  it('inicia un intento asignado y devuelve solo el contexto de preguntas', async () => {
    const montaje = prepararServicio();
    secuenciaIniciar(montaje, null);

    const resultado = await montaje.service.iniciarORecuperar(5, 9, {
      paralelo_id: 7,
    });

    expect(
      montaje.examenAccesoService.obtenerExamenParaRendicion,
    ).toHaveBeenCalledWith(5, 9);
    expect(montaje.builder.values).toHaveBeenCalledWith(
      expect.objectContaining({
        estudiante_id: 9,
        examen_id: 5,
        paralelo_id: 7,
        estado: 'en_curso',
      }),
    );
    expect(montaje.builder.orIgnore).toHaveBeenCalledTimes(1);
    expect(montaje.asignacionRepository.insert).toHaveBeenCalledWith([
      {
        estudiante_id: 9,
        examen_id: 5,
        pregunta_id: 21,
        orden: 1,
      },
    ]);
    expect(montaje.snapshotRepository.findOne).not.toHaveBeenCalled();
    expect(resultado).toEqual({
      examen_id: 5,
      paralelo_id: 7,
      estado: 'en_curso',
      fecha_inicio: expect.any(Date),
      preguntas: [{ pregunta_id: 21, orden: 1 }],
      recuperada: false,
    });
    expect(JSON.stringify(resultado)).not.toMatch(
      /respuesta|correcta|explicacion|calificacion|nota|puntaje/i,
    );
  });

  describe('RendicionService.guardarRespuesta', () => {
    it('guarda una opción válida asociada al inciso y a la rendición del estudiante', async () => {
      const montaje = prepararServicio();

      const resultado = await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        opciones: [1],
      });

      expect(montaje.rendicionRepository.findOne).toHaveBeenCalledWith({
        where: { examen_id: 5, estudiante_id: 9 },
        lock: { mode: 'pessimistic_write' },
      });
      expect(montaje.asignacionRepository.findOne).toHaveBeenCalledWith({
        where: { examen_id: 5, estudiante_id: 9, pregunta_id: 21 },
        select: { pregunta_id: true },
      });
      expect(montaje.respuestaRepository.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          respuesta_texto: null,
        }),
        ['estudiante_id', 'examen_id', 'pregunta_id', 'letra'],
      );
      expect(montaje.opcionMarcadaRepository.insert).toHaveBeenCalledWith([
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          nro_opcion: 1,
        },
      ]);
      expect(montaje.respuestaModeloRepository.save).not.toHaveBeenCalled();
      expect(montaje.formulaElegidaRepository.delete).not.toHaveBeenCalled();
      expect(montaje.formulaElegidaRepository.insert).not.toHaveBeenCalled();
      expect(montaje.preguntaModeloRepository.findOne).not.toHaveBeenCalled();
      expect(montaje.modeloFormulaRepository.find).not.toHaveBeenCalled();
      expect(resultado).toMatchObject({
        examen_id: 5,
        pregunta_id: 21,
        letra: 'a',
        estado_respuesta: 'respondida',
        guardado_en: expect.any(Date),
      });
      expect(JSON.stringify(resultado)).not.toMatch(
        /correcta|solucion|puntaje|retroalimentacion|calificacion|respuesta_texto/i,
      );
    });

    it('conserva una respuesta de texto al actualizar solo HU-23', async () => {
      const respuestaExistente = {
        estudiante_id: 9,
        examen_id: 5,
        pregunta_id: 21,
        letra: 'a',
        respuesta_texto: 'Texto ya guardado',
      };
      const montaje = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'desarrollo',
        },
        respuestas: [respuestaExistente],
      });

      await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        modelo_id: 3,
        formula_ids: [101, 102],
        valores: {},
      });

      expect(montaje.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(montaje.opcionMarcadaRepository.delete).not.toHaveBeenCalled();
      expect(montaje.respuestasGuardadas).toEqual([respuestaExistente]);
      expect(montaje.respuestaModeloRepository.save).toHaveBeenCalled();
      expect(montaje.formulaElegidaRepository.insert).toHaveBeenCalled();
    });

    it('conserva las opciones al actualizar solo HU-23', async () => {
      const opcionesExistentes = [
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          nro_opcion: 1,
        },
      ];
      const montaje = prepararServicio({
        opcionesDisponibles: [
          { nro_opcion: 1, texto_opcion: 'Primera' },
          { nro_opcion: 2, texto_opcion: 'Segunda' },
        ],
        opcionesMarcadas: opcionesExistentes,
      });

      await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        modelo_id: 3,
        formula_ids: [101, 102],
        valores: {},
      });

      expect(montaje.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(montaje.opcionMarcadaRepository.delete).not.toHaveBeenCalled();
      expect(montaje.opcionesMarcadasGuardadas).toEqual(opcionesExistentes);
      expect(montaje.respuestaModeloRepository.save).toHaveBeenCalled();
      expect(montaje.formulaElegidaRepository.insert).toHaveBeenCalled();
    });

    it('crea RespuestaInciso si una solicitud HU-23 no tiene fila padre', async () => {
      const montaje = prepararServicio({
        respuestas: [],
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'desarrollo',
        },
      });

      await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        modelo_id: 3,
        formula_ids: [101, 102],
        valores: {},
      });

      expect(montaje.respuestaRepository.findOne).toHaveBeenCalledWith({
        where: {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
        },
        select: { estudiante_id: true },
      });
      expect(montaje.respuestaRepository.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          respuesta_texto: null,
        }),
      );
      expect(montaje.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(montaje.respuestasGuardadas).toHaveLength(1);
      expect(montaje.respuestaModeloRepository.save).toHaveBeenCalled();
    });

    it('guarda el modelo, los valores y las fórmulas permitidas del procedimiento', async () => {
      const montaje = prepararServicio({
        preguntaModeloDisponible: {
          pregunta_id: 21,
          modelo_id: 3,
          modelo: {
            modelo_id: 3,
            variables: { masa: {}, aceleracion: {} },
            activo: true,
          },
        },
      });

      await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        modelo_id: 3,
        formula_ids: [101, 102],
        valores: { masa: 12, aceleracion: 3 },
        resultado_final: '36',
      });

      expect(montaje.preguntaModeloRepository.findOne).toHaveBeenCalledWith({
        where: {
          pregunta_id: 21,
          modelo_id: 3,
          modelo: { activo: true },
        },
        relations: { modelo: true },
        select: {
          pregunta_id: true,
          modelo_id: true,
          modelo: {
            modelo_id: true,
            variables: true,
            activo: true,
          },
        },
      });
      expect(montaje.modeloFormulaRepository.find).toHaveBeenCalled();
      expect(montaje.respuestaModeloRepository.save).toHaveBeenCalledWith({
        estudiante_id: 9,
        examen_id: 5,
        pregunta_id: 21,
        letra: 'a',
        modelo_id: 3,
        valores: { masa: 12, aceleracion: 3 },
        resultado_final: '36',
      });
      expect(montaje.formulaElegidaRepository.delete).toHaveBeenCalledWith({
        estudiante_id: 9,
        examen_id: 5,
        pregunta_id: 21,
        letra: 'a',
      });
      expect(montaje.formulaElegidaRepository.insert).toHaveBeenCalledWith([
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          formula_id: 101,
        },
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          formula_id: 102,
        },
      ]);
    });

    it('rechaza un modelo no asociado a la pregunta antes de guardar', async () => {
      const montaje = prepararServicio({ preguntaModeloDisponible: null });

      await expect(
        montaje.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [1],
          modelo_id: 3,
          formula_ids: [101],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(montaje.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(montaje.respuestaModeloRepository.save).not.toHaveBeenCalled();
      expect(montaje.formulaElegidaRepository.delete).not.toHaveBeenCalled();
    });

    it('rechaza una fórmula que no pertenece al modelo antes de guardar', async () => {
      const montaje = prepararServicio({
        formulasPermitidas: [{ formula_id: 101 }],
      });

      await expect(
        montaje.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [1],
          modelo_id: 3,
          formula_ids: [101, 999],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(montaje.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(montaje.respuestaModeloRepository.save).not.toHaveBeenCalled();
      expect(montaje.formulaElegidaRepository.delete).not.toHaveBeenCalled();
    });

    it('rechaza un procedimiento sin fórmulas permitidas', async () => {
      const montaje = prepararServicio();

      await expect(
        montaje.service.guardarRespuesta(5, 9, 21, 'a', {
          modelo_id: 3,
          formula_ids: [],
          valores: {},
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(montaje.respuestaModeloRepository.save).not.toHaveBeenCalled();
      expect(montaje.formulaElegidaRepository.delete).not.toHaveBeenCalled();
    });

    it.each([
      ['variables faltantes', {}],
      ['variables adicionales', { x: 1, extra: 2 }],
    ])('rechaza procedimientos con %s', async (_caso, valores) => {
      const montaje = prepararServicio({
        preguntaModeloDisponible: {
          pregunta_id: 21,
          modelo_id: 3,
          modelo: {
            modelo_id: 3,
            variables: { x: {} },
            activo: true,
          },
        },
      });

      await expect(
        montaje.service.guardarRespuesta(5, 9, 21, 'a', {
          modelo_id: 3,
          formula_ids: [101],
          valores,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(montaje.respuestaModeloRepository.save).not.toHaveBeenCalled();
      expect(montaje.formulaElegidaRepository.delete).not.toHaveBeenCalled();
    });

    it('permite un procedimiento válido sin resultado final y lo cuenta como respondido', async () => {
      const montaje = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'desarrollo',
        },
      });

      const guardado = await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        modelo_id: 3,
        formula_ids: [101],
        valores: {},
      });

      expect(guardado.estado_respuesta).toBe('respondida');
      expect(montaje.respuestaModeloRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ resultado_final: null }),
      );
      expect(montaje.respuestaRepository.upsert).not.toHaveBeenCalled();

      const recuperado = await montaje.service.consultarPreguntasActivas(5, 9);
      expect(recuperado.preguntas[0].estado_respuesta).toBe(
        guardado.estado_respuesta,
      );
    });

    it('rechaza identificadores duplicados o inexistentes sin escrituras parciales', async () => {
      const duplicadas = prepararServicio();
      await expect(
        duplicadas.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [1],
          modelo_id: 3,
          formula_ids: [101, 101],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(duplicadas.modeloFormulaRepository.find).not.toHaveBeenCalled();
      expect(duplicadas.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(duplicadas.respuestaModeloRepository.save).not.toHaveBeenCalled();
      expect(duplicadas.formulaElegidaRepository.delete).not.toHaveBeenCalled();

      const inexistente = prepararServicio({ formulasPermitidas: [] });
      await expect(
        inexistente.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [1],
          modelo_id: 3,
          formula_ids: [999],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(inexistente.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(inexistente.respuestaModeloRepository.save).not.toHaveBeenCalled();
      expect(
        inexistente.formulaElegidaRepository.delete,
      ).not.toHaveBeenCalled();
    });

    it('reemplaza las fórmulas anteriores por la selección actualizada', async () => {
      const montaje = prepararServicio({
        formulasPermitidas: [{ formula_id: 102 }],
        formulasElegidas: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            formula_id: 101,
          },
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            formula_id: 102,
          },
        ],
      });

      await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        opciones: [1],
        modelo_id: 3,
        formula_ids: [102],
      });

      expect(montaje.formulasElegidasGuardadas).toEqual([
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          formula_id: 102,
        },
      ]);
      expect(montaje.formulaElegidaRepository.delete).toHaveBeenCalledTimes(1);
      expect(montaje.formulaElegidaRepository.insert).toHaveBeenCalledWith([
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          formula_id: 102,
        },
      ]);
    });

    it('no copia calificaciones enviadas por el cliente al guardar una respuesta', async () => {
      const montaje = prepararServicio();
      const dto = {
        opciones: [1],
        puntaje_obtenido: '10.00',
        estado_correccion: 'automatica',
      } as unknown as GuardarRespuestaEstudianteDto;

      await montaje.service.guardarRespuesta(5, 9, 21, 'a', dto);

      const [datosGuardados] = montaje.respuestaRepository.upsert.mock
        .calls[0] as [Record<string, unknown>];

      expect(datosGuardados).not.toHaveProperty('puntaje_obtenido');
      expect(datosGuardados).not.toHaveProperty('estado_correccion');
    });

    it('reemplaza las opciones marcadas en una modificación', async () => {
      const montaje = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'opcion_multiple',
        },
        opcionesDisponibles: [
          { nro_opcion: 2, texto_opcion: 'Segunda' },
        ],
        opcionesMarcadas: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            nro_opcion: 1,
          },
        ],
      });

      await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        opciones: [2],
      });

      expect(montaje.opcionMarcadaRepository.delete).toHaveBeenCalledWith({
        estudiante_id: 9,
        examen_id: 5,
        pregunta_id: 21,
        letra: 'a',
      });
      expect(montaje.opcionMarcadaRepository.insert).toHaveBeenCalledWith([
        expect.objectContaining({ nro_opcion: 2 }),
      ]);
      expect(montaje.opcionesMarcadasGuardadas).toEqual([
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          nro_opcion: 2,
        },
      ]);
      expect(montaje.respuestaModeloRepository.save).not.toHaveBeenCalled();
    });

    it('no altera opciones marcadas de otra respuesta al reemplazar', async () => {
      const opcionOtraRespuesta = {
        estudiante_id: 10,
        examen_id: 5,
        pregunta_id: 22,
        letra: 'b',
        nro_opcion: 3,
      };
      const montaje = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'opcion_multiple',
        },
        opcionesDisponibles: [
          { nro_opcion: 2, texto_opcion: 'Segunda' },
        ],
        opcionesMarcadas: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            nro_opcion: 1,
          },
          opcionOtraRespuesta,
        ],
      });

      await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        opciones: [2],
      });

      expect(montaje.opcionMarcadaRepository.delete).toHaveBeenCalledTimes(1);
      expect(montaje.opcionMarcadaRepository.delete).toHaveBeenCalledWith({
        estudiante_id: 9,
        examen_id: 5,
        pregunta_id: 21,
        letra: 'a',
      });
      expect(montaje.opcionesMarcadasGuardadas).toEqual([
        opcionOtraRespuesta,
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          nro_opcion: 2,
        },
      ]);
    });

    it('valida una opción única y las etiquetas de verdadero/falso', async () => {
      const multipleSingle = prepararServicio({
        opcionesDisponibles: [
          { nro_opcion: 1, texto_opcion: 'Una' },
          { nro_opcion: 2, texto_opcion: 'Dos' },
        ],
      });
      await expect(
        multipleSingle.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [1, 2],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      const verdaderoFalso = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'verdadero_falso',
        },
        opcionesDisponibles: [{ nro_opcion: 2, texto_opcion: 'Falso' }],
      });
      const resultado = await verdaderoFalso.service.guardarRespuesta(
        5,
        9,
        21,
        'a',
        { opciones: [2] },
      );
      expect(resultado.estado_respuesta).toBe('respondida');

      verdaderoFalso.opcionRepository.find.mockResolvedValue([
        { nro_opcion: 2, texto_opcion: 'Alternativa inválida' },
      ]);
      await expect(
        verdaderoFalso.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [2],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('guarda desarrollo y valida que las respuestas numéricas sean finitas', async () => {
      const desarrollo = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'desarrollo',
        },
      });
      await desarrollo.service.guardarRespuesta(5, 9, 21, 'a', {
        respuesta_texto: '  Texto de respuesta  ',
      });
      expect(desarrollo.respuestaRepository.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ respuesta_texto: 'Texto de respuesta' }),
        expect.any(Array),
      );
      expect(desarrollo.opcionMarcadaRepository.delete).not.toHaveBeenCalled();
      expect(desarrollo.respuestaModeloRepository.save).not.toHaveBeenCalled();
      expect(
        desarrollo.preguntaModeloRepository.findOne,
      ).not.toHaveBeenCalled();
      expect(desarrollo.modeloFormulaRepository.find).not.toHaveBeenCalled();

      const numerica = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'numerica',
        },
      });
      await expect(
        numerica.service.guardarRespuesta(5, 9, 21, 'a', {
          respuesta_texto: 'no numérico',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(numerica.respuestaRepository.upsert).not.toHaveBeenCalled();

      const numericaCombinada = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'numerica',
        },
      });
      await expect(
        numericaCombinada.service.guardarRespuesta(5, 9, 21, 'a', {
          respuesta_texto: 'no numérico',
          modelo_id: 3,
          formula_ids: [101],
          valores: {},
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(numericaCombinada.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(
        numericaCombinada.respuestaModeloRepository.save,
      ).not.toHaveBeenCalled();

      const numericaValida = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'numerica',
        },
      });
      const resultado = await numericaValida.service.guardarRespuesta(
        5,
        9,
        21,
        'a',
        { respuesta_texto: '-1.25e2' },
      );
      expect(resultado.estado_respuesta).toBe('respondida');
    });

    it('mantiene pendiente la pregunta hasta responder todos sus incisos', async () => {
      const montaje = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'desarrollo',
        },
        incisos: [
          {
            pregunta_id: 21,
            letra: 'a',
            tipo_respuesta: 'desarrollo',
          },
          {
            pregunta_id: 21,
            letra: 'b',
            tipo_respuesta: 'numerica',
          },
        ],
      });

      const primeraRespuesta = await montaje.service.guardarRespuesta(
        5,
        9,
        21,
        'a',
        { respuesta_texto: 'Respuesta del primer inciso' },
      );
      expect(primeraRespuesta.estado_respuesta).toBe('pendiente');

      const ultimaRespuesta = await montaje.service.guardarRespuesta(
        5,
        9,
        21,
        'b',
        { respuesta_texto: '42' },
      );
      expect(ultimaRespuesta.estado_respuesta).toBe('respondida');
    });

    it('rechaza rendiciones inexistentes o cerradas y preguntas no asignadas', async () => {
      const inexistente = prepararServicio({ rendicionActiva: null });
      await expect(
        inexistente.service.guardarRespuesta(5, 99, 21, 'a', { opciones: [1] }),
      ).rejects.toBeInstanceOf(NotFoundException);

      const cerrada = prepararServicio({
        rendicionActiva: {
          estudiante_id: 9,
          examen_id: 5,
          estado: 'enviada',
          bloqueada_seguridad_en: null,
        },
      });
      await expect(
        cerrada.service.guardarRespuesta(5, 9, 21, 'a', { opciones: [1] }),
      ).rejects.toBeInstanceOf(ConflictException);

      const preguntaNoAsignada = prepararServicio();
      preguntaNoAsignada.asignacionRepository.findOne.mockResolvedValue(null);
      await expect(
        preguntaNoAsignada.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [1],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        preguntaNoAsignada.respuestaRepository.upsert,
      ).not.toHaveBeenCalled();
    });

    it('rechaza incisos ajenos y opciones que no pertenecen al inciso', async () => {
      const incisoNoRelacionado = prepararServicio({ inciso: null });
      await expect(
        incisoNoRelacionado.service.guardarRespuesta(5, 9, 21, 'z', {
          opciones: [1],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      const opcionNoRelacionada = prepararServicio({ opcionesDisponibles: [] });
      await expect(
        opcionNoRelacionada.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [999],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(
        opcionNoRelacionada.respuestaRepository.upsert,
      ).not.toHaveBeenCalled();
    });

    it('permite limpiar una respuesta de opción múltiple y la marca pendiente', async () => {
      const montaje = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'opcion_multiple',
        },
      });

      const resultado = await montaje.service.guardarRespuesta(5, 9, 21, 'a', {
        opciones: [],
      });

      expect(montaje.opcionRepository.find).not.toHaveBeenCalled();
      expect(montaje.opcionMarcadaRepository.delete).toHaveBeenCalled();
      expect(montaje.opcionMarcadaRepository.insert).not.toHaveBeenCalled();
      expect(resultado.estado_respuesta).toBe('pendiente');
    });
  });

  it('recupera un intento activo sin insertar otra rendición', async () => {
    const montaje = prepararServicio();
    secuenciaIniciar(montaje, { ...RENDICION_NUEVA });
    montaje.asignacionRepository.find.mockResolvedValue([
      { pregunta_id: 31, orden: 1 },
    ]);

    const resultado = await montaje.service.iniciarORecuperar(5, 9, {
      paralelo_id: 7,
    });

    expect(montaje.builder.insert).not.toHaveBeenCalled();
    expect(montaje.asignacionRepository.insert).not.toHaveBeenCalled();
    expect(resultado).toMatchObject({
      preguntas: [{ pregunta_id: 31, orden: 1 }],
      recuperada: true,
    });
  });

  describe('RendicionService.consultarPreguntasActivas', () => {
    it('consulta solo la rendición propia activa y conserva orden con estado de respuesta', async () => {
      const montaje = prepararServicio({
        asignacionesRendicion: [
          { pregunta_id: 31, orden: 1 },
          { pregunta_id: 21, orden: 2 },
        ],
        filasPreguntas: [
          {
            pregunta_id: 21,
            enunciado: 'Pregunta dos',
            letra: 'a',
            enunciado_inciso: 'Inciso',
            tipo_respuesta: 'opcion_unica',
            nro_opcion: 1,
            texto_opcion: 'Alternativa',
            explicacion: 'No debe salir',
            solucion_nro_opcion: 1,
            valor_correcto: '42',
          },
          {
            pregunta_id: 31,
            enunciado: 'Pregunta uno',
            letra: 'a',
            enunciado_inciso: 'Inciso',
            tipo_respuesta: 'desarrollo',
            nro_opcion: null,
            texto_opcion: null,
          },
        ],
        respuestas: [
          {
            pregunta_id: 31,
            letra: 'a',
            respuesta_texto: 'Respuesta escrita',
          },
        ],
        opcionesMarcadas: [
          {
            pregunta_id: 21,
            letra: 'a',
            nro_opcion: 1,
          },
        ],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);

      expect(montaje.rendicionRepository.findOne).toHaveBeenCalledWith({
        where: { examen_id: 5, estudiante_id: 9 },
        lock: { mode: 'pessimistic_write' },
      });
      expect(montaje.asignacionRepository.find).toHaveBeenCalledWith({
        where: { examen_id: 5, estudiante_id: 9 },
        select: { pregunta_id: true, orden: true },
        order: { orden: 'ASC' },
      });
      expect(
        resultado.preguntas.map((pregunta) => pregunta.pregunta_id),
      ).toEqual([31, 21]);
      expect(
        resultado.preguntas.map((pregunta) => pregunta.estado_respuesta),
      ).toEqual(['respondida', 'respondida']);
      expect(montaje.examenPreguntaRepository.find).not.toHaveBeenCalled();

      const consultaTexto = JSON.stringify(resultado);
      expect(consultaTexto).not.toMatch(
        /correcta|explicacion|solucion|retroalimentacion|puntaje|calificacion|nota_final/i,
      );
      // La respuesta guardada es del propio estudiante y sí se devuelve.
      const [primera, segunda] = resultado.preguntas;
      expect(primera.incisos[0].respuesta).toEqual({
        respuesta_texto: 'Respuesta escrita',
      });
      expect(segunda.incisos[0].respuesta).toEqual({ opciones: [1] });
      const selections = montaje.preguntaQueryBuilder.select.mock.calls
        .flat()
        .concat(montaje.preguntaQueryBuilder.addSelect.mock.calls.flat())
        .join(' ');
      expect(selections).not.toMatch(
        /explicacion|solucion|correcta|puntaje|respuesta_texto/i,
      );
    });

    it('devuelve modelos permitidos y procedimientos propios por inciso sin alterar HU-22', async () => {
      const montaje = prepararServicio({
        asignacionesRendicion: [{ pregunta_id: 21, orden: 1 }],
        filasPreguntas: [
          {
            pregunta_id: 21,
            enunciado: 'Pregunta',
            letra: 'a',
            enunciado_inciso: 'Inciso A',
            tipo_respuesta: 'desarrollo',
            nro_opcion: null,
            texto_opcion: null,
          },
          {
            pregunta_id: 21,
            enunciado: 'Pregunta',
            letra: 'b',
            enunciado_inciso: 'Inciso B',
            tipo_respuesta: 'desarrollo',
            nro_opcion: null,
            texto_opcion: null,
          },
        ],
        respuestas: [
          {
            pregunta_id: 21,
            letra: 'a',
            respuesta_texto: 'Texto HU-22',
          },
        ],
        preguntaModelosRendicion: [
          {
            pregunta_id: 21,
            modelo_id: 3,
            modelo: {
              modelo_id: 3,
              nombre: 'Modelo activo',
              descripcion: 'Descripción',
              variables: { x: { tipo: 'numero' } },
              activo: true,
            },
          },
          {
            pregunta_id: 21,
            modelo_id: 4,
            modelo: {
              modelo_id: 4,
              nombre: 'Modelo inactivo',
              descripcion: null,
              variables: {},
              activo: false,
            },
          },
          {
            pregunta_id: 99,
            modelo_id: 9,
            modelo: {
              modelo_id: 9,
              nombre: 'Pregunta no asignada',
              descripcion: null,
              variables: {},
              activo: true,
            },
          },
        ],
        formulasDisponiblesPorModelo: [
          {
            modelo_id: 3,
            formula_id: 101,
            formula: { formula_id: 101, expresion: 'x + 1' },
          },
          {
            modelo_id: 4,
            formula_id: 104,
            formula: { formula_id: 104, expresion: 'x - 1' },
          },
        ],
        respuestasModelo: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            modelo_id: 3,
            valores: { x: 8 },
            resultado_final: '9',
          },
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'b',
            modelo_id: 4,
            valores: { x: 12 },
            resultado_final: null,
          },
          {
            estudiante_id: 10,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            modelo_id: 3,
            valores: { x: 999 },
            resultado_final: '1000',
          },
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 99,
            letra: 'a',
            modelo_id: 9,
            valores: { x: 999 },
            resultado_final: '1000',
          },
        ],
        formulasElegidas: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            formula_id: 101,
          },
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            formula_id: 104,
          },
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'b',
            formula_id: 104,
          },
          {
            estudiante_id: 10,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            formula_id: 999,
          },
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 99,
            letra: 'a',
            formula_id: 999,
          },
        ],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);
      const [incisoA, incisoB] = resultado.preguntas[0].incisos;

      expect(incisoA.respuesta).toEqual({
        respuesta_texto: 'Texto HU-22',
      });
      expect(incisoA.modelos_permitidos).toEqual([
        {
          modelo_id: 3,
          nombre: 'Modelo activo',
          descripcion: 'Descripción',
          variables: { x: { tipo: 'numero' } },
          formulas_permitidas: [
            { formula_id: 101, expresion: 'x + 1' },
          ],
        },
      ]);
      expect(incisoA.procedimiento).toEqual({
        modelo_id: 3,
        valores: { x: 8 },
        resultado_final: '9',
        formula_ids: [101],
      });
      expect(incisoB.procedimiento).toEqual({
        modelo_id: 4,
        valores: { x: 12 },
        resultado_final: null,
        formula_ids: [104],
      });
      expect(incisoB.modelos_permitidos).toEqual(incisoA.modelos_permitidos);
      expect(JSON.stringify(resultado)).not.toMatch(
        /solucion|correcta|respuesta_correcta/i,
      );
      const consultaRespuestaModelo =
        montaje.respuestaModeloRepository.find.mock.calls[0][0];
      expect(consultaRespuestaModelo.where).toMatchObject({
        estudiante_id: 9,
        examen_id: 5,
      });
      expect(
        valoresDeIn(consultaRespuestaModelo.where.pregunta_id),
      ).toEqual([21]);
      const consultaFormulaElegida =
        montaje.formulaElegidaRepository.find.mock.calls[0][0];
      expect(consultaFormulaElegida.where).toMatchObject({
        estudiante_id: 9,
        examen_id: 5,
      });
      expect(
        valoresDeIn(consultaFormulaElegida.where.pregunta_id),
      ).toEqual([21]);
      expect(montaje.preguntaModeloRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            pregunta_id: expect.any(Object),
          }),
        }),
      );
      expect(montaje.modeloFormulaRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            modelo_id: expect.objectContaining({
              _value: [3, 4],
            }),
          },
          relations: { formula: true },
        }),
      );
    });

    it('recupera un procedimiento aunque su modelo esté inactivo', async () => {
      const montaje = prepararServicio({
        preguntaModelosRendicion: [
          {
            pregunta_id: 21,
            modelo_id: 4,
            modelo: {
              modelo_id: 4,
              nombre: 'Modelo inactivo',
              descripcion: null,
              variables: { x: 1 },
              activo: false,
            },
          },
        ],
        respuestasModelo: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            modelo_id: 4,
            valores: { x: 7 },
            resultado_final: '7',
          },
        ],
        formulasElegidas: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            formula_id: 104,
          },
        ],
        formulasDisponiblesPorModelo: [
          {
            modelo_id: 4,
            formula_id: 104,
            formula: { formula_id: 104, expresion: 'x - 1' },
          },
        ],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);

      expect(resultado.preguntas[0].incisos[0].modelos_permitidos).toEqual([]);
      expect(resultado.preguntas[0].incisos[0].procedimiento).toEqual({
        modelo_id: 4,
        valores: { x: 7 },
        resultado_final: '7',
        formula_ids: [104],
      });
      expect(resultado.preguntas[0].estado_respuesta).toBe('respondida');
    });

    it('no cuenta procedimientos para tipos de inciso no habilitados para HU-23', async () => {
      const montaje = prepararServicio({
        filasPreguntas: [
          {
            pregunta_id: 21,
            enunciado: 'Pregunta',
            letra: 'a',
            enunciado_inciso: 'Inciso',
            tipo_respuesta: 'texto_corto',
            nro_opcion: null,
            texto_opcion: null,
          },
        ],
        incisos: [
          {
            pregunta_id: 21,
            letra: 'a',
            tipo_respuesta: 'texto_corto',
          },
        ],
        preguntaModelosRendicion: [
          {
            pregunta_id: 21,
            modelo_id: 3,
            modelo: {
              modelo_id: 3,
              nombre: 'Modelo activo',
              descripcion: null,
              variables: {},
              activo: true,
            },
          },
        ],
        respuestasModelo: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            modelo_id: 3,
            valores: {},
            resultado_final: null,
          },
        ],
        formulasElegidas: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            formula_id: 101,
          },
        ],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);

      expect(resultado.preguntas[0].estado_respuesta).toBe('pendiente');
    });

    it('mantiene pendiente un procedimiento recuperado incompleto', async () => {
      const montaje = prepararServicio({
        inciso: {
          pregunta_id: 21,
          letra: 'a',
          tipo_respuesta: 'desarrollo',
        },
        preguntaModelosRendicion: [
          {
            pregunta_id: 21,
            modelo_id: 3,
            modelo: {
              modelo_id: 3,
              nombre: 'Modelo activo',
              descripcion: null,
              variables: { x: {} },
              activo: true,
            },
          },
        ],
        respuestasModelo: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            modelo_id: 3,
            valores: {},
            resultado_final: null,
          },
        ],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);

      expect(resultado.preguntas[0].estado_respuesta).toBe('pendiente');
    });

    it('mantiene pendiente una pregunta si otro inciso no tiene respuesta', async () => {
      const montaje = prepararServicio({
        filasPreguntas: [
          {
            pregunta_id: 21,
            enunciado: 'Pregunta',
            letra: 'a',
            enunciado_inciso: 'Inciso A',
            tipo_respuesta: 'desarrollo',
            nro_opcion: null,
            texto_opcion: null,
          },
          {
            pregunta_id: 21,
            enunciado: 'Pregunta',
            letra: 'b',
            enunciado_inciso: 'Inciso B',
            tipo_respuesta: 'desarrollo',
            nro_opcion: null,
            texto_opcion: null,
          },
        ],
        incisos: [
          { pregunta_id: 21, letra: 'a', tipo_respuesta: 'desarrollo' },
          { pregunta_id: 21, letra: 'b', tipo_respuesta: 'desarrollo' },
        ],
        preguntaModelosRendicion: [
          {
            pregunta_id: 21,
            modelo_id: 3,
            modelo: {
              modelo_id: 3,
              nombre: 'Modelo activo',
              descripcion: null,
              variables: {},
              activo: true,
            },
          },
        ],
        respuestasModelo: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            modelo_id: 3,
            valores: {},
            resultado_final: null,
          },
        ],
        formulasElegidas: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            formula_id: 101,
          },
        ],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);

      expect(resultado.preguntas[0].estado_respuesta).toBe('pendiente');
    });

    it('devuelve listas vacías para modelos sin fórmulas y procedimientos sin fórmulas elegidas', async () => {
      const montaje = prepararServicio({
        formulasDisponiblesPorModelo: [],
        respuestasModelo: [
          {
            estudiante_id: 9,
            examen_id: 5,
            pregunta_id: 21,
            letra: 'a',
            modelo_id: 3,
            valores: { x: 7 },
            resultado_final: null,
          },
        ],
        formulasElegidas: [],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);
      const inciso = resultado.preguntas[0].incisos[0];

      expect(inciso.modelos_permitidos).toEqual([
        expect.objectContaining({
          modelo_id: 3,
          formulas_permitidas: [],
        }),
      ]);
      expect(inciso.procedimiento).toEqual({
        modelo_id: 3,
        valores: { x: 7 },
        resultado_final: null,
        formula_ids: [],
      });
    });

    it('devuelve opciones y procedimiento vacíos cuando no existen datos HU-23', async () => {
      const montaje = prepararServicio({
        preguntaModelosRendicion: [],
        respuestasModelo: [],
        formulasElegidas: [],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);

      expect(resultado.preguntas[0].incisos[0]).toMatchObject({
        modelos_permitidos: [],
        procedimiento: null,
      });
      expect(resultado.preguntas[0].incisos[0]).not.toHaveProperty('respuesta');
    });

    it('no incluye respuesta en los incisos que el estudiante aún no contestó', async () => {
      const montaje = prepararServicio({
        filasPreguntas: [
          {
            pregunta_id: 21,
            enunciado: 'Pregunta',
            letra: 'a',
            enunciado_inciso: 'Inciso',
            tipo_respuesta: 'desarrollo',
            nro_opcion: null,
            texto_opcion: null,
          },
        ],
        respuestas: [{ pregunta_id: 21, letra: 'a', respuesta_texto: '   ' }],
        opcionesMarcadas: [],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);

      expect(resultado.preguntas[0].incisos[0]).not.toHaveProperty('respuesta');
      expect(resultado.preguntas[0].estado_respuesta).toBe('pendiente');
    });

    it('rechaza una rendición inexistente o perteneciente a otro estudiante', async () => {
      const montaje = prepararServicio({ rendicionActiva: null });

      await expect(
        montaje.service.consultarPreguntasActivas(5, 99),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(montaje.rendicionRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { examen_id: 5, estudiante_id: 99 },
        }),
      );
      expect(montaje.asignacionRepository.find).not.toHaveBeenCalled();
    });

    it('rechaza las rendiciones que no están en curso', async () => {
      const montaje = prepararServicio({
        rendicionActiva: { ...RENDICION_NUEVA, estado: 'enviada' },
      });

      await expect(
        montaje.service.consultarPreguntasActivas(5, 9),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(montaje.asignacionRepository.find).not.toHaveBeenCalled();
    });

    it('no recurre a ExamenPregunta si faltan asignaciones para la rendición', async () => {
      const montaje = prepararServicio({ asignacionesRendicion: [] });

      await expect(
        montaje.service.consultarPreguntasActivas(5, 9),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(montaje.examenPreguntaRepository.find).not.toHaveBeenCalled();
      expect(
        montaje.preguntaRepository.createQueryBuilder,
      ).not.toHaveBeenCalled();
    });

    it('marca pendiente una pregunta con un inciso sin respuesta válida', async () => {
      const montaje = prepararServicio({
        filasPreguntas: [
          {
            pregunta_id: 21,
            enunciado: 'Pregunta',
            letra: 'a',
            enunciado_inciso: 'Inciso A',
            tipo_respuesta: 'desarrollo',
            nro_opcion: null,
            texto_opcion: null,
          },
          {
            pregunta_id: 21,
            enunciado: 'Pregunta',
            letra: 'b',
            enunciado_inciso: 'Inciso B',
            tipo_respuesta: 'numerica',
            nro_opcion: null,
            texto_opcion: null,
          },
        ],
        respuestas: [
          { pregunta_id: 21, letra: 'a', respuesta_texto: 'Texto listo' },
          { pregunta_id: 21, letra: 'b', respuesta_texto: 'no es numérico' },
        ],
      });

      const resultado = await montaje.service.consultarPreguntasActivas(5, 9);

      expect(resultado.preguntas[0].estado_respuesta).toBe('pendiente');
    });
  });

  describe('RendicionService.verificarPreguntaDeRendicionActiva', () => {
    it('acepta una pregunta asignada a la rendición propia en curso', async () => {
      const montaje = prepararServicio();

      await expect(
        montaje.service.verificarPreguntaDeRendicionActiva(5, 9, 21),
      ).resolves.toBeUndefined();
      // El servicio bloquea la rendición para serializarse con finalizarSiVencida.
      expect(montaje.rendicionRepository.findOne).toHaveBeenCalledWith({
        where: { examen_id: 5, estudiante_id: 9 },
        lock: { mode: 'pessimistic_write' },
      });
      expect(montaje.asignacionRepository.findOne).toHaveBeenCalledWith({
        where: { examen_id: 5, estudiante_id: 9, pregunta_id: 21 },
        select: { pregunta_id: true },
      });
    });

    it('rechaza si el estudiante no tiene una rendición en curso', async () => {
      const montaje = prepararServicio({ rendicionActiva: null });

      await expect(
        montaje.service.verificarPreguntaDeRendicionActiva(5, 99, 21),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(montaje.asignacionRepository.findOne).not.toHaveBeenCalled();
    });

    it('rechaza una pregunta que no fue asignada al estudiante', async () => {
      const montaje = prepararServicio();
      montaje.asignacionRepository.findOne.mockResolvedValue(null);

      await expect(
        montaje.service.verificarPreguntaDeRendicionActiva(5, 9, 77),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rechaza una rendición que ya no está en curso', async () => {
      const montaje = prepararServicio({
        rendicionActiva: { ...RENDICION_NUEVA, estado: 'enviada' },
      });

      await expect(
        montaje.service.verificarPreguntaDeRendicionActiva(5, 9, 21),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(montaje.asignacionRepository.findOne).not.toHaveBeenCalled();
    });

    it('si el tiempo terminó, envía la rendición y rechaza el acceso a los recursos', async () => {
      const montaje = prepararServicio({
        examen: {
          duracion_min: 1,
          disponible_hasta: null,
          al_terminar_tiempo: 'enviar_automatico',
        },
        rendicionActiva: { ...RENDICION_NUEVA },
      });

      await expect(
        montaje.service.verificarPreguntaDeRendicionActiva(5, 9, 21),
      ).rejects.toThrow('No se pueden realizar más cambios');
      expect(montaje.rendicionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ estado: 'enviada' }),
      );
      expect(montaje.asignacionRepository.findOne).not.toHaveBeenCalled();
    });
  });

  it('recupera la rendición ganadora cuando otra solicitud ya creó la clave única', async () => {
    const montaje = prepararServicio();
    montaje.builder.execute.mockResolvedValueOnce({ raw: [] });
    secuenciaIniciar(montaje, null, { ...RENDICION_NUEVA });
    montaje.asignacionRepository.find.mockResolvedValue([
      { pregunta_id: 21, orden: 1 },
    ]);

    const resultado = await montaje.service.iniciarORecuperar(5, 9, {
      paralelo_id: 7,
    });

    expect(resultado.recuperada).toBe(true);
    expect(resultado.preguntas).toEqual([{ pregunta_id: 21, orden: 1 }]);
    expect(montaje.asignacionRepository.insert).not.toHaveBeenCalled();
  });

  it('rechaza un paralelo que no pertenece a la evaluación', async () => {
    const montaje = prepararServicio({ paraleloRelacionado: 0 });
    secuenciaIniciar(montaje, null);

    await expect(
      montaje.service.iniciarORecuperar(5, 9, { paralelo_id: 77 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(montaje.builder.insert).not.toHaveBeenCalled();
  });

  it('conserva las preguntas aleatorias materializadas al recuperar el intento', async () => {
    const montaje = prepararServicio({
      modoSeleccion: 'aleatorio',
      snapshot: { examen_id: 5 },
      temasSnapshot: [
        {
          examen_id: 5,
          tema_id: 4,
          cantidad_seleccionada: 2,
          cantidad_candidatas: 3,
        },
        {
          examen_id: 5,
          tema_id: 8,
          cantidad_seleccionada: 1,
          cantidad_candidatas: 2,
        },
      ],
      preguntasSnapshot: [
        { examen_id: 5, tema_id: 4, pregunta_id: 10 },
        { examen_id: 5, tema_id: 4, pregunta_id: 11 },
        { examen_id: 5, tema_id: 4, pregunta_id: 12 },
        { examen_id: 5, tema_id: 8, pregunta_id: 21 },
        { examen_id: 5, tema_id: 8, pregunta_id: 22 },
      ],
    });
    secuenciaIniciar(montaje, null);
    const asignadas: { pregunta_id: number; orden: number }[] = [];
    montaje.asignacionRepository.insert.mockImplementation(
      async (filas: { pregunta_id: number; orden: number }[]) => {
        asignadas.push(...filas);
      },
    );

    const primera = await montaje.service.iniciarORecuperar(5, 9, {
      paralelo_id: 7,
    });

    expect(asignadas).toHaveLength(3);
    expect(new Set(asignadas.map(({ pregunta_id }) => pregunta_id)).size).toBe(
      3,
    );
    expect(
      asignadas.filter(({ pregunta_id }) => [10, 11, 12].includes(pregunta_id)),
    ).toHaveLength(2);
    expect(
      asignadas.filter(({ pregunta_id }) => [21, 22].includes(pregunta_id)),
    ).toHaveLength(1);
    expect(
      asignadas.every(({ pregunta_id }) =>
        [10, 11, 12, 21, 22].includes(pregunta_id),
      ),
    ).toBe(true);

    secuenciaIniciar(montaje, {
      ...RENDICION_NUEVA,
      fecha_inicio: primera.fecha_inicio,
    });
    montaje.asignacionRepository.find.mockResolvedValue(
      asignadas.map(({ pregunta_id, orden }) => ({ pregunta_id, orden })),
    );

    const recuperada = await montaje.service.iniciarORecuperar(5, 9, {
      paralelo_id: 7,
    });

    expect(primera.preguntas).toEqual(recuperada.preguntas);
    expect(montaje.snapshotRepository.findOne).toHaveBeenCalledTimes(1);
    expect(montaje.snapshotTemaRepository.find).toHaveBeenCalledTimes(1);
    expect(montaje.snapshotPreguntaRepository.find).toHaveBeenCalledTimes(1);
    expect(montaje.examenTemaRepository.find).not.toHaveBeenCalled();
    expect(montaje.preguntaRepository.find).not.toHaveBeenCalled();
    expect(recuperada.recuperada).toBe(true);
  });

  it('bloquea un nuevo inicio aleatorio de una evaluación antigua sin instantánea', async () => {
    const montaje = prepararServicio({ modoSeleccion: 'aleatorio' });
    secuenciaIniciar(montaje, null);

    await expect(
      montaje.service.iniciarORecuperar(5, 9, { paralelo_id: 7 }),
    ).rejects.toThrow('requiere regularización');

    expect(montaje.asignacionRepository.insert).not.toHaveBeenCalled();
    expect(montaje.snapshotTemaRepository.find).not.toHaveBeenCalled();
    expect(montaje.preguntaRepository.find).not.toHaveBeenCalled();
  });

  it('recupera asignaciones existentes aunque la evaluación no tenga instantánea', async () => {
    const montaje = prepararServicio({ modoSeleccion: 'aleatorio' });
    secuenciaIniciar(montaje, { ...RENDICION_NUEVA });
    montaje.asignacionRepository.find.mockResolvedValue([
      { pregunta_id: 31, orden: 1 },
      { pregunta_id: 42, orden: 2 },
    ]);

    const resultado = await montaje.service.iniciarORecuperar(5, 9, {
      paralelo_id: 7,
    });

    expect(resultado.preguntas).toEqual([
      { pregunta_id: 31, orden: 1 },
      { pregunta_id: 42, orden: 2 },
    ]);
    expect(resultado.recuperada).toBe(true);
    expect(montaje.builder.insert).not.toHaveBeenCalled();
    expect(montaje.asignacionRepository.insert).not.toHaveBeenCalled();
    expect(montaje.snapshotRepository.findOne).not.toHaveBeenCalled();
  });

  it('rechaza recuperar una rendición activa sin asignaciones', async () => {
    const montaje = prepararServicio({
      modoSeleccion: 'aleatorio',
      asignacionesRendicion: [],
    });
    secuenciaIniciar(montaje, { ...RENDICION_NUEVA });

    await expect(
      montaje.service.iniciarORecuperar(5, 9, { paralelo_id: 7 }),
    ).rejects.toThrow('no tiene preguntas asignadas');

    expect(montaje.asignacionRepository.insert).not.toHaveBeenCalled();
    expect(montaje.snapshotRepository.findOne).not.toHaveBeenCalled();
  });

  it('rechaza una instantánea con candidatas de otro tema o conteo inconsistente', async () => {
    const montaje = prepararServicio({
      modoSeleccion: 'aleatorio',
      snapshot: { examen_id: 5 },
      temasSnapshot: [
        {
          examen_id: 5,
          tema_id: 4,
          cantidad_seleccionada: 2,
          cantidad_candidatas: 2,
        },
      ],
      preguntasSnapshot: [
        { examen_id: 5, tema_id: 8, pregunta_id: 10 },
        { examen_id: 5, tema_id: 4, pregunta_id: 11 },
      ],
    });
    secuenciaIniciar(montaje, null);

    await expect(
      montaje.service.iniciarORecuperar(5, 9, { paralelo_id: 7 }),
    ).rejects.toThrow('instantánea del pool aleatorio está incompleta');

    expect(montaje.asignacionRepository.insert).not.toHaveBeenCalled();
  });

  it('no recupera rendiciones que ya no están en curso', async () => {
    const montaje = prepararServicio();
    secuenciaIniciar(montaje, {
      ...RENDICION_NUEVA,
      estado: 'enviada',
      fecha_inicio: new Date(),
    });

    await expect(
      montaje.service.iniciarORecuperar(5, 9, { paralelo_id: 7 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  describe('RendicionService.finalizarRendicion', () => {
    it('marca como enviada la rendición en curso y conserva las respuestas', async () => {
      const montaje = prepararServicio();

      const resultado = await montaje.service.finalizarRendicion(5, 9);

      expect(montaje.rendicionRepository.findOne).toHaveBeenCalledWith({
        where: { examen_id: 5, estudiante_id: 9 },
        lock: { mode: 'pessimistic_write' },
      });
      expect(montaje.rendicionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: 'enviada',
          fecha_envio: expect.any(Date),
        }),
      );
      expect(resultado).toMatchObject({
        examen_id: 5,
        estado: 'enviada',
        fecha_envio: expect.any(Date),
      });
      expect(montaje.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(montaje.respuestaRepository.find).not.toHaveBeenCalled();
      expect(montaje.opcionMarcadaRepository.delete).not.toHaveBeenCalled();
      expect(montaje.opcionMarcadaRepository.insert).not.toHaveBeenCalled();
      expect(
        montaje.correccionRendicionService.corregirRendicion,
      ).toHaveBeenCalledTimes(1);
      expect(
        montaje.correccionRendicionService.corregirRendicion,
      ).toHaveBeenCalledWith(montaje.manager, 5, 9);
    });

    it('guarda la nota final cuando la corrección automática está completa', async () => {
      const montaje = prepararServicio();
      montaje.correccionRendicionService.corregirRendicion.mockResolvedValueOnce(
        {
          respuestasAutomaticas: 3,
          pendientesRevision: 0,
          notaFinal: '8.50',
          completa: true,
        },
      );

      const resultado = await montaje.service.finalizarRendicion(5, 9);

      expect(montaje.rendicionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: 'corregida',
          nota_final: '8.50',
        }),
      );
      expect(resultado.estado).toBe('corregida');
    });

    it('mantiene la rendición enviada cuando quedan incisos por revisar', async () => {
      const montaje = prepararServicio({
        rendicionActiva: {
          ...RENDICION_NUEVA,
          nota_final: null,
        },
      });
      montaje.correccionRendicionService.corregirRendicion.mockResolvedValueOnce(
        {
          respuestasAutomaticas: 1,
          pendientesRevision: 1,
          notaFinal: null,
          completa: false,
        },
      );

      const resultado = await montaje.service.finalizarRendicion(5, 9);

      expect(montaje.rendicionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: 'enviada',
          nota_final: null,
        }),
      );
      expect(resultado.estado).toBe('enviada');
    });

    it('propaga el error de corrección sin guardar la rendición', async () => {
      const montaje = prepararServicio();
      const error = new Error('fallo durante la corrección');
      montaje.correccionRendicionService.corregirRendicion.mockRejectedValueOnce(
        error,
      );

      await expect(montaje.service.finalizarRendicion(5, 9)).rejects.toBe(
        error,
      );
      expect(montaje.rendicionRepository.save).not.toHaveBeenCalled();
    });

    it('no vuelve a corregir una rendición ya enviada o corregida', async () => {
      const montaje = prepararServicio();
      montaje.correccionRendicionService.corregirRendicion.mockResolvedValueOnce(
        {
          respuestasAutomaticas: 2,
          pendientesRevision: 0,
          notaFinal: '9.00',
          completa: true,
        },
      );

      const primera = await montaje.service.finalizarRendicion(5, 9);
      const segunda = await montaje.service.finalizarRendicion(5, 9);

      expect(primera.estado).toBe('corregida');
      expect(segunda.estado).toBe('corregida');
      expect(
        montaje.correccionRendicionService.corregirRendicion,
      ).toHaveBeenCalledTimes(1);
      expect(montaje.rendicionRepository.save).toHaveBeenCalledTimes(1);
    });

    it('conserva respuestas de texto y opciones ya guardadas al finalizar', async () => {
      const respuestas = [
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 21,
          letra: 'a',
          respuesta_texto: 'Respuesta desarrollada',
        },
      ];
      const opcionesMarcadas = [
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 22,
          letra: 'b',
          nro_opcion: 2,
        },
        {
          estudiante_id: 9,
          examen_id: 5,
          pregunta_id: 22,
          letra: 'b',
          nro_opcion: 3,
        },
      ];
      const montaje = prepararServicio({ respuestas, opcionesMarcadas });

      const respuestasAntes = await montaje.respuestaRepository.find();
      const opcionesAntes = await montaje.opcionMarcadaRepository.find();

      await montaje.service.finalizarRendicion(5, 9);

      expect(await montaje.respuestaRepository.find()).toEqual(respuestasAntes);
      expect(await montaje.opcionMarcadaRepository.find()).toEqual(
        opcionesAntes,
      );
      expect(respuestasAntes).toEqual(respuestas);
      expect(opcionesAntes).toEqual(opcionesMarcadas);
    });

    it('rechaza finalizar una rendición perteneciente a otro estudiante', async () => {
      const montaje = prepararServicio({
        rendicionActiva: { ...RENDICION_NUEVA },
      });
      montaje.rendicionRepository.findOne.mockResolvedValueOnce(null);

      await expect(
        montaje.service.finalizarRendicion(5, 99),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(montaje.rendicionRepository.findOne).toHaveBeenCalledWith({
        where: { examen_id: 5, estudiante_id: 99 },
        lock: { mode: 'pessimistic_write' },
      });
      expect(montaje.rendicionRepository.save).not.toHaveBeenCalled();
    });

    it('no modifica respuestas ni opciones al intentar guardar tras finalizar', async () => {
      const montaje = prepararServicio();

      await montaje.service.finalizarRendicion(5, 9);

      await expect(
        montaje.service.guardarRespuesta(5, 9, 21, 'a', {
          opciones: [1],
        }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(montaje.respuestaRepository.upsert).not.toHaveBeenCalled();
      expect(montaje.opcionMarcadaRepository.insert).not.toHaveBeenCalled();
      expect(montaje.opcionMarcadaRepository.delete).not.toHaveBeenCalled();
    });

    it('es idempotente si la rendición ya fue enviada o corregida', async () => {
      const fechaEnvio = new Date('2026-11-08T15:00:00.000Z');

      const enviada = prepararServicio({
        rendicionActiva: {
          ...RENDICION_NUEVA,
          estado: 'enviada',
          fecha_envio: fechaEnvio,
        },
      });
      const primera = await enviada.service.finalizarRendicion(5, 9);

      expect(enviada.rendicionRepository.save).not.toHaveBeenCalled();
      expect(primera).toMatchObject({
        examen_id: 5,
        estado: 'enviada',
        fecha_envio: fechaEnvio,
      });

      const corregida = prepararServicio({
        rendicionActiva: {
          ...RENDICION_NUEVA,
          estado: 'corregida',
          fecha_envio: fechaEnvio,
        },
      });
      const segunda = await corregida.service.finalizarRendicion(5, 9);

      expect(corregida.rendicionRepository.save).not.toHaveBeenCalled();
      expect(segunda.estado).toBe('corregida');
    });

    it('rechaza una rendición inexistente sin escribir nada', async () => {
      const montaje = prepararServicio({ rendicionActiva: null });

      await expect(
        montaje.service.finalizarRendicion(5, 99),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(montaje.rendicionRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('RendicionService.finalizarSiVencida', () => {
    it('envía y corrige una sola vez cuando se agota el tiempo', async () => {
      const montaje = prepararServicio({
        rendicionActiva: {
          ...RENDICION_NUEVA,
          fecha_inicio: new Date(Date.now() - 60 * 60 * 1000),
        },
        examen: {
          duracion_min: 30,
          disponible_hasta: null,
          al_terminar_tiempo: 'enviar_automatico',
        },
      });
      montaje.correccionRendicionService.corregirRendicion.mockResolvedValueOnce(
        {
          respuestasAutomaticas: 2,
          pendientesRevision: 0,
          notaFinal: '7.00',
          completa: true,
        },
      );

      const enviada = await montaje.service.finalizarSiVencida(5, 9);

      expect(enviada).toBe(true);
      expect(
        montaje.correccionRendicionService.corregirRendicion,
      ).toHaveBeenCalledWith(montaje.manager, 5, 9);
      expect(montaje.rendicionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          estado: 'corregida',
          nota_final: '7.00',
        }),
      );

      const segunda = await montaje.service.finalizarSiVencida(5, 9);

      expect(segunda).toBe(false);
      expect(
        montaje.correccionRendicionService.corregirRendicion,
      ).toHaveBeenCalledTimes(1);
      expect(montaje.rendicionRepository.save).toHaveBeenCalledTimes(1);
    });
  });
});



