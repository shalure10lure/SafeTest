import 'reflect-metadata';

import { jest } from '@jest/globals';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';

/**
 * Las entidades reales forman ciclos bajo ESM. El servicio solo las usa como
 * tokens de TypeORM y para tipar, así que se sustituyen por clases vacías.
 */
class Examen {}
class Estudiante {}
class Materia {}
class Semestre {}
class Paralelo {}
class ParaleloExamen {}
class Inscripcion {}
class ExamenPregunta {}
class ExamenTema {}
class ExamenEstudiante {}
class Pregunta {}
class Tema {}
class Inciso {}
class ExamenPoolSnapshot {}
class ExamenPoolSnapshotTema {}
class ExamenPoolSnapshotPregunta {}
class ExamenPoolSnapshotInciso {}

let ExamenService: typeof import('./examen.service').ExamenService;

beforeAll(async () => {
  jest.unstable_mockModule('./entity/examen.entity', () => ({ Examen }));
  jest.unstable_mockModule('../estudiante/entity/estudiante.entity', () => ({
    Estudiante,
  }));
  jest.unstable_mockModule('../materia/entity/materia.entity', () => ({
    Materia,
  }));
  jest.unstable_mockModule('../semestre/entity/semestre.entity', () => ({
    Semestre,
  }));
  jest.unstable_mockModule('../paralelo/entity/paralelo.entity', () => ({
    Paralelo,
  }));
  jest.unstable_mockModule(
    '../paraleloexamen/entity/paraleloexamen.entity',
    () => ({ ParaleloExamen }),
  );
  jest.unstable_mockModule('../inscripcion/entity/inscripcion.entity', () => ({
    Inscripcion,
  }));
  jest.unstable_mockModule(
    '../examenpregunta/entity/examenpregunta.entity',
    () => ({ ExamenPregunta }),
  );
  jest.unstable_mockModule('../examentema/entity/examentema.entity', () => ({
    ExamenTema,
  }));
  jest.unstable_mockModule(
    '../examenestudiante/entity/examenestudiante.entity',
    () => ({ ExamenEstudiante }),
  );
  jest.unstable_mockModule('../pregunta/entity/pregunta.entity', () => ({
    Pregunta,
  }));
  jest.unstable_mockModule('../tema/entity/tema.entity', () => ({ Tema }));
  jest.unstable_mockModule('../inciso/entity/inciso.entity', () => ({
    Inciso,
  }));
  jest.unstable_mockModule(
    '../examenpoolsnapshot/entity/examen-pool-snapshot.entity',
    () => ({ ExamenPoolSnapshot }),
  );
  jest.unstable_mockModule(
    '../examenpoolsnapshot/entity/examen-pool-snapshot-tema.entity',
    () => ({ ExamenPoolSnapshotTema }),
  );
  jest.unstable_mockModule(
    '../examenpoolsnapshot/entity/examen-pool-snapshot-pregunta.entity',
    () => ({ ExamenPoolSnapshotPregunta }),
  );
  jest.unstable_mockModule(
    '../examenpoolsnapshot/entity/examen-pool-snapshot-inciso.entity',
    () => ({ ExamenPoolSnapshotInciso }),
  );

    ({ ExamenService } = await import('./examen.service'));
});

interface RepoMock {
    find: jest.Mock;
    findOne: jest.Mock;
    count: jest.Mock;
    update: jest.Mock;
    createQueryBuilder: jest.Mock;
}

function repoMock(): RepoMock {
    const query = queryBuilderMock();

    return {
        find: jest.fn().mockResolvedValue([]),
        findOne: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn().mockResolvedValue({ affected: 1 }),
        createQueryBuilder: jest.fn().mockReturnValue(query),
    };
}

interface QueryBuilderMock {
  innerJoin: jest.Mock;
  innerJoinAndSelect: jest.Mock;
  leftJoin: jest.Mock;
  leftJoinAndSelect: jest.Mock;
  select: jest.Mock;
  addSelect: jest.Mock;
  where: jest.Mock;
  andWhere: jest.Mock;
  orderBy: jest.Mock;
  addOrderBy: jest.Mock;
  groupBy: jest.Mock;
  addGroupBy: jest.Mock;
  setLock: jest.Mock;
  getOne: jest.Mock;
  getMany: jest.Mock;
  getRawOne: jest.Mock;
  getRawMany: jest.Mock;
  getCount: jest.Mock;
  execute: jest.Mock;
}

function queryBuilderMock(): QueryBuilderMock {
  const qb = {
    getOne: jest.fn().mockResolvedValue(null),
    getMany: jest.fn().mockResolvedValue([]),
    getRawOne: jest.fn().mockResolvedValue(null),
    getRawMany: jest.fn().mockResolvedValue([]),
    getCount: jest.fn().mockResolvedValue(0),
    execute: jest.fn().mockResolvedValue({ affected: 1, raw: [] }),
  } as QueryBuilderMock;

    const encadenables = [
        'innerJoin',
        'innerJoinAndSelect',
        'leftJoin',
        'leftJoinAndSelect',
        'select',
        'addSelect',
        'where',
        'andWhere',
        'orderBy',
        'addOrderBy',
        'groupBy',
        'addGroupBy',
        'setLock',
    ] as const;

    for (const metodo of encadenables) {
        qb[metodo] = jest.fn().mockReturnValue(qb);
    }

    return qb;
}

interface ManagerMock {
    getRepository: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    insert: jest.Mock;
}

interface Montaje {
  servicio: ExamenService;
  dataSource: { transaction: jest.Mock; manager: ManagerMock; getRepository: jest.Mock };
  manager: ManagerMock;
  examen: RepoMock;
  materia: RepoMock;
  semestre: RepoMock;
  paralelo: RepoMock;
  inscripcion: RepoMock;
  pregunta: RepoMock;
  tema: RepoMock;
  examenPregunta: RepoMock;
  examenTema: RepoMock;
  examenEstudiante: RepoMock;
  inciso: RepoMock;
  snapshot: RepoMock;
  snapshotTema: RepoMock;
  snapshotPregunta: RepoMock;
  snapshotInciso: RepoMock;
}

function montar(): Montaje {
  const examen = repoMock();
  const materia = repoMock();
  const semestre = repoMock();
  const paralelo = repoMock();
  const inscripcion = repoMock();
  const pregunta = repoMock();
  const tema = repoMock();
  const examenPregunta = repoMock();
  const examenTema = repoMock();
  const examenEstudiante = repoMock();
  const inciso = repoMock();
  inciso.createQueryBuilder.mockReturnValue(queryBuilderMock());
  const preguntasAsociadas = queryBuilderMock();
  preguntasAsociadas.getCount.mockResolvedValue(1);
  examenPregunta.createQueryBuilder.mockReturnValue(preguntasAsociadas);
  const snapshot = repoMock();
  const snapshotTema = repoMock();
  const snapshotPregunta = repoMock();
  const snapshotInciso = repoMock();

  const repositorios = new Map<unknown, RepoMock>([
    [Examen, examen],
    [Materia, materia],
    [Semestre, semestre],
    [Paralelo, paralelo],
    [Inscripcion, inscripcion],
    [Pregunta, pregunta],
    [Tema, tema],
    [ExamenPregunta, examenPregunta],
    [ExamenTema, examenTema],
    [ExamenEstudiante, examenEstudiante],
    [Inciso, inciso],
    [ExamenPoolSnapshot, snapshot],
    [ExamenPoolSnapshotTema, snapshotTema],
    [ExamenPoolSnapshotPregunta, snapshotPregunta],
    [ExamenPoolSnapshotInciso, snapshotInciso],
  ]);

    const manager: ManagerMock = {
        getRepository: jest.fn((entidad: unknown) => {
            const repo = repositorios.get(entidad);

            if (!repo) {
                throw new Error('Repositorio no configurado en la prueba.');
            }

            return repo;
        }),
        update: jest.fn().mockResolvedValue({ affected: 1 }),
        delete: jest.fn().mockResolvedValue({ affected: 1 }),
        insert: jest.fn().mockResolvedValue({}),
    };

    const dataSource = {
        transaction: jest.fn(async (callback: (manager: ManagerMock) => Promise<unknown>) => callback(manager)),
        manager,
        getRepository: manager.getRepository,
    };

    const servicio = new ExamenService(
        dataSource as unknown as DataSource,
        examen as unknown as Repository<Examen>,
        materia as unknown as Repository<Materia>,
        semestre as unknown as Repository<Semestre>,
        paralelo as unknown as Repository<Paralelo>,
        inscripcion as unknown as Repository<Inscripcion>,
        pregunta as unknown as Repository<Pregunta>,
        tema as unknown as Repository<Tema>,
    );

  return {
    servicio,
    dataSource,
    manager,
    examen,
    materia,
    semestre,
    paralelo,
    inscripcion,
    pregunta,
    tema,
    examenPregunta,
    examenTema,
    examenEstudiante,
    inciso,
    snapshot,
    snapshotTema,
    snapshotPregunta,
    snapshotInciso,
  };
}

const EXAMEN_BORRADOR = {
    examen_id: 5,
    docente_id: 7,
    materia_id: 1,
    semestre_id: 2,
    estado: 'borrador',
    modo_asignacion: 'paralelos',
};

describe('ExamenService — asignación de evaluaciones', () => {
    let montaje: Montaje;

    beforeEach(() => {
        montaje = montar();
    });

    describe('getBanco', () => {
        it('devuelve preguntas activas de la materia solicitada y limita la consulta al docente', async () => {
            montaje.examen.findOne.mockResolvedValue({
                ...EXAMEN_BORRADOR,
                materia_id: 2,
            });
            montaje.materia.findOne.mockResolvedValue({
                materia_id: 2,
                docente_id: 7,
            });

            const preguntas = queryBuilderMock();
            preguntas.getRawMany.mockResolvedValue([
                {
                    pregunta_id: '11',
                    enunciado: 'Pregunta de otra materia',
                    dificultad: 'facil',
                    tema_id: '10',
                    nombre_tema: 'Aritmética',
                    materia_id: '1',
                    materia_nombre: 'Matemática básica',
                    puntos: '2',
                    tipo_respuesta: 'opcion_unica',
                },
                {
                    pregunta_id: '22',
                    enunciado: 'Pregunta seleccionable',
                    dificultad: 'media',
                    tema_id: '20',
                    nombre_tema: 'Álgebra',
                    materia_id: '2',
                    materia_nombre: 'Álgebra',
                    puntos: '3',
                    tipo_respuesta: 'desarrollo',
                },
            ]);
            montaje.pregunta.createQueryBuilder.mockReturnValue(preguntas);

            const usos = queryBuilderMock();
            usos.getRawMany.mockResolvedValue([{ pregunta_id: '22', total: '2' }]);
            montaje.examenPregunta.createQueryBuilder.mockReturnValue(usos);
            montaje.tema.find.mockResolvedValue([{ tema_id: 20, nombre_tema: 'Álgebra' }]);

            const resultado = await montaje.servicio.getBanco(5, 7, 2);

            expect(montaje.examen.findOne).toHaveBeenCalledWith({
                where: { examen_id: 5, docente_id: 7 },
            });
            expect(montaje.materia.findOne).toHaveBeenCalledWith({
                where: { materia_id: 2, docente_id: 7 },
            });
            expect(preguntas.where).toHaveBeenCalledWith('materia.docente_id = :docenteId', { docenteId: 7 });
            expect(preguntas.andWhere).toHaveBeenCalledWith('pregunta.activo = true');
            expect(usos.where).toHaveBeenCalledWith('ep.pregunta_id IN (:...ids)', {
                ids: [11, 22],
            });
            expect(usos.andWhere).toHaveBeenCalledWith('ep.examen_id <> :examenId', {
                examenId: 5,
            });
            expect(montaje.tema.find).toHaveBeenCalledWith({
                where: { materia_id: 2 },
                order: { nombre_tema: 'ASC' },
            });
            expect(resultado).toEqual({
                materia_id: 2,
                total_banco: 2,
                preguntas: [
                    {
                        pregunta_id: 22,
                        enunciado: 'Pregunta seleccionable',
                        dificultad: 'media',
                        tipo_respuesta: 'desarrollo',
                        puntos: 3,
                        usada_en: 2,
                        incisos: [],
                        tema: { tema_id: 20, nombre_tema: 'Álgebra' },
                        materia: { materia_id: 2, nombre: 'Álgebra' },
                    },
                ],
                temas: [{ tema_id: 20, nombre_tema: 'Álgebra', disponibles: 1 }],
            });
        });

        it('rechaza evaluaciones ajenas y materias distintas a la de la evaluación', async () => {
            montaje.examen.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(EXAMEN_BORRADOR);

            await expect(montaje.servicio.getBanco(5, 99)).rejects.toBeInstanceOf(NotFoundException);
            await expect(montaje.servicio.getBanco(5, 7, 99)).rejects.toBeInstanceOf(BadRequestException);

            expect(montaje.pregunta.createQueryBuilder).not.toHaveBeenCalled();
        });
    });

    describe('guardarSeleccion', () => {
        function prepararBloqueoExamen(examen = EXAMEN_BORRADOR, porId = false) {
            let examenIdActual = examen.examen_id;
            const bloqueo = queryBuilderMock();
            bloqueo.where.mockImplementation((_condicion: string, parametros: { examenId: number }) => {
                examenIdActual = parametros.examenId;
                return bloqueo;
            });
            bloqueo.getOne.mockImplementation(async () => (porId ? { ...examen, examen_id: examenIdActual } : examen));
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            return bloqueo;
        }

        function prepararValidacionPreguntas(cantidadValida: number) {
            prepararBloqueoExamen();
            const validacion = queryBuilderMock();
            validacion.getCount.mockResolvedValue(cantidadValida);
            montaje.pregunta.createQueryBuilder.mockReturnValue(validacion);
            return validacion;
        }

        it('guarda varias preguntas en el orden recibido sin modificar los registros originales', async () => {
            const validacion = prepararValidacionPreguntas(3);
            const preguntaIds = [31, 12, 25];

            const resultado = await montaje.servicio.guardarSeleccion(
                5,
                { modo_seleccion: 'manual', pregunta_ids: preguntaIds },
                7,
            );

            expect(montaje.examen.createQueryBuilder).toHaveBeenCalledWith('examen');
            expect(montaje.examen.createQueryBuilder().setLock).toHaveBeenCalledWith('pessimistic_write');
            expect(validacion.where).toHaveBeenCalledWith('pregunta.pregunta_id IN (:...ids)', { ids: preguntaIds });
            expect(validacion.andWhere).toHaveBeenCalledWith('pregunta.activo = true');
            expect(validacion.andWhere).toHaveBeenCalledWith('materia.docente_id = :docenteId', { docenteId: 7 });
            expect(validacion.andWhere).toHaveBeenCalledWith('materia.materia_id = :materiaId', { materiaId: 1 });
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenPregunta, {
                examen_id: 5,
            });
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenTema, {
                examen_id: 5,
            });
            expect(montaje.manager.insert).toHaveBeenCalledWith(ExamenPregunta, [
                { examen_id: 5, pregunta_id: 31, orden: 1, puntaje: null },
                { examen_id: 5, pregunta_id: 12, orden: 2, puntaje: null },
                { examen_id: 5, pregunta_id: 25, orden: 3, puntaje: null },
            ]);
            expect(montaje.manager.update).toHaveBeenCalledWith(
                Examen,
                { examen_id: 5, docente_id: 7, estado: 'borrador' },
                { modo_seleccion: 'manual' },
            );
            expect(montaje.manager.update).not.toHaveBeenCalledWith(Pregunta, expect.anything(), expect.anything());
            expect(montaje.manager.delete).not.toHaveBeenCalledWith(Pregunta, expect.anything());
            expect(resultado).toEqual({
                modo_seleccion: 'manual',
                pregunta_ids: preguntaIds,
                criterios: [],
                total_preguntas: 3,
            });
        });

        it.each([
            { descripcion: 'inexistentes', preguntaId: 999 },
            { descripcion: 'inactivas', preguntaId: 18 },
            { descripcion: 'de otro docente', preguntaId: 44 },
        ])('rechaza preguntas $descripcion', async ({ preguntaId }) => {
            const validacion = prepararValidacionPreguntas(0);

            await expect(
                montaje.servicio.guardarSeleccion(5, { modo_seleccion: 'manual', pregunta_ids: [preguntaId] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(validacion.where).toHaveBeenCalledWith('pregunta.pregunta_id IN (:...ids)', { ids: [preguntaId] });
            expect(validacion.andWhere).toHaveBeenCalledWith('pregunta.activo = true');
            expect(validacion.andWhere).toHaveBeenCalledWith('materia.docente_id = :docenteId', { docenteId: 7 });
            expect(montaje.manager.delete).not.toHaveBeenCalled();
            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('rechaza IDs repetidos antes de escribir la selección', async () => {
            const validacion = prepararValidacionPreguntas(1);
            const preguntaIds = [12, 12];

            await expect(
                montaje.servicio.guardarSeleccion(5, { modo_seleccion: 'manual', pregunta_ids: preguntaIds }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(validacion.where).toHaveBeenCalledWith('pregunta.pregunta_id IN (:...ids)', { ids: preguntaIds });
            expect(montaje.manager.insert).not.toHaveBeenCalled();
            expect(montaje.manager.delete).not.toHaveBeenCalled();
        });

        it('permite asociar la misma pregunta a evaluaciones distintas', async () => {
            prepararValidacionPreguntas(1);
            prepararBloqueoExamen(EXAMEN_BORRADOR, true);

            const relaciones: {
                examen_id: number;
                pregunta_id: number;
                orden: number;
                puntaje: string | null;
            }[] = [];
            montaje.manager.insert.mockImplementation(
                async (
                    entidad: unknown,
                    filas: {
                        examen_id: number;
                        pregunta_id: number;
                        orden: number;
                        puntaje: string | null;
                    }[],
                ) => {
                    if (entidad === ExamenPregunta) relaciones.push(...filas);
                    return {};
                },
            );

            await montaje.servicio.guardarSeleccion(5, { modo_seleccion: 'manual', pregunta_ids: [21] }, 7);
            await montaje.servicio.guardarSeleccion(6, { modo_seleccion: 'manual', pregunta_ids: [21] }, 7);

            expect(relaciones).toEqual([
                { examen_id: 5, pregunta_id: 21, orden: 1, puntaje: null },
                { examen_id: 6, pregunta_id: 21, orden: 1, puntaje: null },
            ]);
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenPregunta, {
                examen_id: 5,
            });
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenPregunta, {
                examen_id: 6,
            });
            expect(montaje.manager.delete).not.toHaveBeenCalledWith(Pregunta, expect.anything());
        });

        it('rechaza guardar una selección cuando la evaluación ya no está en borrador', async () => {
            const bloqueo = prepararBloqueoExamen({
                ...EXAMEN_BORRADOR,
                estado: 'publicado',
            });

            await expect(
                montaje.servicio.guardarSeleccion(5, { modo_seleccion: 'manual', pregunta_ids: [21] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
            expect(montaje.pregunta.createQueryBuilder).not.toHaveBeenCalled();
            expect(montaje.manager.delete).not.toHaveBeenCalled();
            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('rechaza preguntas de otra materia, aunque pertenezcan al docente', async () => {
            const validacion = prepararValidacionPreguntas(0);

            await expect(
                montaje.servicio.guardarSeleccion(5, { modo_seleccion: 'manual', pregunta_ids: [21] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(validacion.andWhere).toHaveBeenCalledWith('materia.materia_id = :materiaId', { materiaId: 1 });
            expect(montaje.manager.delete).not.toHaveBeenCalled();
        });

        it('guarda criterios aleatorios solo con temas de la materia y cantidades disponibles', async () => {
            prepararBloqueoExamen();
            montaje.tema.find.mockResolvedValue([{ tema_id: 4, materia_id: 1, nombre_tema: 'Álgebra' }]);
            const disponibilidad = queryBuilderMock();
            disponibilidad.getRawMany.mockResolvedValue([
                { tema_id: '4', dificultad: 'media', total: '3' },
            ]);
            montaje.pregunta.createQueryBuilder.mockReturnValue(disponibilidad);

            const resultado = await montaje.servicio.guardarSeleccion(
                5,
                {
                    modo_seleccion: 'aleatorio',
                    criterios: [{ tema_id: 4, dificultad: 'media', cantidad: 2 }],
                },
                7,
            );

            expect(montaje.tema.find).toHaveBeenCalledWith({
                where: { tema_id: expect.anything(), materia_id: 1 },
            });
            expect(disponibilidad.where).toHaveBeenCalledWith('pregunta.tema_id IN (:...ids)', { ids: [4] });
            expect(disponibilidad.andWhere).toHaveBeenCalledWith('pregunta.activo = true');
            expect(disponibilidad.addGroupBy).toHaveBeenCalledWith('pregunta.dificultad');
            expect(montaje.manager.insert).toHaveBeenCalledWith(ExamenTema, [
                { examen_id: 5, tema_id: 4, dificultad: 'media', cantidad: 2 },
            ]);
            expect(resultado).toEqual({
                modo_seleccion: 'aleatorio',
                pregunta_ids: [],
                criterios: [{ tema_id: 4, dificultad: 'media', cantidad: 2 }],
                total_preguntas: 2,
            });
        });

        it('rechaza cantidades aleatorias superiores a las preguntas activas disponibles', async () => {
            prepararBloqueoExamen();
            montaje.tema.find.mockResolvedValue([{ tema_id: 4, materia_id: 1, nombre_tema: 'Álgebra' }]);
            const disponibilidad = queryBuilderMock();
            disponibilidad.getRawMany.mockResolvedValue([
                { tema_id: '4', dificultad: 'media', total: '1' },
            ]);
            montaje.pregunta.createQueryBuilder.mockReturnValue(disponibilidad);

            await expect(
                montaje.servicio.guardarSeleccion(
                    5,
                    {
                        modo_seleccion: 'aleatorio',
                        criterios: [{ tema_id: 4, dificultad: 'media', cantidad: 2 }],
                    },
                    7,
                ),
            ).rejects.toThrow('solo tiene 1 preguntas activas disponibles de dificultad media');

            expect(montaje.manager.insert).not.toHaveBeenCalled();
            expect(montaje.manager.delete).not.toHaveBeenCalled();
        });

        it('cuenta solo las preguntas del nivel elegido al validar la cantidad', async () => {
            prepararBloqueoExamen();
            montaje.tema.find.mockResolvedValue([{ tema_id: 4, materia_id: 1, nombre_tema: 'Álgebra' }]);
            const disponibilidad = queryBuilderMock();
            disponibilidad.getRawMany.mockResolvedValue([
                { tema_id: '4', dificultad: 'facil', total: '5' },
                { tema_id: '4', dificultad: 'media', total: '1' },
            ]);
            montaje.pregunta.createQueryBuilder.mockReturnValue(disponibilidad);

            await expect(
                montaje.servicio.guardarSeleccion(
                    5,
                    {
                        modo_seleccion: 'aleatorio',
                        criterios: [{ tema_id: 4, dificultad: 'media', cantidad: 2 }],
                    },
                    7,
                ),
            ).rejects.toThrow('solo tiene 1 preguntas activas disponibles de dificultad media');

            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('exige una dificultad válida en cada criterio aleatorio', async () => {
            prepararBloqueoExamen();

            await expect(
                montaje.servicio.guardarSeleccion(
                    5,
                    {
                        modo_seleccion: 'aleatorio',
                        criterios: [{ tema_id: 4, cantidad: 1 } as never],
                    },
                    7,
                ),
            ).rejects.toThrow('Selecciona una dificultad');

            expect(montaje.manager.insert).not.toHaveBeenCalled();
            expect(montaje.manager.delete).not.toHaveBeenCalled();
        });

        it('rechaza selecciones manuales y aleatorias vacías', async () => {
            prepararBloqueoExamen();

            await expect(
                montaje.servicio.guardarSeleccion(5, { modo_seleccion: 'manual', pregunta_ids: [] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);
            await expect(
                montaje.servicio.guardarSeleccion(5, { modo_seleccion: 'aleatorio', criterios: [] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(montaje.manager.delete).not.toHaveBeenCalled();
            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('guarda los pesos por inciso enviados con la selección', async () => {
            prepararValidacionPreguntas(1);

            const incisos = queryBuilderMock();
            incisos.getRawMany.mockResolvedValue([
                {
                    pregunta_id: '21',
                    letra: 'a',
                    puntaje_max: '2',
                    puntaje: '10',
                },
                {
                    pregunta_id: '21',
                    letra: 'b',
                    puntaje_max: '8',
                    puntaje: '10',
                },
            ]);
            montaje.inciso.createQueryBuilder.mockReturnValue(incisos);

            await montaje.servicio.guardarSeleccion(
                5,
                {
                    modo_seleccion: 'manual',
                    pregunta_ids: [21],
                    puntajes: [
                        {
                            pregunta_id: 21,
                            puntaje: 10,
                            incisos: [
                                { letra: 'a', puntaje: 8 },
                                { letra: 'b', puntaje: 2 },
                            ],
                        },
                    ],
                },
                7,
            );

            expect(montaje.manager.insert).toHaveBeenCalledWith(
                ExamenPregunta,
                [
                    {
                        examen_id: 5,
                        pregunta_id: 21,
                        orden: 1,
                        puntaje: '10',
                        puntajes_incisos: { a: 8, b: 2 },
                    },
                ],
            );
        });

        it('rechaza un desglose por inciso cuya suma no coincide con la pregunta', async () => {
            prepararValidacionPreguntas(1);

            const incisos = queryBuilderMock();
            incisos.getRawMany.mockResolvedValue([
                {
                    pregunta_id: '21',
                    letra: 'a',
                    puntaje_max: '2',
                    puntaje: '10',
                },
                {
                    pregunta_id: '21',
                    letra: 'b',
                    puntaje_max: '8',
                    puntaje: '10',
                },
            ]);
            montaje.inciso.createQueryBuilder.mockReturnValue(incisos);

            await expect(
                montaje.servicio.guardarSeleccion(
                    5,
                    {
                        modo_seleccion: 'manual',
                        pregunta_ids: [21],
                        puntajes: [
                            {
                                pregunta_id: 21,
                                puntaje: 10,
                                incisos: [
                                    { letra: 'a', puntaje: 8 },
                                    { letra: 'b', puntaje: 1 },
                                ],
                            },
                        ],
                    },
                    7,
                ),
            ).rejects.toThrow(
                'La suma de los incisos de la pregunta #21 (9) debe coincidir con su puntaje (10).',
            );

            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('conserva los pesos anteriores si el puntaje de la pregunta no cambió', async () => {
            prepararValidacionPreguntas(1);

            const incisos = queryBuilderMock();
            incisos.getRawMany.mockResolvedValue([
                {
                    pregunta_id: '21',
                    letra: 'a',
                    puntaje_max: '2',
                    puntaje: '10',
                },
                {
                    pregunta_id: '21',
                    letra: 'b',
                    puntaje_max: '8',
                    puntaje: '10',
                },
            ]);
            montaje.inciso.createQueryBuilder.mockReturnValue(incisos);
            montaje.examenPregunta.find.mockResolvedValue([
                {
                    examen_id: 5,
                    pregunta_id: 21,
                    orden: 1,
                    puntaje: '10',
                    puntajes_incisos: { a: 8, b: 2 },
                },
            ]);

            await montaje.servicio.guardarSeleccion(
                5,
                { modo_seleccion: 'manual', pregunta_ids: [21] },
                7,
            );

            expect(montaje.manager.insert).toHaveBeenCalledWith(
                ExamenPregunta,
                [
                    {
                        examen_id: 5,
                        pregunta_id: 21,
                        orden: 1,
                        puntaje: '10',
                        puntajes_incisos: { a: 8, b: 2 },
                    },
                ],
            );
        });
    });

    describe('guardarAsignacion', () => {
        it('guarda una selección individual deduplicada dentro de una transacción bloqueada', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

            montaje.paralelo.find.mockResolvedValue([{ paralelo_id: 10 }, { paralelo_id: 11 }]);

            const inscripciones = queryBuilderMock();
            inscripciones.getRawMany.mockResolvedValue([{ estudiante_id: '100', paralelo_id: '10' }]);
            montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

            const resultado = await montaje.servicio.guardarAsignacion(
                5,
                { modo_asignacion: 'estudiantes', estudiante_ids: [100, 100] },
                7,
            );

            expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
            expect(montaje.dataSource.transaction).toHaveBeenCalledTimes(1);

            expect(montaje.manager.update).toHaveBeenCalledWith(
                Examen,
                { examen_id: 5 },
                { modo_asignacion: 'estudiantes' },
            );
            expect(montaje.manager.delete).toHaveBeenCalledWith(ParaleloExamen, {
                examen_id: 5,
            });
            expect(montaje.manager.insert).toHaveBeenCalledWith(ParaleloExamen, [{ paralelo_id: 10, examen_id: 5 }]);
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenEstudiante, {
                examen_id: 5,
            });
            expect(montaje.manager.insert).toHaveBeenCalledWith(ExamenEstudiante, [
                { examen_id: 5, estudiante_id: 100 },
            ]);

            expect(resultado).toEqual({
                modo_asignacion: 'estudiantes',
                total_estudiantes: 1,
            });
        });

        it('guarda una asignación por paralelos deduplicada y cuenta solo estudiantes activos', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

            montaje.paralelo.find.mockResolvedValue([{ paralelo_id: 10 }, { paralelo_id: 11 }]);

            const conteo = queryBuilderMock();
            conteo.getRawOne.mockResolvedValue({ total: '4' });
            montaje.inscripcion.createQueryBuilder.mockReturnValue(conteo);

            const resultado = await montaje.servicio.guardarAsignacion(
                5,
                { modo_asignacion: 'paralelos', paralelo_ids: [10, 10, 11] },
                7,
            );

            expect(conteo.innerJoin).toHaveBeenCalledWith('inscripcion.estudiante', 'estudiante');
            expect(conteo.andWhere).toHaveBeenCalledWith('estudiante.activo = :activo', { activo: true });
            expect(montaje.manager.insert).toHaveBeenCalledWith(ParaleloExamen, [
                { paralelo_id: 10, examen_id: 5 },
                { paralelo_id: 11, examen_id: 5 },
            ]);
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenEstudiante, {
                examen_id: 5,
            });
            expect(resultado).toEqual({
                modo_asignacion: 'paralelos',
                total_estudiantes: 4,
            });
        });

        it('rechaza un modo de asignación desconocido antes de abrir la transacción', async () => {
            await expect(
                montaje.servicio.guardarAsignacion(5, { modo_asignacion: 'todos', estudiante_ids: [100] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(montaje.dataSource.transaction).not.toHaveBeenCalled();
            expect(montaje.examen.createQueryBuilder).not.toHaveBeenCalled();
        });

        it('rechaza una evaluación inexistente o de otro docente', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(null);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

            await expect(
                montaje.servicio.guardarAsignacion(5, { modo_asignacion: 'paralelos', paralelo_ids: [10] }, 99),
            ).rejects.toBeInstanceOf(NotFoundException);

            expect(bloqueo.where).toHaveBeenCalledWith('examen.examen_id = :examenId', { examenId: 5 });
            expect(bloqueo.andWhere).toHaveBeenCalledWith('examen.docente_id = :docenteId', { docenteId: 99 });
            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('rechaza modificar la asignación de una evaluación publicada', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue({
                ...EXAMEN_BORRADOR,
                estado: 'publicado',
            });
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

            await expect(
                montaje.servicio.guardarAsignacion(5, { modo_asignacion: 'paralelos', paralelo_ids: [10] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('rechaza paralelos que no pertenecen al docente o al periodo', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.paralelo.find.mockResolvedValue([{ paralelo_id: 10 }]);

            await expect(
                montaje.servicio.guardarAsignacion(5, { modo_asignacion: 'paralelos', paralelo_ids: [10, 99] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('rechaza selecciones vacías', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.paralelo.find.mockResolvedValue([{ paralelo_id: 10 }]);

            await expect(
                montaje.servicio.guardarAsignacion(5, { modo_asignacion: 'paralelos', paralelo_ids: [] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            await expect(
                montaje.servicio.guardarAsignacion(5, { modo_asignacion: 'estudiantes', estudiante_ids: [] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('rechaza estudiantes inactivos o fuera del ámbito del docente', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.paralelo.find.mockResolvedValue([{ paralelo_id: 10 }]);

            const inscripciones = queryBuilderMock();
            // La consulta filtra activos: el estudiante 100 no aparece.
            inscripciones.getRawMany.mockResolvedValue([]);
            montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

            await expect(
                montaje.servicio.guardarAsignacion(5, { modo_asignacion: 'estudiantes', estudiante_ids: [100] }, 7),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(inscripciones.andWhere).toHaveBeenCalledWith('estudiante.activo = :activo', { activo: true });
            expect(montaje.manager.insert).not.toHaveBeenCalled();
        });

        it('propaga errores de persistencia y revierte la transacción', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.paralelo.find.mockResolvedValue([{ paralelo_id: 10 }]);

            const conteo = queryBuilderMock();
            conteo.getRawOne.mockResolvedValue({ total: '2' });
            montaje.inscripcion.createQueryBuilder.mockReturnValue(conteo);

            montaje.manager.insert.mockRejectedValueOnce(new Error('fallo de persistencia'));

            await expect(
                montaje.servicio.guardarAsignacion(5, { modo_asignacion: 'paralelos', paralelo_ids: [10] }, 7),
            ).rejects.toThrow('fallo de persistencia');

            expect(montaje.dataSource.transaction).toHaveBeenCalledTimes(1);
        });
    });

    describe('obtenerAsignacion', () => {
        it('devuelve solo los estudiantes activos y marca los seleccionados', async () => {
            montaje.examen.findOne.mockResolvedValue({
                ...EXAMEN_BORRADOR,
                modo_asignacion: 'estudiantes',
                materia: { materia_id: 1, nombre: 'Matemática' },
                semestre: { semestre_id: 2, gestion: '2026' },
                paralelos: [{ paralelo_id: 10 }],
                estudiantes: [{ estudiante_id: 100 }],
            });
            montaje.paralelo.find.mockResolvedValue([{ paralelo_id: 10, nombre_paralelo: 'A' }]);

            const inscripciones = queryBuilderMock();
            inscripciones.getMany.mockResolvedValue([
                {
                    paralelo_id: 10,
                    estudiante: {
                        estudiante_id: 100,
                        nombre_completo: 'Ana',
                        correo_institucional: 'ana@x',
                    },
                },
                {
                    paralelo_id: 10,
                    estudiante: {
                        estudiante_id: 101,
                        nombre_completo: 'Beto',
                        correo_institucional: 'beto@x',
                    },
                },
            ]);
            montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

            const resultado = await montaje.servicio.obtenerAsignacion(5, 7);

            expect(montaje.examen.findOne).toHaveBeenCalledWith({
                where: { examen_id: 5, docente_id: 7 },
                relations: {
                    materia: true,
                    semestre: true,
                    paralelos: true,
                    estudiantes: true,
                },
            });
            expect(inscripciones.andWhere).toHaveBeenCalledWith('estudiante.activo = :activo', { activo: true });
            expect(resultado.modo_asignacion).toBe('estudiantes');
            expect(resultado.paralelos).toEqual([
                {
                    paralelo_id: 10,
                    nombre_paralelo: 'A',
                    total_estudiantes: 2,
                    seleccionado: true,
                    estudiantes: [
                        {
                            estudiante_id: 100,
                            nombre_completo: 'Ana',
                            correo_institucional: 'ana@x',
                            seleccionado: true,
                        },
                        {
                            estudiante_id: 101,
                            nombre_completo: 'Beto',
                            correo_institucional: 'beto@x',
                            seleccionado: false,
                        },
                    ],
                },
            ]);
        });

        it('rechaza una evaluación inexistente o de otro docente', async () => {
            montaje.examen.findOne.mockResolvedValue(null);

            await expect(montaje.servicio.obtenerAsignacion(5, 99)).rejects.toBeInstanceOf(NotFoundException);

            expect(montaje.paralelo.find).not.toHaveBeenCalled();
        });

        it('rechaza una evaluación sin materia asociada', async () => {
            montaje.examen.findOne.mockResolvedValue({
                ...EXAMEN_BORRADOR,
                materia_id: null,
            });

            await expect(montaje.servicio.obtenerAsignacion(5, 7)).rejects.toBeInstanceOf(BadRequestException);
        });

        it('no consulta inscripciones cuando el docente no tiene paralelos', async () => {
            montaje.examen.findOne.mockResolvedValue({
                ...EXAMEN_BORRADOR,
                materia: { materia_id: 1, nombre: 'Matemática' },
                semestre: { semestre_id: 2, gestion: '2026' },
                paralelos: [],
                estudiantes: [],
            });
            montaje.paralelo.find.mockResolvedValue([]);

            const resultado = await montaje.servicio.obtenerAsignacion(5, 7);

            expect(montaje.inscripcion.createQueryBuilder).not.toHaveBeenCalled();
            expect(resultado.paralelos).toEqual([]);
        });
    });

    describe('publicar', () => {
        function prepararPreguntas(total: number, validas: number) {
            montaje.examenPregunta.count.mockResolvedValue(total);
            const query = queryBuilderMock();
            query.getCount.mockResolvedValue(validas);
            montaje.examenPregunta.createQueryBuilder.mockReturnValue(query);

            return query;
        }

        function examenPublicable() {
            return {
                ...EXAMEN_BORRADOR,
                modo_asignacion: 'paralelos',
                modo_seleccion: 'manual',
                duracion_min: 60,
                puntaje_total: '10',
                disponible_desde: new Date(Date.now() + 60 * 60 * 1000),
                disponible_hasta: new Date(Date.now() + 3 * 60 * 60 * 1000),
                paralelos: [{ paralelo_id: 10 }],
            };
        }

        it('publica bloqueando el examen y condiciona la actualización a borrador', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.examen.findOne.mockResolvedValue(examenPublicable());

            const preguntas = prepararPreguntas(1, 1);

            const inscripciones = queryBuilderMock();
            inscripciones.getMany.mockResolvedValue([
                {
                    estudiante: { estudiante_id: 100, nombre_completo: 'Ana' },
                },
            ]);
            montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

            const resultado = await montaje.servicio.publicar(5, 7);

            expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
            expect(preguntas.innerJoin).toHaveBeenCalledWith('examenPregunta.pregunta', 'pregunta');
            expect(preguntas.andWhere).toHaveBeenCalledWith('pregunta.activo = :activo', { activo: true });
            expect(preguntas.andWhere).toHaveBeenCalledWith('materia.materia_id = :materiaId', { materiaId: 1 });
            expect(preguntas.andWhere).toHaveBeenCalledWith('materia.docente_id = :docenteId', { docenteId: 7 });
            expect(inscripciones.andWhere).toHaveBeenCalledWith('estudiante.activo = :activo', { activo: true });
            expect(montaje.manager.update).toHaveBeenCalledWith(
                Examen,
                { examen_id: 5, estado: 'borrador' },
                { estado: 'publicado' },
            );
            expect(resultado).toEqual({ examen_id: 5, estado: 'publicado' });
        });

        it('no publica si no quedan estudiantes activos asignados', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.examen.findOne.mockResolvedValue(examenPublicable());
            prepararPreguntas(1, 1);

            const inscripciones = queryBuilderMock();
            // El filtro de activos deja la lista vacía (todos inactivos).
            inscripciones.getMany.mockResolvedValue([]);
            montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

            await expect(montaje.servicio.publicar(5, 7)).rejects.toBeInstanceOf(BadRequestException);

            expect(montaje.manager.update).not.toHaveBeenCalled();
        });

        it('impide publicar si no hay preguntas manuales asociadas', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.examen.findOne.mockResolvedValue(examenPublicable());
            montaje.examenPregunta.count.mockResolvedValue(0);

            const inscripciones = queryBuilderMock();
            inscripciones.getMany.mockResolvedValue([
                {
                    estudiante: { estudiante_id: 100, nombre_completo: 'Ana' },
                },
            ]);
            montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

            const error = await montaje.servicio.publicar(5, 7).catch((razon: unknown) => razon);

            expect(error).toBeInstanceOf(BadRequestException);
            if (!(error instanceof BadRequestException)) {
                throw error instanceof Error
                    ? error
                    : new Error('Se esperaba el rechazo de publicación.');
            }
            expect(error.getResponse()).toMatchObject({
                problemas: expect.arrayContaining([
                    expect.objectContaining({
                        paso: 2,
                        mensaje: 'Agrega al menos una pregunta a la evaluación.',
                    }),
                ]),
            });
            expect(montaje.examenPregunta.createQueryBuilder).not.toHaveBeenCalled();
            expect(montaje.manager.update).not.toHaveBeenCalled();
        });

        it('en modo estudiantes solo considera seleccionados activos', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue({
                ...EXAMEN_BORRADOR,
                modo_asignacion: 'estudiantes',
            });
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.examen.findOne.mockResolvedValue({
                ...examenPublicable(),
                modo_asignacion: 'estudiantes',
                paralelos: [],
            });
            prepararPreguntas(1, 1);

            const seleccionados = queryBuilderMock();
            // El estudiante asignado está inactivo: el filtro lo excluye.
            seleccionados.getMany.mockResolvedValue([]);
            montaje.examenEstudiante.createQueryBuilder.mockReturnValue(seleccionados);

            await expect(montaje.servicio.publicar(5, 7)).rejects.toBeInstanceOf(BadRequestException);

            expect(seleccionados.innerJoinAndSelect).toHaveBeenCalledWith('examenEstudiante.estudiante', 'estudiante');
            expect(seleccionados.andWhere).toHaveBeenCalledWith('estudiante.activo = :activo', { activo: true });
            expect(montaje.manager.update).not.toHaveBeenCalled();
        });

        it('no publica si otra operación ya cambió el estado', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.examen.findOne.mockResolvedValue(examenPublicable());
            prepararPreguntas(1, 1);

            const inscripciones = queryBuilderMock();
            inscripciones.getMany.mockResolvedValue([{ estudiante: { estudiante_id: 100, nombre_completo: 'Ana' } }]);
            montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

            montaje.manager.update.mockResolvedValueOnce({ affected: 0 });

            await expect(montaje.servicio.publicar(5, 7)).rejects.toBeInstanceOf(BadRequestException);
        });

        it.each([
            {
                motivo: 'de otra materia',
                condicion: 'materia.materia_id = :materiaId',
                parametros: { materiaId: 1 },
            },
            {
                motivo: 'inactiva',
                condicion: 'pregunta.activo = :activo',
                parametros: { activo: true },
            },
            {
                motivo: 'a cargo de otro docente',
                condicion: 'materia.docente_id = :docenteId',
                parametros: { docenteId: 7 },
            },
        ])(
            'impide publicar si una pregunta asociada está $motivo',
            async ({ condicion, parametros }) => {
                const bloqueo = queryBuilderMock();
                bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
                montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
                montaje.examen.findOne.mockResolvedValue(examenPublicable());
                const preguntas = prepararPreguntas(2, 1);
                const inscripciones = queryBuilderMock();
                inscripciones.getMany.mockResolvedValue([
                    {
                        estudiante: { estudiante_id: 100, nombre_completo: 'Ana' },
                    },
                ]);
                montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

                const error = await montaje.servicio.publicar(5, 7).catch((razon: unknown) => razon);

                if (!(error instanceof BadRequestException)) {
                    throw error instanceof Error
                        ? error
                        : new Error('Se esperaba el rechazo de publicación.');
                }
                expect(error.getResponse()).toMatchObject({
                    problemas: expect.arrayContaining([
                        expect.objectContaining({
                            paso: 2,
                            mensaje:
                                'Todas las preguntas deben estar activas y pertenecer al docente y a la materia actuales de la evaluación.',
                        }),
                    ]),
                });
                expect(preguntas.andWhere).toHaveBeenCalledWith(condicion, parametros);
                expect(preguntas.andWhere).toHaveBeenCalledWith('materia.materia_id = :materiaId', { materiaId: 1 });
                expect(preguntas.andWhere).toHaveBeenCalledWith('materia.docente_id = :docenteId', { docenteId: 7 });
                expect(montaje.manager.update).not.toHaveBeenCalled();
            },
        );

        it('rechaza una evaluación inexistente o de otro docente', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(null);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

            await expect(montaje.servicio.publicar(5, 99)).rejects.toBeInstanceOf(NotFoundException);

            expect(montaje.examen.findOne).not.toHaveBeenCalled();
        });

        it('rechaza publicar una evaluación que ya no está en borrador', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue({
                ...EXAMEN_BORRADOR,
                estado: 'publicado',
            });
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

            await expect(montaje.servicio.publicar(5, 7)).rejects.toBeInstanceOf(BadRequestException);

            expect(montaje.manager.update).not.toHaveBeenCalled();
        });
    });

    describe('update', () => {
        function prepararEdicion(
            overrides: Partial<{
                examen: Record<string, unknown>;
                materiaId: number;
                paraleloId: number;
            }> = {},
        ) {
            const examen = {
                ...EXAMEN_BORRADOR,
                titulo: 'Parcial',
                instrucciones: null,
                modo_seleccion: 'manual',
                paralelos: [{ paralelo_id: 10 }],
                ...overrides.examen,
            };

            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(examen);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
            montaje.examen.findOne.mockResolvedValue(examen);

            const materiaId = overrides.materiaId ?? 1;
            const paraleloId = overrides.paraleloId ?? 10;

            montaje.materia.findOne.mockResolvedValue({
                materia_id: materiaId,
                docente_id: 7,
            });
            montaje.semestre.findOne.mockResolvedValue({
                semestre_id: 2,
                docente_id: 7,
                materias: [{ materia_id: materiaId }],
            });
            montaje.paralelo.findOne.mockResolvedValue({
                paralelo_id: paraleloId,
                docente_id: 7,
                materia_id: materiaId,
                semestre_id: 2,
            });

            jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
                examen_id: 5,
            } as never);

            return { bloqueo };
        }

        it('no reinicia la asignación si solo cambian título o instrucciones', async () => {
            const { bloqueo } = prepararEdicion();

            const resultado = await montaje.servicio.update(
                5,
                { titulo: 'Parcial actualizado', instrucciones: 'Nuevas' },
                7,
            );

            expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
            expect(bloqueo.andWhere).toHaveBeenCalledWith('examen.docente_id = :docenteId', { docenteId: 7 });
            expect(montaje.manager.delete).not.toHaveBeenCalled();
            expect(montaje.manager.insert).not.toHaveBeenCalled();
            expect(montaje.manager.update).toHaveBeenCalledTimes(1);
            expect(resultado.criterios_reiniciados).toBe(false);
            expect(resultado.preguntas_reiniciadas).toBe(false);
        });

        it('reinicia la asignación al cambiar la materia y borra los criterios', async () => {
            prepararEdicion({ materiaId: 3 });

            const resultado = await montaje.servicio.update(5, { materia_id: 3 }, 7);

            expect(montaje.manager.delete).toHaveBeenCalledWith(ParaleloExamen, {
                examen_id: 5,
            });
            expect(montaje.manager.insert).toHaveBeenCalledWith(ParaleloExamen, {
                paralelo_id: 10,
                examen_id: 5,
            });
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenEstudiante, {
                examen_id: 5,
            });
            expect(montaje.manager.update).toHaveBeenCalledWith(
                Examen,
                { examen_id: 5 },
                { modo_asignacion: 'paralelos' },
            );
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenPregunta, {
                examen_id: 5,
            });
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenTema, {
                examen_id: 5,
            });
            expect(resultado.criterios_reiniciados).toBe(true);
            expect(resultado.preguntas_reiniciadas).toBe(true);
            expect(montaje.manager.delete).not.toHaveBeenCalledWith(Pregunta, expect.anything());
        });

        it('borra los criterios aleatorios al cambiar la materia, sin modificar preguntas ni relaciones ajenas', async () => {
            prepararEdicion({
                materiaId: 3,
                examen: { modo_seleccion: 'aleatorio' },
            });

            const resultado = await montaje.servicio.update(5, { materia_id: 3 }, 7);

            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenPregunta, {
                examen_id: 5,
            });
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenTema, {
                examen_id: 5,
            });
            expect(montaje.manager.delete).not.toHaveBeenCalledWith(Pregunta, expect.anything());
            expect(resultado.preguntas_reiniciadas).toBe(true);
            expect(resultado.criterios_reiniciados).toBe(true);
        });

        it('reinicia la asignación al elegir un paralelo que no estaba asociado', async () => {
            prepararEdicion({ paraleloId: 11 });

            const resultado = await montaje.servicio.update(5, { paralelo_id: 11 }, 7);

            expect(montaje.manager.delete).toHaveBeenCalledWith(ParaleloExamen, {
                examen_id: 5,
            });
            expect(montaje.manager.insert).toHaveBeenCalledWith(ParaleloExamen, {
                paralelo_id: 11,
                examen_id: 5,
            });
            expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenEstudiante, {
                examen_id: 5,
            });
            expect(montaje.manager.delete).not.toHaveBeenCalledWith(ExamenTema, {
                examen_id: 5,
            });
            expect(resultado.criterios_reiniciados).toBe(false);
            expect(resultado.preguntas_reiniciadas).toBe(false);
        });

        it('rechaza editar una evaluación publicada dentro de la transacción', async () => {
            const { bloqueo } = prepararEdicion({
                examen: { estado: 'publicado' },
            });

            await expect(montaje.servicio.update(5, { titulo: 'Nuevo' }, 7)).rejects.toBeInstanceOf(
                BadRequestException,
            );

            expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
            expect(montaje.manager.update).not.toHaveBeenCalled();
        });

        it('rechaza una evaluación inexistente o de otro docente', async () => {
            const bloqueo = queryBuilderMock();
            bloqueo.getOne.mockResolvedValue(null);
            montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

            await expect(montaje.servicio.update(5, { titulo: 'Nuevo' }, 99)).rejects.toBeInstanceOf(NotFoundException);

            expect(montaje.examen.findOne).not.toHaveBeenCalled();
            expect(montaje.manager.update).not.toHaveBeenCalled();
        });
    });
  describe('publicar', () => {
    function examenPublicable() {
      return {
        ...EXAMEN_BORRADOR,
        modo_asignacion: 'paralelos',
        modo_seleccion: 'manual',
        duracion_min: 60,
        puntaje_total: '10',
        disponible_desde: new Date(Date.now() + 60 * 60 * 1000),
        disponible_hasta: new Date(Date.now() + 3 * 60 * 60 * 1000),
        paralelos: [{ paralelo_id: 10 }],
      };
    }

    it('publica bloqueando el examen y condiciona la actualización a borrador', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examen.findOne.mockResolvedValue(examenPublicable());

      montaje.examenPregunta.count.mockResolvedValue(1);

      const inscripciones = queryBuilderMock();
      inscripciones.getMany.mockResolvedValue([
        {
          estudiante: { estudiante_id: 100, nombre_completo: 'Ana' },
        },
      ]);
      montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

      const resultado = await montaje.servicio.publicar(5, 7);

      expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(inscripciones.andWhere).toHaveBeenCalledWith(
        'estudiante.activo = :activo',
        { activo: true },
      );
      expect(montaje.manager.update).toHaveBeenCalledWith(
        Examen,
        { examen_id: 5, estado: 'borrador' },
        { estado: 'publicado' },
      );
      expect(resultado).toEqual({ examen_id: 5, estado: 'publicado' });
    });

    it('no publica si no quedan estudiantes activos asignados', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examen.findOne.mockResolvedValue(examenPublicable());
      montaje.examenPregunta.count.mockResolvedValue(1);

      const inscripciones = queryBuilderMock();
      // El filtro de activos deja la lista vacía (todos inactivos).
      inscripciones.getMany.mockResolvedValue([]);
      montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

      await expect(
        montaje.servicio.publicar(5, 7),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('en modo estudiantes solo considera seleccionados activos', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue({
        ...EXAMEN_BORRADOR,
        modo_asignacion: 'estudiantes',
      });
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examen.findOne.mockResolvedValue({
        ...examenPublicable(),
        modo_asignacion: 'estudiantes',
        paralelos: [],
      });
      montaje.examenPregunta.count.mockResolvedValue(1);

      const seleccionados = queryBuilderMock();
      // El estudiante asignado está inactivo: el filtro lo excluye.
      seleccionados.getMany.mockResolvedValue([]);
      montaje.examenEstudiante.createQueryBuilder.mockReturnValue(
        seleccionados,
      );

      await expect(
        montaje.servicio.publicar(5, 7),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(seleccionados.innerJoinAndSelect).toHaveBeenCalledWith(
        'examenEstudiante.estudiante',
        'estudiante',
      );
      expect(seleccionados.andWhere).toHaveBeenCalledWith(
        'estudiante.activo = :activo',
        { activo: true },
      );
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('no publica si otra operación ya cambió el estado', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examen.findOne.mockResolvedValue(examenPublicable());
      montaje.examenPregunta.count.mockResolvedValue(1);

      const inscripciones = queryBuilderMock();
      inscripciones.getMany.mockResolvedValue([
        { estudiante: { estudiante_id: 100, nombre_completo: 'Ana' } },
      ]);
      montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

      montaje.manager.update.mockResolvedValueOnce({ affected: 0 });

      await expect(
        montaje.servicio.publicar(5, 7),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rechaza una evaluación inexistente o de otro docente', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(null);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

      await expect(
        montaje.servicio.publicar(5, 99),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(montaje.examen.findOne).not.toHaveBeenCalled();
    });

    it('rechaza publicar una evaluación que ya no está en borrador', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue({
        ...EXAMEN_BORRADOR,
        estado: 'publicado',
      });
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

      await expect(
        montaje.servicio.publicar(5, 7),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });
  });

  describe('publicar — validación de puntajes', () => {
    const PREGUNTA_BASE = {
      pregunta_id: '1',
      enunciado: 'Pregunta de prueba',
      dificultad: null,
      activo: true,
      tema_id: '1',
      nombre_tema: 'Algebra',
      materia_id: '1',
      materia_nombre: 'Matematica',
      puntos: '10',
      total_incisos: '2',
      incisos_sin_puntaje: '0',
      tipo_respuesta: 'opcion_unica',
    };

    function examenPublicable() {
      return {
        ...EXAMEN_BORRADOR,
        modo_asignacion: 'paralelos',
        modo_seleccion: 'manual',
        duracion_min: 60,
        puntaje_total: '10',
        disponible_desde: new Date(Date.now() + 60 * 60 * 1000),
        disponible_hasta: new Date(Date.now() + 3 * 60 * 60 * 1000),
        paralelos: [{ paralelo_id: 10 }],
      };
    }

    function prepararPublicacion(
      filaPregunta: Record<string, unknown> | null,
      puntajeTotal: string | null = '10',
    ) {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examen.findOne.mockResolvedValue({
        ...examenPublicable(),
        puntaje_total: puntajeTotal,
      });

      montaje.examenPregunta.count.mockResolvedValue(
        filaPregunta ? 1 : 0,
      );
      montaje.examenPregunta.find.mockResolvedValue(
        filaPregunta
          ? [{ examen_id: 5, pregunta_id: 1, orden: 1 }]
          : [],
      );

      const preguntas = queryBuilderMock();
      preguntas.getRawMany.mockResolvedValue(
        filaPregunta ? [filaPregunta] : [],
      );
      montaje.pregunta.createQueryBuilder.mockReturnValue(preguntas);

      const usos = queryBuilderMock();
      usos.getRawMany.mockResolvedValue([]);
      usos.getCount.mockResolvedValue(1);
      montaje.examenPregunta.createQueryBuilder.mockReturnValue(usos);

      const inscripciones = queryBuilderMock();
      inscripciones.getMany.mockResolvedValue([
        {
          estudiante: { estudiante_id: 100, nombre_completo: 'Ana' },
        },
      ]);
      montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

      return { bloqueo, preguntas, usos };
    }

    async function problemasDePublicacion() {
      try {
        await montaje.servicio.publicar(5, 7);
        throw new Error('La publicación debía bloquearse.');
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        const respuesta = (
          error as BadRequestException
        ).getResponse() as {
          problemas: { paso: number; mensaje: string }[];
        };
        return respuesta.problemas;
      }
    }

    it('publica si todas las preguntas tienen puntajes mayores que cero', async () => {
      prepararPublicacion({ ...PREGUNTA_BASE });

      const resultado = await montaje.servicio.publicar(5, 7);

      expect(resultado).toEqual({ examen_id: 5, estado: 'publicado' });
      expect(montaje.manager.update).toHaveBeenCalledWith(
        Examen,
        { examen_id: 5, estado: 'borrador' },
        { estado: 'publicado' },
      );
    });

    it('bloquea la publicación si una pregunta no tiene incisos', async () => {
      prepararPublicacion({
        ...PREGUNTA_BASE,
        puntos: '0',
        total_incisos: '0',
      });

      const problemas = await problemasDePublicacion();

      expect(problemas).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            paso: 2,
            mensaje: 'La pregunta #1 no tiene incisos.',
          }),
        ]),
      );
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('bloquea la publicación si un inciso tiene puntaje cero o negativo', async () => {
      prepararPublicacion({
        ...PREGUNTA_BASE,
        puntos: '5',
        total_incisos: '2',
        incisos_sin_puntaje: '1',
      });

      const problemas = await problemasDePublicacion();

      expect(problemas).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            paso: 2,
            mensaje: expect.stringContaining(
              'no es numérico, finito y mayor que cero',
            ),
          }),
        ]),
      );
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('bloquea la publicación si un puntaje no es numérico o no es finito', async () => {
      prepararPublicacion({
        ...PREGUNTA_BASE,
        puntos: 'NaN',
        total_incisos: '1',
      });

      const problemas = await problemasDePublicacion();

      expect(problemas).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            paso: 2,
            mensaje: expect.stringContaining(
              'no numérico o no finito',
            ),
          }),
        ]),
      );
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('bloquea una pregunta con varios incisos si uno de ellos es inválido', async () => {
      prepararPublicacion({
        ...PREGUNTA_BASE,
        puntos: '12',
        total_incisos: '3',
        incisos_sin_puntaje: '1',
      });

      const problemas = await problemasDePublicacion();

      expect(problemas).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            paso: 2,
            mensaje: expect.stringContaining('La pregunta #1'),
          }),
        ]),
      );
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('bloquea la publicación cuando el puntaje total es cero', async () => {
      prepararPublicacion({
        ...PREGUNTA_BASE,
        puntos: '0',
        total_incisos: '1',
      });

      const problemas = await problemasDePublicacion();

      expect(problemas.length).toBeGreaterThan(0);
      expect(problemas[0].paso).toBe(2);
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('bloquea la publicación si la suma no coincide con el puntaje total configurado', async () => {
      prepararPublicacion({
        ...PREGUNTA_BASE,
        puntos: '8',
      });

      const problemas = await problemasDePublicacion();

      expect(problemas).toEqual(
        expect.arrayContaining([
          {
            paso: 2,
            mensaje:
              'La suma de los puntajes de las preguntas (8) no coincide con el puntaje total configurado (10).',
          },
        ]),
      );
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('publica cuando la suma coincide con un total con decimales', async () => {
      prepararPublicacion(
        { ...PREGUNTA_BASE, puntaje: '12.5' },
        '12.5',
      );

      const resultado = await montaje.servicio.publicar(5, 7);

      expect(resultado).toEqual({ examen_id: 5, estado: 'publicado' });
      expect(montaje.manager.update).toHaveBeenCalledWith(
        Examen,
        { examen_id: 5, estado: 'borrador' },
        { estado: 'publicado' },
      );
    });

    it('bloquea la publicación si no hay puntaje total configurado', async () => {
      prepararPublicacion({ ...PREGUNTA_BASE }, null);

      const problemas = await problemasDePublicacion();

      expect(problemas).toEqual(
        expect.arrayContaining([
          {
            paso: 3,
            mensaje:
              'Define el puntaje total de la evaluación antes de publicarla.',
          },
        ]),
      );
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });
  });

  describe('publicar — instantánea del pool aleatorio', () => {
    function prepararPublicacionAleatoria({
      cantidad = 1,
      dificultadCriterio = null,
      preguntas = [
        { pregunta_id: 1, tema_id: 1, enunciado: 'Pregunta 1', activo: true },
        { pregunta_id: 2, tema_id: 1, enunciado: 'Pregunta 2', activo: true },
      ],
      incisos = [
        { pregunta_id: 1, letra: 'a', puntaje_max: '2' },
        { pregunta_id: 2, letra: 'a', puntaje_max: '2' },
      ],
      totalValidacion = preguntas.filter((pregunta) => pregunta.activo).length,
      dificultadesValidacion,
      snapshotExistente = false,
      puntajeTotal = '2',
    }: {
      cantidad?: number;
      dificultadCriterio?: string | null;
      preguntas?: {
        pregunta_id: number;
        tema_id: number;
        enunciado: string;
        activo: boolean;
        dificultad?: string | null;
      }[];
      incisos?: {
        pregunta_id: number;
        letra: string;
        puntaje_max: string;
      }[];
      totalValidacion?: number;
      dificultadesValidacion?: {
        dificultad: string | null;
        total: number;
      }[];
      snapshotExistente?: boolean;
      puntajeTotal?: string;
    } = {}) {
      const examen = {
        ...EXAMEN_BORRADOR,
        modo_asignacion: 'paralelos',
        modo_seleccion: 'aleatorio',
        duracion_min: 60,
        puntaje_total: puntajeTotal,
        disponible_desde: new Date(Date.now() + 60 * 60 * 1000),
        disponible_hasta: new Date(Date.now() + 3 * 60 * 60 * 1000),
        paralelos: [{ paralelo_id: 10 }],
      };
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(examen);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examen.findOne.mockResolvedValue(examen);

      const criterios = [
        { examen_id: 5, tema_id: 1, dificultad: dificultadCriterio, cantidad },
      ];
      montaje.examenTema.find.mockResolvedValue(criterios);
      const criteriosBloqueados = queryBuilderMock();
      criteriosBloqueados.getMany.mockResolvedValue(criterios);
      montaje.examenTema.createQueryBuilder.mockReturnValue(
        criteriosBloqueados,
      );

      const temas = [{ tema_id: 1, materia_id: 1, nombre_tema: 'Algebra' }];
      montaje.tema.find.mockResolvedValue(temas);
      const temasBloqueados = queryBuilderMock();
      temasBloqueados.getMany.mockResolvedValue(temas);
      montaje.tema.createQueryBuilder.mockReturnValue(temasBloqueados);

      const conteo = queryBuilderMock();
      const conteoPorNivel = new Map<string, number>();

      for (const pregunta of preguntas) {
        if (pregunta.activo && pregunta.dificultad) {
          conteoPorNivel.set(
            pregunta.dificultad,
            (conteoPorNivel.get(pregunta.dificultad) ?? 0) + 1,
          );
        }
      }

      conteo.getRawMany.mockResolvedValue(
        dificultadesValidacion
          ? dificultadesValidacion.map((fila) => ({
                tema_id: 1,
                dificultad: fila.dificultad,
                total: String(fila.total),
            }))
          : dificultadCriterio
            ? [...conteoPorNivel].map(([dificultad, total]) => ({
                  tema_id: 1,
                  dificultad,
                  total: String(total),
              }))
            : [{ tema_id: 1, total: String(totalValidacion) }],
      );
      const poolBloqueado = queryBuilderMock();
      poolBloqueado.getMany.mockResolvedValue(preguntas);
      montaje.pregunta.createQueryBuilder
        .mockReturnValueOnce(conteo)
        .mockReturnValueOnce(poolBloqueado);

      const incisosBloqueados = queryBuilderMock();
      incisosBloqueados.getMany.mockResolvedValue(incisos);
      montaje.inciso.createQueryBuilder.mockReturnValue(incisosBloqueados);
      montaje.snapshot.findOne.mockResolvedValue(
        snapshotExistente ? { examen_id: 5 } : null,
      );

      const inscripciones = queryBuilderMock();
      inscripciones.getMany.mockResolvedValue([
        { estudiante: { estudiante_id: 100, nombre_completo: 'Ana' } },
      ]);
      montaje.inscripcion.createQueryBuilder.mockReturnValue(inscripciones);

      return {
        bloqueo,
        criteriosBloqueados,
        temasBloqueados,
        poolBloqueado,
        incisosBloqueados,
      };
    }

    function problemasDeError(error: unknown) {
      expect(error).toBeInstanceOf(BadRequestException);
      return (error as BadRequestException).getResponse() as {
        problemas: { paso: number; mensaje: string }[];
      };
    }

    it('permite un pool parcial uniforme y conserva puntajes decimales', async () => {
      const bloqueos = prepararPublicacionAleatoria({
        cantidad: 1,
        preguntas: [
          { pregunta_id: 1, tema_id: 1, enunciado: 'Pregunta 1', activo: true },
          { pregunta_id: 2, tema_id: 1, enunciado: 'Pregunta 2', activo: true },
        ],
        incisos: [
          { pregunta_id: 1, letra: 'a', puntaje_max: '1.25' },
          { pregunta_id: 1, letra: 'b', puntaje_max: '0.75' },
          { pregunta_id: 2, letra: 'a', puntaje_max: '2.0' },
        ],
      });

      await montaje.servicio.publicar(5, 7);

      expect(bloqueos.criteriosBloqueados.setLock).toHaveBeenCalledWith(
        'pessimistic_write',
      );
      expect(bloqueos.temasBloqueados.setLock).toHaveBeenCalledWith(
        'pessimistic_write',
      );
      expect(bloqueos.poolBloqueado.setLock).toHaveBeenCalledWith(
        'pessimistic_write',
      );
      expect(bloqueos.incisosBloqueados.setLock).toHaveBeenCalledWith(
        'pessimistic_write',
      );
      expect(bloqueos.criteriosBloqueados.orderBy).toHaveBeenCalledWith(
        'examenTema.tema_id',
        'ASC',
      );
      expect(bloqueos.temasBloqueados.orderBy).toHaveBeenCalledWith(
        'tema.tema_id',
        'ASC',
      );
      expect(bloqueos.poolBloqueado.addOrderBy).toHaveBeenCalledWith(
        'pregunta.pregunta_id',
        'ASC',
      );
      expect(bloqueos.incisosBloqueados.addOrderBy).toHaveBeenCalledWith(
        'inciso.letra',
        'ASC',
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        1,
        ExamenPoolSnapshot,
        {
          examen_id: 5,
          version: 1,
          puntaje_maximo_garantizado: '2',
        },
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        2,
        ExamenPoolSnapshotTema,
        [
          {
            examen_id: 5,
            tema_id: 1,
            cantidad_seleccionada: 1,
            cantidad_candidatas: 2,
            puntaje_maximo_tema: '2',
          },
        ],
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        3,
        ExamenPoolSnapshotPregunta,
        [
          {
            examen_id: 5,
            tema_id: 1,
            pregunta_id: 1,
            puntaje_maximo_pregunta: '2',
          },
          {
            examen_id: 5,
            tema_id: 1,
            pregunta_id: 2,
            puntaje_maximo_pregunta: '2',
          },
        ],
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        4,
        ExamenPoolSnapshotInciso,
        expect.arrayContaining([
          expect.objectContaining({
            pregunta_id: 1,
            letra: 'a',
            puntaje_max: '1.25',
          }),
          expect.objectContaining({
            pregunta_id: 1,
            letra: 'b',
            puntaje_max: '0.75',
          }),
        ]),
      );
    });

    it('usa el total configurado como puntaje garantizado y lo reparte en el pool', async () => {
      prepararPublicacionAleatoria({ puntajeTotal: '3' });

      await montaje.servicio.publicar(5, 7);

      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        1,
        ExamenPoolSnapshot,
        {
          examen_id: 5,
          version: 1,
          puntaje_maximo_garantizado: '3',
        },
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        2,
        ExamenPoolSnapshotTema,
        [
          expect.objectContaining({
            cantidad_seleccionada: 1,
            cantidad_candidatas: 2,
            puntaje_maximo_tema: '3',
          }),
        ],
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        3,
        ExamenPoolSnapshotPregunta,
        [
          expect.objectContaining({
            pregunta_id: 1,
            puntaje_maximo_pregunta: '3',
          }),
          expect.objectContaining({
            pregunta_id: 2,
            puntaje_maximo_pregunta: '3',
          }),
        ],
      );
    });

    it('ignora los puntajes del banco en un pool parcial con total configurado', async () => {
      prepararPublicacionAleatoria({
        cantidad: 1,
        incisos: [
          { pregunta_id: 1, letra: 'a', puntaje_max: '2' },
          { pregunta_id: 2, letra: 'a', puntaje_max: '3' },
        ],
      });

      await montaje.servicio.publicar(5, 7);

      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        1,
        ExamenPoolSnapshot,
        expect.objectContaining({ puntaje_maximo_garantizado: '2' }),
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        2,
        ExamenPoolSnapshotTema,
        [
          expect.objectContaining({
            cantidad_seleccionada: 1,
            cantidad_candidatas: 2,
            puntaje_maximo_tema: '2',
          }),
        ],
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        3,
        ExamenPoolSnapshotPregunta,
        [
          expect.objectContaining({
            pregunta_id: 1,
            puntaje_maximo_pregunta: '2',
          }),
          expect.objectContaining({
            pregunta_id: 2,
            puntaje_maximo_pregunta: '2',
          }),
        ],
      );
    });

    it('reparte el total configurado en partes iguales cuando se selecciona todo el pool', async () => {
      prepararPublicacionAleatoria({
        cantidad: 2,
        incisos: [
          { pregunta_id: 1, letra: 'a', puntaje_max: '2' },
          { pregunta_id: 2, letra: 'a', puntaje_max: '3.5' },
        ],
        puntajeTotal: '5.5',
      });

      await montaje.servicio.publicar(5, 7);

      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        1,
        ExamenPoolSnapshot,
        expect.objectContaining({
          puntaje_maximo_garantizado: '5.5',
        }),
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        2,
        ExamenPoolSnapshotTema,
        [
          expect.objectContaining({
            cantidad_seleccionada: 2,
            cantidad_candidatas: 2,
            puntaje_maximo_tema: '5.5',
          }),
        ],
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        3,
        ExamenPoolSnapshotPregunta,
        [
          expect.objectContaining({
            pregunta_id: 1,
            puntaje_maximo_pregunta: '2.75',
          }),
          expect.objectContaining({
            pregunta_id: 2,
            puntaje_maximo_pregunta: '2.75',
          }),
        ],
      );
    });

    it('solo incluye preguntas activas en las candidatas congeladas', async () => {
      prepararPublicacionAleatoria({
        cantidad: 1,
        preguntas: [
          { pregunta_id: 1, tema_id: 1, enunciado: 'Activa', activo: true },
          { pregunta_id: 2, tema_id: 1, enunciado: 'Inactiva', activo: false },
        ],
        incisos: [{ pregunta_id: 1, letra: 'a', puntaje_max: '2' }],
      });

      await montaje.servicio.publicar(5, 7);

      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        3,
        ExamenPoolSnapshotPregunta,
        [
          {
            examen_id: 5,
            tema_id: 1,
            pregunta_id: 1,
            puntaje_maximo_pregunta: '2',
          },
        ],
      );
    });

    it('congela solo las preguntas del nivel de dificultad elegido', async () => {
      prepararPublicacionAleatoria({
        cantidad: 1,
        dificultadCriterio: 'media',
        preguntas: [
          {
            pregunta_id: 1,
            tema_id: 1,
            enunciado: 'Fácil',
            activo: true,
            dificultad: 'facil',
          },
          {
            pregunta_id: 2,
            tema_id: 1,
            enunciado: 'Media 1',
            activo: true,
            dificultad: 'media',
          },
          {
            pregunta_id: 3,
            tema_id: 1,
            enunciado: 'Media 2',
            activo: true,
            dificultad: 'media',
          },
        ],
        incisos: [
          { pregunta_id: 2, letra: 'a', puntaje_max: '2' },
          { pregunta_id: 3, letra: 'a', puntaje_max: '2' },
        ],
      });

      await montaje.servicio.publicar(5, 7);

      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        2,
        ExamenPoolSnapshotTema,
        [
          expect.objectContaining({
            tema_id: 1,
            cantidad_seleccionada: 1,
            cantidad_candidatas: 2,
          }),
        ],
      );
      expect(montaje.manager.insert).toHaveBeenNthCalledWith(
        3,
        ExamenPoolSnapshotPregunta,
        [
          {
            examen_id: 5,
            tema_id: 1,
            pregunta_id: 2,
            puntaje_maximo_pregunta: '2',
          },
          {
            examen_id: 5,
            tema_id: 1,
            pregunta_id: 3,
            puntaje_maximo_pregunta: '2',
          },
        ],
      );
    });

    it('rechaza publicar cuando no hay suficientes preguntas del nivel elegido', async () => {
      prepararPublicacionAleatoria({
        cantidad: 2,
        dificultadCriterio: 'dificil',
        preguntas: [
          {
            pregunta_id: 1,
            tema_id: 1,
            enunciado: 'Fácil',
            activo: true,
            dificultad: 'facil',
          },
          {
            pregunta_id: 2,
            tema_id: 1,
            enunciado: 'Difícil',
            activo: true,
            dificultad: 'dificil',
          },
        ],
        incisos: [
          { pregunta_id: 2, letra: 'a', puntaje_max: '2' },
        ],
        // La validación previa ve dos preguntas difíciles, pero el pool
        // bloqueado solo encuentra una: la instantánea debe revalidar.
        dificultadesValidacion: [{ dificultad: 'dificil', total: 2 }],
      });

      try {
        await montaje.servicio.publicar(5, 7);
        throw new Error('La publicación debía bloquearse.');
      } catch (error) {
        const respuesta = problemasDeError(error);
        expect(respuesta.problemas[0].mensaje).toContain(
          'solo tiene 1 preguntas activas disponibles de dificultad difícil',
        );
      }

      expect(montaje.manager.insert).not.toHaveBeenCalled();
    });

    it('revalida el pool bloqueado y rechaza una cantidad insuficiente', async () => {
      prepararPublicacionAleatoria({
        cantidad: 2,
        preguntas: [
          { pregunta_id: 1, tema_id: 1, enunciado: 'Pregunta 1', activo: true },
        ],
        incisos: [{ pregunta_id: 1, letra: 'a', puntaje_max: '2' }],
        totalValidacion: 2,
      });

      await expect(montaje.servicio.publicar(5, 7)).rejects.toBeInstanceOf(
        BadRequestException,
      );

      expect(montaje.manager.insert).not.toHaveBeenCalled();
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it.each([
      {
        incisos: [],
        mensaje: 'no tiene incisos',
      },
      {
        incisos: [{ pregunta_id: 1, letra: 'a', puntaje_max: 'NaN' }],
        mensaje: 'no es numérico, finito y mayor que cero',
      },
      {
        incisos: [{ pregunta_id: 1, letra: 'a', puntaje_max: '0' }],
        mensaje: 'no es numérico, finito y mayor que cero',
      },
      {
        incisos: [{ pregunta_id: 1, letra: 'a', puntaje_max: '-1' }],
        mensaje: 'no es numérico, finito y mayor que cero',
      },
    ])(
      'rechaza una candidata con puntaje inválido',
      async ({ incisos, mensaje }) => {
        prepararPublicacionAleatoria({
          cantidad: 1,
          preguntas: [
            {
              pregunta_id: 1,
              tema_id: 1,
              enunciado: 'Pregunta 1',
              activo: true,
            },
          ],
          incisos,
        });

        try {
          await montaje.servicio.publicar(5, 7);
          throw new Error('La publicación debía bloquearse.');
        } catch (error) {
          const respuesta = problemasDeError(error);
          expect(respuesta.problemas[0].mensaje).toContain(mensaje);
        }

        expect(montaje.manager.insert).not.toHaveBeenCalled();
        expect(montaje.manager.update).not.toHaveBeenCalled();
      },
    );

    it('no publica si falla la inserción de cualquier parte de la instantánea', async () => {
      prepararPublicacionAleatoria();
      montaje.manager.insert
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({})
        .mockRejectedValueOnce(new Error('Fallo de persistencia'));

      await expect(montaje.servicio.publicar(5, 7)).rejects.toThrow(
        'Fallo de persistencia',
      );

      expect(montaje.manager.insert).toHaveBeenCalledTimes(3);
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('rechaza una segunda publicación con snapshot existente o estado publicado', async () => {
      const { bloqueo } = prepararPublicacionAleatoria({
        snapshotExistente: true,
      });

      await expect(montaje.servicio.publicar(5, 7)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(montaje.manager.insert).not.toHaveBeenCalled();
      expect(montaje.manager.update).not.toHaveBeenCalled();

      bloqueo.getOne.mockResolvedValueOnce({
        ...EXAMEN_BORRADOR,
        estado: 'publicado',
      });
      await expect(montaje.servicio.publicar(5, 7)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(montaje.manager.insert).not.toHaveBeenCalled();
    });

    it('solo una publicación concurrente inserta la instantánea', async () => {
      const { bloqueo } = prepararPublicacionAleatoria();
      bloqueo.getOne
        .mockResolvedValueOnce(EXAMEN_BORRADOR)
        .mockResolvedValueOnce({ ...EXAMEN_BORRADOR, estado: 'publicado' });

      const resultados = await Promise.allSettled([
        montaje.servicio.publicar(5, 7),
        montaje.servicio.publicar(5, 7),
      ]);

      expect(
        resultados.filter((resultado) => resultado.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(
        resultados.filter((resultado) => resultado.status === 'rejected'),
      ).toHaveLength(1);
      expect(montaje.manager.insert).toHaveBeenCalledTimes(4);
    });

    it('impide que un guardado concurrente cambie criterios después de publicar', async () => {
      const { bloqueo } = prepararPublicacionAleatoria();
      bloqueo.getOne
        .mockResolvedValueOnce(EXAMEN_BORRADOR)
        .mockResolvedValueOnce({ ...EXAMEN_BORRADOR, estado: 'publicado' });

      const resultados = await Promise.allSettled([
        montaje.servicio.publicar(5, 7),
        montaje.servicio.guardarSeleccion(
          5,
          {
            modo_seleccion: 'aleatorio',
            criterios: [{ tema_id: 1, dificultad: 'media', cantidad: 2 }],
          },
          7,
        ),
      ]);

      expect(
        resultados.filter((resultado) => resultado.status === 'fulfilled'),
      ).toHaveLength(1);
      expect(
        resultados.filter((resultado) => resultado.status === 'rejected'),
      ).toHaveLength(1);
      expect(montaje.manager.insert).toHaveBeenCalledTimes(4);
      expect(montaje.manager.insert).not.toHaveBeenCalledWith(
        ExamenTema,
        expect.anything(),
      );
    });
  });

  describe('guardarSeleccion', () => {
    it('bloquea el examen y guarda criterios dentro de la transacción', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.tema.find.mockResolvedValue([{ tema_id: 1, materia_id: 1 }]);

      const conteo = queryBuilderMock();
      conteo.getRawMany.mockResolvedValue([
        { tema_id: 1, dificultad: 'media', total: '3' },
      ]);
      montaje.pregunta.createQueryBuilder.mockReturnValue(conteo);

      const resultado = await montaje.servicio.guardarSeleccion(
        5,
        {
          modo_seleccion: 'aleatorio',
          criterios: [{ tema_id: 1, dificultad: 'media', cantidad: 2 }],
        },
        7,
      );

      expect(montaje.dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenTema, {
        examen_id: 5,
      });
      expect(montaje.manager.insert).toHaveBeenCalledWith(ExamenTema, [
        { examen_id: 5, tema_id: 1, dificultad: 'media', cantidad: 2 },
      ]);
      expect(montaje.manager.update).toHaveBeenCalledWith(
        Examen,
        { examen_id: 5, docente_id: 7, estado: 'borrador' },
        { modo_seleccion: 'aleatorio' },
      );
      expect(resultado.total_preguntas).toBe(2);
    });

    it('no modifica criterios si el estado dejó de ser borrador', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue({
        ...EXAMEN_BORRADOR,
        estado: 'publicado',
      });
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

      await expect(
        montaje.servicio.guardarSeleccion(
          5,
          {
            modo_seleccion: 'aleatorio',
            criterios: [{ tema_id: 1, dificultad: 'media', cantidad: 1 }],
          },
          7,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(montaje.manager.delete).not.toHaveBeenCalled();
      expect(montaje.manager.insert).not.toHaveBeenCalled();
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    function prepararSeleccionManual(puntajesBanco: string[] = ['7.5', '3']) {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(EXAMEN_BORRADOR);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

      const validacion = queryBuilderMock();
      validacion.getCount.mockResolvedValue(puntajesBanco.length);
      montaje.pregunta.createQueryBuilder.mockReturnValue(validacion);

      const banco = queryBuilderMock();
      banco.getRawMany.mockResolvedValue(
        puntajesBanco.map((puntaje, indice) => ({
          pregunta_id: String(indice + 1),
          puntaje,
        })),
      );
      montaje.inciso.createQueryBuilder.mockReturnValue(banco);
    }

    it('inicializa cada pregunta con el puntaje del banco', async () => {
      prepararSeleccionManual();

      const resultado = await montaje.servicio.guardarSeleccion(
        5,
        { modo_seleccion: 'manual', pregunta_ids: [1, 2] },
        7,
      );

      expect(montaje.manager.insert).toHaveBeenCalledWith(ExamenPregunta, [
        { examen_id: 5, pregunta_id: 1, orden: 1, puntaje: '7.5' },
        { examen_id: 5, pregunta_id: 2, orden: 2, puntaje: '3' },
      ]);
      expect(resultado).toMatchObject({
        modo_seleccion: 'manual',
        pregunta_ids: [1, 2],
        total_preguntas: 2,
      });
    });

    it('respeta el puntaje propio enviado por el docente', async () => {
      prepararSeleccionManual();

      await montaje.servicio.guardarSeleccion(
        5,
        {
          modo_seleccion: 'manual',
          pregunta_ids: [1, 2],
          puntajes: [{ pregunta_id: 2, puntaje: 9.25 }],
        },
        7,
      );

      expect(montaje.manager.insert).toHaveBeenCalledWith(ExamenPregunta, [
        { examen_id: 5, pregunta_id: 1, orden: 1, puntaje: '7.5' },
        { examen_id: 5, pregunta_id: 2, orden: 2, puntaje: '9.25' },
      ]);
    });

    it('rechaza un puntaje para una pregunta que no está seleccionada', async () => {
      prepararSeleccionManual();

      await expect(
        montaje.servicio.guardarSeleccion(
          5,
          {
            modo_seleccion: 'manual',
            pregunta_ids: [1],
            puntajes: [{ pregunta_id: 99, puntaje: 2 }],
          },
          7,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(montaje.manager.insert).not.toHaveBeenCalled();
    });
  });

  describe('guardarPuntajes', () => {
    type FilaPuntaje = {
      examen_id: number;
      pregunta_id: number;
      orden: number;
      puntaje: string | null;
      puntajes_incisos?: Record<string, number> | null;
    };

    function prepararGuardado({
      puntajeTotal = '20',
      estado = 'borrador',
      modoSeleccion = 'manual',
      filas = [
        { examen_id: 5, pregunta_id: 1, orden: 1, puntaje: '4' },
        { examen_id: 5, pregunta_id: 2, orden: 2, puntaje: '6' },
      ],
      banco = [] as { pregunta_id: string; puntaje: string }[],
    }: {
      puntajeTotal?: string | null;
      estado?: string;
      modoSeleccion?: 'manual' | 'aleatorio';
      filas?: FilaPuntaje[];
      banco?: {
        pregunta_id: string;
        puntaje?: string;
        letra?: string;
        puntaje_max?: string;
      }[];
    } = {}) {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue({
        ...EXAMEN_BORRADOR,
        estado,
        modo_seleccion: modoSeleccion,
        puntaje_total: puntajeTotal,
      });
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examenPregunta.find.mockResolvedValue(filas);

      const consultaBanco = queryBuilderMock();
      consultaBanco.getRawMany.mockResolvedValue(banco);
      montaje.inciso.createQueryBuilder.mockReturnValue(consultaBanco);

      const detalle = { examen_id: 5, preguntas: [] };
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue(detalle as never);

      return { bloqueo, detalle };
    }

    it('guarda los puntajes enviados y devuelve el detalle actualizado', async () => {
      const { bloqueo, detalle } = prepararGuardado();

      const resultado = await montaje.servicio.guardarPuntajes(
        5,
        {
          puntajes: [
            { pregunta_id: 1, puntaje: 5.5 },
            { pregunta_id: 2, puntaje: 7.25 },
          ],
        },
        7,
      );

      expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 1 },
        { puntaje: '5.5' },
      );
      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 2 },
        { puntaje: '7.25' },
      );
      expect(montaje.manager.update).toHaveBeenCalledTimes(2);
      expect(montaje.servicio.findOne).toHaveBeenCalledWith(5, 7);
      expect(resultado).toBe(detalle);
    });

    it('guarda el desglose por inciso enviado al cambiar los puntajes', async () => {
      prepararGuardado({
        filas: [
          {
            examen_id: 5,
            pregunta_id: 1,
            orden: 1,
            puntaje: '10',
            puntajes_incisos: null,
          },
        ],
        banco: [
          { pregunta_id: '1', letra: 'a', puntaje_max: '4' },
          { pregunta_id: '1', letra: 'b', puntaje_max: '6' },
        ],
      });

      await montaje.servicio.guardarPuntajes(
        5,
        {
          puntajes: [
            {
              pregunta_id: 1,
              puntaje: 10,
              incisos: [
                { letra: 'a', puntaje: 8 },
                { letra: 'b', puntaje: 2 },
              ],
            },
          ],
        },
        7,
      );

      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 1 },
        { puntaje: '10', puntajes_incisos: { a: 8, b: 2 } },
      );
    });

    it('reescala los pesos por inciso si cambia el total sin nuevo desglose', async () => {
      prepararGuardado({
        filas: [
          {
            examen_id: 5,
            pregunta_id: 1,
            orden: 1,
            puntaje: '10',
            puntajes_incisos: { a: 8, b: 2 },
          },
        ],
      });

      await montaje.servicio.guardarPuntajes(
        5,
        { puntajes: [{ pregunta_id: 1, puntaje: 12 }] },
        7,
      );

      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 1 },
        { puntaje: '12', puntajes_incisos: { a: 9.6, b: 2.4 } },
      );
    });

    it('deja sin pesos el desglose si no se puede reescalar', async () => {
      prepararGuardado({
        filas: [
          {
            examen_id: 5,
            pregunta_id: 1,
            orden: 1,
            puntaje: '10',
            puntajes_incisos: { a: 9, b: 2 },
          },
        ],
      });

      await montaje.servicio.guardarPuntajes(
        5,
        { puntajes: [{ pregunta_id: 1, puntaje: 12 }] },
        7,
      );

      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 1 },
        { puntaje: '12', puntajes_incisos: null },
      );
    });

    it('permite que la suma sea exactamente el puntaje total configurado', async () => {
      prepararGuardado({ puntajeTotal: '10.5' });

      await montaje.servicio.guardarPuntajes(
        5,
        { puntajes: [{ pregunta_id: 1, puntaje: 4.5 }] },
        7,
      );

      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 1 },
        { puntaje: '4.5' },
      );
      expect(montaje.manager.update).toHaveBeenCalledTimes(1);
    });

    it('rechaza la suma que supera el puntaje total configurado', async () => {
      prepararGuardado({ puntajeTotal: '10' });

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          { puntajes: [{ pregunta_id: 1, puntaje: 4.5 }] },
          7,
        ),
      ).rejects.toThrow(
        'La suma de los puntajes de las preguntas (10.5) no puede superar el puntaje total configurado (10)',
      );

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('rechaza una pregunta que no pertenece a la evaluación', async () => {
      prepararGuardado();

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          { puntajes: [{ pregunta_id: 99, puntaje: 2 }] },
          7,
        ),
      ).rejects.toThrow('La pregunta #99 no pertenece a la evaluación.');

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('rechaza el guardado si la evaluación no tiene puntaje total configurado', async () => {
      prepararGuardado({ puntajeTotal: null });

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          { puntajes: [{ pregunta_id: 1, puntaje: 2 }] },
          7,
        ),
      ).rejects.toThrow(
        'Configure el puntaje total de la evaluación antes de guardar los puntajes de las preguntas.',
      );

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('rechaza el guardado si la evaluación dejó de ser borrador', async () => {
      prepararGuardado({ estado: 'publicado' });

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          { puntajes: [{ pregunta_id: 1, puntaje: 2 }] },
          7,
        ),
      ).rejects.toThrow(
        'Solo se pueden modificar los puntajes de una evaluación en borrador.',
      );

      expect(montaje.servicio.findOne).not.toHaveBeenCalled();
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('solo permite al docente propietario modificar los puntajes', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(null);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          { puntajes: [{ pregunta_id: 1, puntaje: 2 }] },
          99,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('valida la suma con el puntaje guardado o del banco de las preguntas omitidas', async () => {
      prepararGuardado({
        puntajeTotal: '10',
        filas: [
          { examen_id: 5, pregunta_id: 1, orden: 1, puntaje: '4' },
          { examen_id: 5, pregunta_id: 2, orden: 2, puntaje: null },
        ],
        banco: [{ pregunta_id: '2', puntaje: '6' }],
      });

      await montaje.servicio.guardarPuntajes(
        5,
        { puntajes: [{ pregunta_id: 1, puntaje: 4 }] },
        7,
      );

      expect(montaje.manager.update).toHaveBeenCalledTimes(1);
      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 1 },
        { puntaje: '4' },
      );
    });

    it('rechaza el guardado si una pregunta existente no tiene puntaje válido', async () => {
      prepararGuardado({
        filas: [
          { examen_id: 5, pregunta_id: 1, orden: 1, puntaje: '4' },
          { examen_id: 5, pregunta_id: 2, orden: 2, puntaje: null },
        ],
      });

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          { puntajes: [{ pregunta_id: 1, puntaje: 4 }] },
          7,
        ),
      ).rejects.toThrow(
        'La pregunta #2 no tiene un puntaje válido. Asigne uno mayor que cero.',
      );

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('guarda el puntaje uniforme de cada tema en modo aleatorio', async () => {
      prepararGuardado({
        modoSeleccion: 'aleatorio',
        puntajeTotal: '20',
      });
      montaje.examenTema.find.mockResolvedValue([
        { tema_id: 1, cantidad: 2 },
        { tema_id: 2, cantidad: 3 },
      ]);

      await montaje.servicio.guardarPuntajes(
        5,
        {
          puntajes_temas: [
            { tema_id: 1, puntaje: 4 },
            { tema_id: 2, puntaje: 4 },
          ],
        },
        7,
      );

      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenTema,
        { examen_id: 5, tema_id: 1 },
        { puntaje_por_pregunta: '4' },
      );
      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenTema,
        { examen_id: 5, tema_id: 2 },
        { puntaje_por_pregunta: '4' },
      );
      expect(montaje.manager.update).toHaveBeenCalledTimes(2);
    });

    it('rechaza los puntajes aleatorios cuya suma no coincide con el total', async () => {
      prepararGuardado({
        modoSeleccion: 'aleatorio',
        puntajeTotal: '20',
      });
      montaje.examenTema.find.mockResolvedValue([
        { tema_id: 1, cantidad: 2 },
        { tema_id: 2, cantidad: 3 },
      ]);

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          {
            puntajes_temas: [
              { tema_id: 1, puntaje: 4 },
              { tema_id: 2, puntaje: 3 },
            ],
          },
          7,
        ),
      ).rejects.toThrow(
        'La suma de los puntajes por pregunta de los temas (17) debe coincidir con el puntaje total configurado (20).',
      );

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('rechaza los puntajes aleatorios si falta algún tema', async () => {
      prepararGuardado({
        modoSeleccion: 'aleatorio',
        puntajeTotal: '20',
      });
      montaje.examenTema.find.mockResolvedValue([
        { tema_id: 1, cantidad: 2 },
        { tema_id: 2, cantidad: 3 },
      ]);

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          { puntajes_temas: [{ tema_id: 1, puntaje: 4 }] },
          7,
        ),
      ).rejects.toThrow(
        'Debe indicar el puntaje por pregunta de todos los temas de la evaluación.',
      );

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('rechaza un puntaje aleatorio con más de 6 decimales', async () => {
      prepararGuardado({
        modoSeleccion: 'aleatorio',
        puntajeTotal: '20',
      });
      montaje.examenTema.find.mockResolvedValue([
        { tema_id: 1, cantidad: 10 },
      ]);

      await expect(
        montaje.servicio.guardarPuntajes(
          5,
          { puntajes_temas: [{ tema_id: 1, puntaje: 0.1234567 }] },
          7,
        ),
      ).rejects.toThrow(
        'El puntaje por pregunta del tema #1 debe ser un número mayor que cero con un máximo de 6 decimales.',
      );

      expect(montaje.manager.update).not.toHaveBeenCalled();
    });
  });

  describe('obtenerResumen', () => {
    it('no carga preguntas actuales para una evaluación aleatoria publicada', async () => {
      Object.defineProperty(montaje.servicio, 'consultar', {
        value: jest.fn().mockResolvedValue([
          {
            ...EXAMEN_BORRADOR,
            estado: 'publicado',
            modo_seleccion: 'aleatorio',
          },
        ]),
      });

      const resultado = await montaje.servicio.findOne(5, 7);

      expect(resultado.pregunta_ids).toEqual([]);
      expect(resultado.preguntas).toEqual([]);
      expect(montaje.examenPregunta.find).not.toHaveBeenCalled();
      expect(montaje.pregunta.createQueryBuilder).not.toHaveBeenCalled();
      expect(montaje.inciso.createQueryBuilder).not.toHaveBeenCalled();
    });

    function prepararCriterios(
      filas: {
        tema_id: number;
        cantidad: number;
        tema: { nombre_tema: string };
        dificultad?: string | null;
      }[] = [
        {
          tema_id: 1,
          cantidad: 2,
          tema: { nombre_tema: 'Algebra' },
        },
      ],
    ) {
      const criterios = queryBuilderMock();
      criterios.getMany.mockResolvedValue(filas);
      montaje.examenTema.createQueryBuilder.mockReturnValue(criterios);
      return criterios;
    }

    function prepararPreguntasAleatorias(
      preguntas: {
        pregunta_id: number;
        tema_id: number;
        enunciado: string;
        activo: boolean;
        dificultad?: string | null;
      }[],
      incisos: {
        pregunta_id: number;
        letra: string;
        puntaje_max: string;
      }[],
    ) {
      const consultaPreguntas = queryBuilderMock();
      consultaPreguntas.getMany.mockResolvedValue(preguntas);
      montaje.pregunta.createQueryBuilder.mockReturnValue(consultaPreguntas);

      const consultaIncisos = queryBuilderMock();
      consultaIncisos.getMany.mockResolvedValue(incisos);
      montaje.inciso.createQueryBuilder.mockReturnValue(consultaIncisos);
    }

    function prepararInstantanea(
      datos: {
        total: string;
        temas: {
          tema_id: number;
          cantidad_seleccionada: number;
          cantidad_candidatas: number;
          puntaje_maximo_tema: string;
        }[];
        preguntas: {
          pregunta_id: number;
          tema_id: number;
          puntaje_maximo_pregunta: string;
        }[];
        incisos?: {
          pregunta_id: number;
          tema_id: number;
          letra: string;
          puntaje_max: string;
        }[];
      },
    ) {
      montaje.snapshot.findOne.mockResolvedValue({
        examen_id: 5,
        version: 1,
        puntaje_maximo_garantizado: datos.total,
      });
      montaje.snapshotTema.find.mockResolvedValue(
        datos.temas.map((tema) => ({ examen_id: 5, ...tema })),
      );
      montaje.snapshotPregunta.find.mockResolvedValue(
        datos.preguntas.map((pregunta) => ({
          examen_id: 5,
          ...pregunta,
        })),
      );
      montaje.snapshotInciso.find.mockResolvedValue(
        (datos.incisos ?? []).map((inciso) => ({
          examen_id: 5,
          ...inciso,
        })),
      );
    }

    it('deriva el total y la distribucion por tema de las preguntas guardadas', async () => {
      prepararCriterios();
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        modo_seleccion: 'manual',
        paralelos: [],
        total_preguntas: 2,
        preguntas: [
          {
            pregunta_id: 1,
            enunciado: 'Pregunta con tres incisos',
            puntos: 12,
            total_incisos: 3,
            incisos_sin_puntaje: 0,
            tema: { tema_id: 1, nombre_tema: 'Algebra' },
          },
          {
            pregunta_id: 2,
            enunciado: 'Pregunta con dos incisos',
            puntos: 7.5,
            total_incisos: 2,
            incisos_sin_puntaje: 0,
            tema: { tema_id: 1, nombre_tema: 'Algebra' },
          },
        ],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes.origen).toBe('seleccion');
      expect(resultado.puntajes.disponible).toBe(true);
      expect(resultado.puntajes.puntaje_total).toBe(19.5);
      expect(resultado.puntajes.temas).toEqual([
        {
          tema_id: 1,
          nombre_tema: 'Algebra',
          cantidad_candidatas: 2,
          cantidad_seleccionada: 2,
          puntaje_maximo: 19.5,
          garantizado: true,
          motivo: null,
          detalle: null,
        },
      ]);
      expect(resultado.puntajes.preguntas).toEqual([
        expect.objectContaining({ pregunta_id: 1, puntaje_maximo: 12 }),
        expect.objectContaining({ pregunta_id: 2, puntaje_maximo: 7.5 }),
      ]);
      expect(resultado.preguntas[0].puntos).toBe(12);
      expect(resultado.preguntas[1].puntos).toBe(7.5);
      expect(resultado.puntajes.preguntas_sin_puntaje).toEqual([]);
      expect(resultado.criterios).toEqual([
        { tema_id: 1, nombre_tema: 'Algebra', dificultad: null, cantidad: 2 },
      ]);
    });

    it('usa el puntaje propio de cada pregunta guardada en la evaluación', async () => {
      prepararCriterios();
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        modo_seleccion: 'manual',
        paralelos: [],
        total_preguntas: 2,
        preguntas: [
          {
            pregunta_id: 1,
            enunciado: 'Pregunta del banco de 12',
            puntos: 12,
            puntaje: 4,
            total_incisos: 3,
            incisos_sin_puntaje: 0,
            tema: { tema_id: 1, nombre_tema: 'Algebra' },
          },
          {
            pregunta_id: 2,
            enunciado: 'Pregunta del banco de 7.5',
            puntos: 7.5,
            puntaje: 10,
            total_incisos: 2,
            incisos_sin_puntaje: 0,
            tema: { tema_id: 1, nombre_tema: 'Algebra' },
          },
        ],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes.puntaje_total).toBe(14);
      expect(resultado.puntajes.temas[0].puntaje_maximo).toBe(14);
      expect(resultado.puntajes.preguntas).toEqual([
        expect.objectContaining({ pregunta_id: 1, puntaje_maximo: 4 }),
        expect.objectContaining({ pregunta_id: 2, puntaje_maximo: 10 }),
      ]);
    });

    it('garantiza el puntaje de un borrador aleatorio parcial uniforme', async () => {
      prepararCriterios([
        {
          tema_id: 1,
          cantidad: 1,
          tema: { nombre_tema: 'Algebra' },
        },
      ]);
      prepararPreguntasAleatorias(
        [
          {
            pregunta_id: 1,
            tema_id: 1,
            enunciado: 'Pregunta A',
            activo: true,
          },
          {
            pregunta_id: 2,
            tema_id: 1,
            enunciado: 'Pregunta B',
            activo: true,
          },
        ],
        [
          { pregunta_id: 1, letra: 'a', puntaje_max: '5' },
          { pregunta_id: 2, letra: 'a', puntaje_max: '5' },
        ],
      );
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        modo_seleccion: 'aleatorio',
        paralelos: [],
        total_preguntas: 1,
        preguntas: [],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes).toMatchObject({
        origen: 'calculo_previo',
        disponible: true,
        puntaje_total: 5,
        motivo: null,
      });
      expect(resultado.puntajes.temas).toEqual([
        {
          tema_id: 1,
          nombre_tema: 'Algebra',
          cantidad_candidatas: 2,
          cantidad_seleccionada: 1,
          puntaje_maximo: 5,
          garantizado: true,
          motivo: null,
          detalle: null,
          puntaje_por_pregunta: 5,
        },
      ]);
      expect(resultado.puntajes.preguntas).toHaveLength(2);
      expect(resultado.total_preguntas).toBe(1);
    });

    it('limita el cálculo previo a las preguntas del nivel elegido', async () => {
      prepararCriterios([
        {
          tema_id: 1,
          cantidad: 1,
          tema: { nombre_tema: 'Algebra' },
          dificultad: 'media',
        },
      ]);
      prepararPreguntasAleatorias(
        [
          {
            pregunta_id: 1,
            tema_id: 1,
            enunciado: 'Fácil',
            activo: true,
            dificultad: 'facil',
          },
          {
            pregunta_id: 2,
            tema_id: 1,
            enunciado: 'Media 1',
            activo: true,
            dificultad: 'media',
          },
          {
            pregunta_id: 3,
            tema_id: 1,
            enunciado: 'Media 2',
            activo: true,
            dificultad: 'media',
          },
        ],
        [
          { pregunta_id: 1, letra: 'a', puntaje_max: '9' },
          { pregunta_id: 2, letra: 'a', puntaje_max: '4' },
          { pregunta_id: 3, letra: 'a', puntaje_max: '4' },
        ],
      );
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        modo_seleccion: 'aleatorio',
        paralelos: [],
        total_preguntas: 1,
        preguntas: [],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes).toMatchObject({
        origen: 'calculo_previo',
        disponible: true,
        puntaje_total: 4,
        motivo: null,
      });
      expect(resultado.puntajes.temas[0]).toMatchObject({
        cantidad_candidatas: 2,
        cantidad_seleccionada: 1,
        puntaje_maximo: 4,
        garantizado: true,
      });
      expect(
        resultado.puntajes.preguntas.map((pregunta) => pregunta.pregunta_id),
      ).toEqual([2, 3]);
      expect(resultado.criterios).toEqual([
        {
          tema_id: 1,
          nombre_tema: 'Algebra',
          dificultad: 'media',
          cantidad: 1,
        },
      ]);
    });

    it('suma todo el pool cuando el borrador aleatorio selecciona todas las candidatas', async () => {
      prepararCriterios([
        {
          tema_id: 1,
          cantidad: 2,
          tema: { nombre_tema: 'Algebra' },
        },
      ]);
      prepararPreguntasAleatorias(
        [
          {
            pregunta_id: 1,
            tema_id: 1,
            enunciado: 'Pregunta A',
            activo: true,
          },
          {
            pregunta_id: 2,
            tema_id: 1,
            enunciado: 'Pregunta B',
            activo: true,
          },
        ],
        [
          { pregunta_id: 1, letra: 'a', puntaje_max: '3' },
          { pregunta_id: 2, letra: 'a', puntaje_max: '7' },
        ],
      );
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        modo_seleccion: 'aleatorio',
        paralelos: [],
        total_preguntas: 2,
        preguntas: [],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes.disponible).toBe(true);
      expect(resultado.puntajes.puntaje_total).toBe(10);
      expect(resultado.puntajes.temas[0]).toMatchObject({
        cantidad_candidatas: 2,
        cantidad_seleccionada: 2,
        puntaje_maximo: 10,
        garantizado: true,
      });
    });

    it('no presenta total en una seleccion parcial con puntajes diferentes', async () => {
      prepararCriterios([
        {
          tema_id: 1,
          cantidad: 1,
          tema: { nombre_tema: 'Algebra' },
        },
      ]);
      prepararPreguntasAleatorias(
        [
          {
            pregunta_id: 1,
            tema_id: 1,
            enunciado: 'Pregunta A',
            activo: true,
          },
          {
            pregunta_id: 2,
            tema_id: 1,
            enunciado: 'Pregunta B',
            activo: true,
          },
        ],
        [
          { pregunta_id: 1, letra: 'a', puntaje_max: '3' },
          { pregunta_id: 2, letra: 'a', puntaje_max: '7' },
        ],
      );
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        modo_seleccion: 'aleatorio',
        paralelos: [],
        total_preguntas: 1,
        preguntas: [],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes.disponible).toBe(false);
      expect(resultado.puntajes.puntaje_total).toBeNull();
      expect(resultado.puntajes.motivo).toBe('puntajes_no_uniformes');
      expect(resultado.puntajes.detalle).toContain('puntajes máximos diferentes');
      expect(resultado.puntajes.temas[0]).toMatchObject({
        cantidad_candidatas: 2,
        cantidad_seleccionada: 1,
        puntaje_maximo: null,
        garantizado: false,
        motivo: 'puntajes_no_uniformes',
      });
    });

    it('lee los valores definitivos de la instantanea al estar publicada', async () => {
      prepararCriterios([
        {
          tema_id: 1,
          cantidad: 2,
          tema: { nombre_tema: 'Algebra' },
        },
      ]);
      prepararInstantanea({
        total: '20',
        temas: [
          {
            tema_id: 1,
            cantidad_seleccionada: 2,
            cantidad_candidatas: 3,
            puntaje_maximo_tema: '20',
          },
        ],
        preguntas: [
          {
            pregunta_id: 11,
            tema_id: 1,
            puntaje_maximo_pregunta: '10',
          },
          {
            pregunta_id: 12,
            tema_id: 1,
            puntaje_maximo_pregunta: '10',
          },
          {
            pregunta_id: 13,
            tema_id: 1,
            puntaje_maximo_pregunta: '10',
          },
        ],
        incisos: [
          {
            pregunta_id: 11,
            tema_id: 1,
            letra: 'a',
            puntaje_max: '10',
          },
        ],
      });
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        estado: 'publicado',
        modo_seleccion: 'aleatorio',
        paralelos: [],
        total_preguntas: 99,
        preguntas: [],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes).toMatchObject({
        origen: 'instantanea',
        disponible: true,
        puntaje_total: 20,
        motivo: null,
      });
      expect(resultado.puntajes.temas).toEqual([
        {
          tema_id: 1,
          nombre_tema: 'Algebra',
          cantidad_candidatas: 3,
          cantidad_seleccionada: 2,
          puntaje_maximo: 20,
          garantizado: true,
          motivo: null,
          detalle: null,
          puntaje_por_pregunta: 10,
        },
      ]);
      expect(resultado.puntajes.preguntas).toHaveLength(3);
      expect(resultado.puntajes.preguntas[0]).toMatchObject({
        pregunta_id: 11,
        puntaje_maximo: 10,
        incisos: [{ letra: 'a', puntaje_max: 10 }],
      });
      expect(resultado.total_preguntas).toBe(2);
      expect(resultado.criterios).toEqual([
        { tema_id: 1, nombre_tema: 'Algebra', dificultad: null, cantidad: 2 },
      ]);
      // No se consultan las preguntas activas para reconstruir la instantánea.
      expect(montaje.pregunta.createQueryBuilder).not.toHaveBeenCalled();
      expect(montaje.inciso.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('no recalcula el resumen publicado cuando cambian los datos de origen', async () => {
      prepararCriterios();
      prepararInstantanea({
        total: '18',
        temas: [
          {
            tema_id: 1,
            cantidad_seleccionada: 2,
            cantidad_candidatas: 2,
            puntaje_maximo_tema: '18',
          },
        ],
        preguntas: [
          {
            pregunta_id: 11,
            tema_id: 1,
            puntaje_maximo_pregunta: '9',
          },
          {
            pregunta_id: 12,
            tema_id: 1,
            puntaje_maximo_pregunta: '9',
          },
        ],
      });
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        estado: 'publicado',
        modo_seleccion: 'aleatorio',
        paralelos: [],
        total_preguntas: 2,
        // Simula que el origen cambió después de publicar.
        preguntas: [
          {
            pregunta_id: 11,
            enunciado: 'Pregunta modificada',
            puntos: 100,
            total_incisos: 1,
            incisos_sin_puntaje: 0,
            tema: { tema_id: 1, nombre_tema: 'Algebra' },
          },
        ],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes.puntaje_total).toBe(18);
      expect(resultado.puntajes.temas[0].puntaje_maximo).toBe(18);
      expect(resultado.puntajes.preguntas).toEqual([
        expect.objectContaining({ pregunta_id: 11, puntaje_maximo: 9 }),
        expect.objectContaining({ pregunta_id: 12, puntaje_maximo: 9 }),
      ]);
    });

    it('no inventa un total publicado si falta la instantanea', async () => {
      prepararCriterios();
      montaje.snapshot.findOne.mockResolvedValue(null);
      jest.spyOn(montaje.servicio, 'findOne').mockResolvedValue({
        ...EXAMEN_BORRADOR,
        estado: 'publicado',
        modo_seleccion: 'aleatorio',
        paralelos: [],
        total_preguntas: 0,
        preguntas: [],
        criterios: [],
      } as never);

      const resultado = await montaje.servicio.obtenerResumen(5, 7);

      expect(resultado.puntajes).toMatchObject({
        origen: 'instantanea',
        disponible: false,
        puntaje_total: null,
        motivo: 'sin_instantanea',
      });
      expect(resultado.puntajes.temas).toEqual([]);
    });
  });

  describe('update', () => {
    function prepararEdicion(
      overrides: Partial<{
        examen: Record<string, unknown>;
        materiaId: number;
        paraleloId: number;
      }> = {},
    ) {
      const examen = {
        ...EXAMEN_BORRADOR,
        titulo: 'Parcial',
        instrucciones: null,
        modo_seleccion: 'manual',
        paralelos: [{ paralelo_id: 10 }],
        ...overrides.examen,
      };

      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(examen);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examen.findOne.mockResolvedValue(examen);

      const materiaId = overrides.materiaId ?? 1;
      const paraleloId = overrides.paraleloId ?? 10;

      montaje.materia.findOne.mockResolvedValue({
        materia_id: materiaId,
        docente_id: 7,
      });
      montaje.semestre.findOne.mockResolvedValue({
        semestre_id: 2,
        docente_id: 7,
        materias: [{ materia_id: materiaId }],
      });
      montaje.paralelo.findOne.mockResolvedValue({
        paralelo_id: paraleloId,
        docente_id: 7,
        materia_id: materiaId,
        semestre_id: 2,
      });

      jest
        .spyOn(montaje.servicio, 'findOne')
        .mockResolvedValue({ examen_id: 5 } as never);

      return { bloqueo };
    }

    it('no reinicia la asignación si solo cambian título o instrucciones', async () => {
      const { bloqueo } = prepararEdicion();

      const resultado = await montaje.servicio.update(
        5,
        { titulo: 'Parcial actualizado', instrucciones: 'Nuevas' },
        7,
      );

      expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(bloqueo.andWhere).toHaveBeenCalledWith(
        'examen.docente_id = :docenteId',
        { docenteId: 7 },
      );
      expect(montaje.manager.delete).not.toHaveBeenCalled();
      expect(montaje.manager.insert).not.toHaveBeenCalled();
      expect(montaje.manager.update).toHaveBeenCalledTimes(1);
      expect(resultado.criterios_reiniciados).toBe(false);
    });

    it('reinicia la asignación al cambiar la materia y borra los criterios', async () => {
      prepararEdicion({ materiaId: 3 });

      const resultado = await montaje.servicio.update(5, { materia_id: 3 }, 7);

      expect(montaje.manager.delete).toHaveBeenCalledWith(ParaleloExamen, {
        examen_id: 5,
      });
      expect(montaje.manager.insert).toHaveBeenCalledWith(ParaleloExamen, {
        paralelo_id: 10,
        examen_id: 5,
      });
      expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenEstudiante, {
        examen_id: 5,
      });
      expect(montaje.manager.update).toHaveBeenCalledWith(
        Examen,
        { examen_id: 5 },
        { modo_asignacion: 'paralelos' },
      );
      expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenTema, {
        examen_id: 5,
      });
      expect(resultado.criterios_reiniciados).toBe(true);
    });

    it('reinicia la asignación al elegir un paralelo que no estaba asociado', async () => {
      prepararEdicion({ paraleloId: 11 });

      const resultado = await montaje.servicio.update(5, { paralelo_id: 11 }, 7);

      expect(montaje.manager.delete).toHaveBeenCalledWith(ParaleloExamen, {
        examen_id: 5,
      });
      expect(montaje.manager.insert).toHaveBeenCalledWith(ParaleloExamen, {
        paralelo_id: 11,
        examen_id: 5,
      });
      expect(montaje.manager.delete).toHaveBeenCalledWith(ExamenEstudiante, {
        examen_id: 5,
      });
      expect(montaje.manager.delete).not.toHaveBeenCalledWith(ExamenTema, {
        examen_id: 5,
      });
      expect(resultado.criterios_reiniciados).toBe(false);
    });

    it('rechaza editar una evaluación publicada dentro de la transacción', async () => {
      const { bloqueo } = prepararEdicion({
        examen: { estado: 'publicado' },
      });

      await expect(
        montaje.servicio.update(5, { titulo: 'Nuevo' }, 7),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(bloqueo.setLock).toHaveBeenCalledWith('pessimistic_write');
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });

    it('rechaza una evaluación inexistente o de otro docente', async () => {
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(null);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);

      await expect(
        montaje.servicio.update(5, { titulo: 'Nuevo' }, 99),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(montaje.examen.findOne).not.toHaveBeenCalled();
      expect(montaje.manager.update).not.toHaveBeenCalled();
    });
  });

  describe('guardarConfiguracion — reparto automático en modo manual', () => {
    const DTO = {
      orden_preguntas: 'definido',
      duracion_min: 60,
      disponible_desde: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      disponible_hasta: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
      modo_entrega_nota: 'al_publicar',
      puntaje_total: 100,
    };

    function preparar({
      modoSeleccion = 'manual',
      puntajeAnterior = '10',
      filas = [
        {
          pregunta_id: 1,
          orden: 1,
          puntaje: '10',
          puntajes_incisos: { a: 6, b: 4 },
        },
        { pregunta_id: 2, orden: 2, puntaje: '10', puntajes_incisos: null },
        { pregunta_id: 3, orden: 3, puntaje: '10', puntajes_incisos: null },
      ],
    }: {
      modoSeleccion?: 'manual' | 'aleatorio';
      puntajeAnterior?: string | null;
      filas?: {
        pregunta_id: number;
        orden: number;
        puntaje: string;
        puntajes_incisos: Record<string, number> | null;
      }[];
    } = {}) {
      const examen = {
        ...EXAMEN_BORRADOR,
        modo_seleccion: modoSeleccion,
        puntaje_total: puntajeAnterior,
        bloquear_primer_cambio_pestana: false,
      };
      const bloqueo = queryBuilderMock();
      bloqueo.getOne.mockResolvedValue(examen);
      montaje.examen.createQueryBuilder.mockReturnValue(bloqueo);
      montaje.examenPregunta.find.mockResolvedValue(filas);
      jest
        .spyOn(montaje.servicio, 'findOne')
        .mockResolvedValue({ examen_id: 5 } as never);

      return { bloqueo };
    }

    it('reparte el total en partes iguales al definir el puntaje en modo manual', async () => {
      preparar();

      await montaje.servicio.guardarConfiguracion(
        5,
        DTO as never,
        7,
      );

      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 1 },
        { puntaje: '33.34', puntajes_incisos: { a: 20, b: 13.34 } },
      );
      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 2 },
        { puntaje: '33.33', puntajes_incisos: null },
      );
      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 3 },
        { puntaje: '33.33', puntajes_incisos: null },
      );
    });

    it('conserva los puntajes editados si el total no cambia', async () => {
      preparar({ puntajeAnterior: '100' });

      await montaje.servicio.guardarConfiguracion(
        5,
        DTO as never,
        7,
      );

      expect(montaje.manager.update).not.toHaveBeenCalledWith(
        ExamenPregunta,
        expect.anything(),
        expect.anything(),
      );
    });

    it('no redistribuye en modo aleatorio', async () => {
      preparar({ modoSeleccion: 'aleatorio' });

      await montaje.servicio.guardarConfiguracion(
        5,
        DTO as never,
        7,
      );

      expect(montaje.manager.update).not.toHaveBeenCalledWith(
        ExamenPregunta,
        expect.anything(),
        expect.anything(),
      );
    });

    it('descarta un desglose por inciso que no cuadra y lo deja sin pesos', async () => {
      preparar({
        filas: [
          {
            pregunta_id: 1,
            orden: 1,
            puntaje: '10',
            puntajes_incisos: { a: 1, b: 1 },
          },
        ],
      });

      await montaje.servicio.guardarConfiguracion(
        5,
        DTO as never,
        7,
      );

      expect(montaje.manager.update).toHaveBeenCalledWith(
        ExamenPregunta,
        { examen_id: 5, pregunta_id: 1 },
        { puntaje: '100', puntajes_incisos: null },
      );
    });

    it('rechaza un total que no alcanza para dar un puntaje positivo a cada pregunta', async () => {
      preparar();

      await expect(
        montaje.servicio.guardarConfiguracion(
          5,
          { ...DTO, puntaje_total: 0.02 } as never,
          7,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(montaje.manager.update).not.toHaveBeenCalledWith(
        ExamenPregunta,
        expect.anything(),
        expect.anything(),
      );
    });
  });
});
