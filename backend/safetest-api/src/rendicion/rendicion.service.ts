import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomInt } from 'node:crypto';
import { DataSource, In } from 'typeorm';
import type { EntityManager } from 'typeorm';

import { AsignacionPregunta } from '../asignacionpregunta/entity/asignacionpregunta.entity';
import { ExamenPregunta } from '../examenpregunta/entity/examenpregunta.entity';
import { FormulaElegida } from '../formulaelegida/entity/formulaelegida.entity';
import { Inciso } from '../inciso/entity/inciso.entity';
import { ModeloFormula } from '../modeloformula/entity/modeloformula.entity';
import { Opcion } from '../opcion/entity/opcion.entity';
import { OpcionMarcada } from '../opcionmarcada/entity/opcionmarcada.entity';
import { Inscripcion } from '../inscripcion/entity/inscripcion.entity';
import { ParaleloExamen } from '../paraleloexamen/entity/paraleloexamen.entity';
import { Pregunta } from '../pregunta/entity/pregunta.entity';
import { PreguntaModelo } from '../preguntamodelo/entity/preguntamodelo.entity';
import { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import { RespuestaModelo } from '../respuestamodelo/entity/respuestamodelo.entity';
import { ExamenAccesoService } from '../examen/examen-acceso.service';
import { CorreccionRendicionService } from '../reglacorreccion/correccion-rendicion.service';
import { ExamenPoolSnapshot } from '../examenpoolsnapshot/entity/examen-pool-snapshot.entity';
import { ExamenPoolSnapshotPregunta } from '../examenpoolsnapshot/entity/examen-pool-snapshot-pregunta.entity';
import { ExamenPoolSnapshotTema } from '../examenpoolsnapshot/entity/examen-pool-snapshot-tema.entity';
import { Rendicion } from './entity/rendicion.entity';
import type { IniciarRendicionDto } from './dto/iniciar-rendicion.dto';
import type { GuardarRespuestaEstudianteDto } from './dto/guardar-respuesta-estudiante.dto';
import type {
  IncisoRendicionEstudianteDto,
  ModeloPermitidoRendicionDto,
  PreguntaRendicionEstudianteDto,
  PreguntasRendicionEstudianteDto,
  ProcedimientoRendicionDto,
} from './dto/preguntas-rendicion-estudiante.dto';
import type { RendicionEstudianteDto } from './dto/rendicion-estudiante.dto';
import type { RendicionFinalizadaEstudianteDto } from './dto/rendicion-finalizada-estudiante.dto';
import type { RespuestaGuardadaEstudianteDto } from './dto/respuesta-guardada-estudiante.dto';
import { incisoRespondido } from './validacion-respuesta';
import { EjercicioCodigo } from '../programacion/entity/ejercicio-codigo.entity';
import { CasoPruebaCodigo } from '../programacion/entity/caso-prueba-codigo.entity';
import { ErrorBorradorCodigo, validarBorradorCodigo } from '../programacion/borrador-codigo';

import { Examen } from '../examen/entity/examen.entity';
import { MonitoreoGateway } from '../monitoreo/monitoreo.gateway';

interface FilaIncisoRendicion {
  pregunta_id: number | string;
  enunciado: string;
  letra: string;
  enunciado_inciso: string;
  tipo_respuesta: string;
  nro_opcion: number | string | null;
  texto_opcion: string | null;
}

@Injectable()
export class RendicionService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly examenAccesoService: ExamenAccesoService,
    private readonly correccionRendicionService: CorreccionRendicionService,
    private readonly monitoreo: MonitoreoGateway,
  ) { }

  async iniciarORecuperar(
    examenId: number,
    estudianteId: number,
    dto: IniciarRendicionDto,
  ): Promise<RendicionEstudianteDto> {
    await this.finalizarSiVencida(examenId, estudianteId);

    const examen =
      await this.examenAccesoService.obtenerExamenParaRendicion(
        examenId,
        estudianteId,
      );

    try {
      const resultado =
        await this.dataSource.transaction<RendicionEstudianteDto>(
          async (manager) => {
            const rendicionRepository =
              manager.getRepository(Rendicion);

            const clave = {
              estudiante_id: estudianteId,
              examen_id: examenId,
            };

            const existente = await rendicionRepository.findOne({
              where: clave,
              lock: { mode: 'pessimistic_write' },
            });

            if (existente) {
              await this.verificarTiempoActivo(
                manager,
                existente,
                examenId,
              );

              return this.recuperarExistente(
                manager,
                existente,
                examenId,
                estudianteId,
              );
            }

            await this.validarParalelo(
              manager,
              examen.modo_asignacion,
              examenId,
              estudianteId,
              dto.paralelo_id,
            );

            const insercion = await rendicionRepository
              .createQueryBuilder()
              .insert()
              .values({
                ...clave,
                paralelo_id: dto.paralelo_id,
                estado: 'en_curso',
                fecha_inicio: new Date(),
              })
              .orIgnore()
              .returning(['estudiante_id', 'examen_id'])
              .execute();

            const creada =
              Array.isArray(insercion.raw) &&
              insercion.raw.length > 0;

            const rendicion = await rendicionRepository.findOne({
              where: clave,
              lock: { mode: 'pessimistic_write' },
            });

            if (!rendicion) {
              throw new ConflictException(
                'No se pudo iniciar la evaluación. Inténtalo nuevamente.',
              );
            }

            if (!creada) {
              await this.verificarTiempoActivo(
                manager,
                rendicion,
                examenId,
              );

              return this.recuperarExistente(
                manager,
                rendicion,
                examenId,
                estudianteId,
              );
            }

            await this.verificarTiempoActivo(
              manager,
              rendicion,
              examenId,
            );

            const preguntas = await this.seleccionarPreguntas(
              manager,
              examenId,
              examen,
            );

            if (preguntas.length === 0) {
              throw new BadRequestException(
                'La evaluación no tiene preguntas disponibles para rendir.',
              );
            }

            await manager.getRepository(AsignacionPregunta).insert(
              preguntas.map((pregunta_id, indice) => ({
                estudiante_id: estudianteId,
                examen_id: examenId,
                pregunta_id,
                orden: indice + 1,
              })),
            );

            return {
              examen_id: examenId,
              paralelo_id: rendicion.paralelo_id,
              estado: 'en_curso',
              fecha_inicio: rendicion.fecha_inicio,
              preguntas: preguntas.map((pregunta_id, indice) => ({
                pregunta_id,
                orden: indice + 1,
              })),
              recuperada: false,
            };
          },
        );

      // Monitoreo en tiempo real.
      // Solo notificamos si se creó una nueva rendición.
      if (!resultado.recuperada) {
        this.monitoreo.notificarCambio(
          examenId,
          'inicio_rendicion',
        );
      }

      // Devolvemos el resultado de la transacción.
      return resultado;

    } catch (error) {
      return this.finalizarTrasErrorDeTiempo(
        error,
        examenId,
        estudianteId,
      );
    }
  }

  async consultarPreguntasActivas(
    examenId: number,
    estudianteId: number,
  ): Promise<PreguntasRendicionEstudianteDto> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const rendicion = await manager.getRepository(Rendicion).findOne({
          where: {
            examen_id: examenId,
            estudiante_id: estudianteId,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!rendicion) {
          throw new NotFoundException(
            'La rendición activa no está disponible.',
          );
        }
        await this.verificarTiempoActivo(
          manager,
          rendicion,
          examenId,
        );

        const resultado = await this.cargarPreguntasRendicion(
          manager,
          examenId,
          estudianteId,
        );

        await this.verificarTiempoActivo(
          manager,
          rendicion,
          examenId,
        );

        return resultado;
      });
    } catch (error) {
      return this.finalizarTrasErrorDeTiempo(
        error,
        examenId,
        estudianteId,
      );
    }
  }

  private async cargarPreguntasRendicion(
    manager: EntityManager,
    examenId: number,
    estudianteId: number,
    permitirSinPreguntas = false,
  ): Promise<PreguntasRendicionEstudianteDto> {

    const asignaciones = await manager
      .getRepository(AsignacionPregunta)
      .find({
        where: {
          examen_id: examenId,
          estudiante_id: estudianteId,
        },
        select: {
          pregunta_id: true,
          orden: true,
        },
        order: { orden: 'ASC' },
      });

    if (asignaciones.length === 0) {
      if (permitirSinPreguntas) {
        return {
          examen_id: examenId,
          preguntas: [],
        };
      }

      throw new ConflictException(
        'La rendición activa no tiene preguntas asignadas.',
      );
    }

    const ids = asignaciones.map(
      (asignacion) => asignacion.pregunta_id,
    );

    const filas = await manager
      .getRepository(Pregunta)
      .createQueryBuilder('pregunta')
      .innerJoin('pregunta.incisos', 'inciso')
      .leftJoin('inciso.opciones', 'opcion')
      .select('pregunta.pregunta_id', 'pregunta_id')
      .addSelect('pregunta.enunciado', 'enunciado')
      .addSelect('inciso.letra', 'letra')
      .addSelect('inciso.enunciado_inciso', 'enunciado_inciso')
      .addSelect('inciso.tipo_respuesta', 'tipo_respuesta')
      .addSelect('opcion.nro_opcion', 'nro_opcion')
      .addSelect('opcion.texto_opcion', 'texto_opcion')
      .where('pregunta.pregunta_id IN (:...ids)', { ids })
      .orderBy('pregunta.pregunta_id', 'ASC')
      .addOrderBy('inciso.letra', 'ASC')
      .addOrderBy('opcion.nro_opcion', 'ASC')
      .getRawMany<FilaIncisoRendicion>();

    const preguntas = this.construirPreguntasRendicion(
      filas,
      asignaciones,
    );

    if (preguntas.length !== asignaciones.length) {
      throw new ConflictException(
        'No se pudieron recuperar todas las preguntas asignadas a la rendición.',
      );
    }

    const [
      respuestas,
      opcionesMarcadas,
      respuestasModelo,
      formulasElegidas,
      preguntasModelo,
    ] = await Promise.all([
      manager.getRepository(RespuestaInciso).find({
        where: {
          estudiante_id: estudianteId,
          examen_id: examenId,
          pregunta_id: In(ids),
        },
        select: {
          pregunta_id: true,
          letra: true,
          respuesta_texto: true,
          borrador_codigo: true,
        },
      }),
      manager.getRepository(OpcionMarcada).find({
        where: {
          estudiante_id: estudianteId,
          examen_id: examenId,
          pregunta_id: In(ids),
        },
        select: {
          pregunta_id: true,
          letra: true,
          nro_opcion: true,
        },
      }),
      manager.getRepository(RespuestaModelo).find({
        where: {
          estudiante_id: estudianteId,
          examen_id: examenId,
          pregunta_id: In(ids),
        },
        select: {
          estudiante_id: true,
          examen_id: true,
          pregunta_id: true,
          letra: true,
          modelo_id: true,
          valores: true,
          resultado_final: true,
        },
      }),
      manager.getRepository(FormulaElegida).find({
        where: {
          estudiante_id: estudianteId,
          examen_id: examenId,
          pregunta_id: In(ids),
        },
        select: {
          estudiante_id: true,
          examen_id: true,
          pregunta_id: true,
          letra: true,
          formula_id: true,
        },
      }),
      manager.getRepository(PreguntaModelo).find({
        where: {
          pregunta_id: In(ids),
        },
        relations: { modelo: true },
        select: {
          pregunta_id: true,
          modelo_id: true,
          modelo: {
            modelo_id: true,
            nombre: true,
            descripcion: true,
            variables: true,
            activo: true,
          },
        },
      }),
    ]);

    const modelosActivosPorPregunta = new Map<
      number,
      ModeloPermitidoRendicionDto[]
    >();
    const modelosPorPregunta = new Map<
      string,
      NonNullable<(typeof preguntasModelo)[number]['modelo']>
    >();
    const modelosActivos = new Map<
      number,
      NonNullable<(typeof preguntasModelo)[number]['modelo']>
    >();

    for (const asociacion of preguntasModelo) {
      const modelo = asociacion.modelo;
      if (!modelo) continue;

      modelosPorPregunta.set(
        `${asociacion.pregunta_id}:${modelo.modelo_id}`,
        modelo,
      );
      if (!modelo.activo) continue;

      modelosActivos.set(modelo.modelo_id, modelo);
      const modelos = modelosActivosPorPregunta.get(
        asociacion.pregunta_id,
      ) ?? [];
      modelos.push({
        modelo_id: modelo.modelo_id,
        nombre: modelo.nombre,
        descripcion: modelo.descripcion,
        variables: modelo.variables,
        formulas_permitidas: [],
      });
      modelosActivosPorPregunta.set(asociacion.pregunta_id, modelos);
    }

    const modelosConProcedimiento = new Set(
      respuestasModelo.map((respuesta) => respuesta.modelo_id),
    );
    const modelosConFormulas = new Set([
      ...modelosActivos.keys(),
      ...modelosConProcedimiento,
    ]);
    const formulasPorModelo = new Map<number, Set<number>>();
    const formulasDisponibles = new Map<
      number,
      { formula_id: number; expresion: string }[]
    >();
    if (modelosConFormulas.size > 0) {
      const asociacionesFormula = await manager
        .getRepository(ModeloFormula)
        .find({
          where: { modelo_id: In([...modelosConFormulas]) },
          relations: { formula: true },
          select: {
            modelo_id: true,
            formula_id: true,
            formula: {
              formula_id: true,
              expresion: true,
            },
          },
        });

      for (const asociacion of asociacionesFormula) {
        const formulaIds =
          formulasPorModelo.get(asociacion.modelo_id) ?? new Set<number>();
        formulaIds.add(asociacion.formula_id);
        formulasPorModelo.set(asociacion.modelo_id, formulaIds);

        if (modelosActivos.has(asociacion.modelo_id)) {
          const formulas =
            formulasDisponibles.get(asociacion.modelo_id) ?? [];
          formulas.push({
            formula_id: asociacion.formula.formula_id,
            expresion: asociacion.formula.expresion,
          });
          formulasDisponibles.set(asociacion.modelo_id, formulas);
        }
      }
    }

    for (const [preguntaId, modelos] of modelosActivosPorPregunta) {
      modelosActivosPorPregunta.set(
        preguntaId,
        modelos.map((modelo) => ({
          ...modelo,
          formulas_permitidas: formulasDisponibles.get(modelo.modelo_id) ?? [],
        })),
      );
    }

    const formulasElegidasPorProcedimiento = new Map<string, number[]>();
    for (const formula of formulasElegidas) {
      const clave = this.claveProcedimiento(
        formula.estudiante_id,
        formula.examen_id,
        formula.pregunta_id,
        formula.letra,
      );
      const formulaIds =
        formulasElegidasPorProcedimiento.get(clave) ?? [];
      formulaIds.push(formula.formula_id);
      formulasElegidasPorProcedimiento.set(clave, formulaIds);
    }

    const procedimientosPorInciso = new Map<
      string,
      ProcedimientoRendicionDto
    >();
    const procedimientosValidosPorInciso = new Set<string>();
    for (const respuestaModelo of respuestasModelo) {
      const clave = this.claveProcedimiento(
        respuestaModelo.estudiante_id,
        respuestaModelo.examen_id,
        respuestaModelo.pregunta_id,
        respuestaModelo.letra,
      );
      procedimientosPorInciso.set(clave, {
        modelo_id: respuestaModelo.modelo_id,
        valores: respuestaModelo.valores,
        resultado_final: respuestaModelo.resultado_final,
        formula_ids: (
          formulasElegidasPorProcedimiento.get(clave) ?? []
        )
          .filter((formulaId) =>
            formulasPorModelo
              .get(respuestaModelo.modelo_id)
              ?.has(formulaId),
          )
          .sort((a, b) => a - b),
      });
      const formulaIds =
        formulasElegidasPorProcedimiento.get(clave) ?? [];
      const modelo = modelosPorPregunta.get(
        `${respuestaModelo.pregunta_id}:${respuestaModelo.modelo_id}`,
      );
      if (
        this.procedimientoValido(
          modelo?.variables,
          respuestaModelo.valores,
          formulaIds,
          formulasPorModelo.get(respuestaModelo.modelo_id),
        )
      ) {
        procedimientosValidosPorInciso.add(
          this.claveInciso(
            respuestaModelo.pregunta_id,
            respuestaModelo.letra,
          ),
        );
      }
    }

    const respuestasPorInciso = new Map(
      respuestas.map((respuesta) => [
        this.claveInciso(
          respuesta.pregunta_id,
          respuesta.letra,
        ),
        respuesta.respuesta_texto,
      ]),
    );

    const codigoRespondido = new Set(respuestas.filter(r => typeof r.borrador_codigo?.codigo === 'string' && r.borrador_codigo.codigo.trim().length > 0).map(r => this.claveInciso(r.pregunta_id, r.letra)));

    const opcionesPorInciso = new Map<string, Set<number>>();

    for (const opcion of opcionesMarcadas) {
      const clave = this.claveInciso(
        opcion.pregunta_id,
        opcion.letra,
      );

      const seleccionadas =
        opcionesPorInciso.get(clave) ?? new Set<number>();

      seleccionadas.add(opcion.nro_opcion);
      opcionesPorInciso.set(clave, seleccionadas);
    }

    // Buscamos qué preguntas exigen subir el procedimiento (foto).
    const preguntasConFoto = await manager.getRepository(Pregunta).find({
      where: {
        pregunta_id: In(ids),
        requiere_procedimiento: true,
      },
      select: { pregunta_id: true },
    });

    // Un Set permite comprobar rápido si una pregunta está en la lista.
    const conFoto = new Set(preguntasConFoto.map((p) => p.pregunta_id));
    return {
      examen_id: examenId,
      preguntas: preguntas.map((pregunta) => ({
        ...pregunta,
        requiere_procedimiento: conFoto.has(pregunta.pregunta_id),
        incisos: pregunta.incisos.map((inciso) => {
          const claveProcedimiento = this.claveProcedimiento(
            estudianteId,
            examenId,
            pregunta.pregunta_id,
            inciso.letra,
          );
          return {
            ...this.conRespuestaGuardada(
              inciso,
              pregunta.pregunta_id,
              respuestasPorInciso,
              opcionesPorInciso,
            ),
            modelos_permitidos:
              modelosActivosPorPregunta.get(pregunta.pregunta_id) ?? [],
            procedimiento:
              procedimientosPorInciso.get(claveProcedimiento) ?? null,
          };
        }),
        estado_respuesta: this.preguntaRespondida(
          pregunta,
          respuestasPorInciso,
          opcionesPorInciso,
          procedimientosValidosPorInciso,
          codigoRespondido,
        )
          ? 'respondida'
          : 'pendiente',
      })),
    };
  }

  /** Devuelve únicamente los conteos para el monitoreo interno del docente. */
  async obtenerProgresoMonitoreo(
    manager: EntityManager,
    examenId: number,
    estudianteId: number,
  ): Promise<{
    total_preguntas: number;
    preguntas_respondidas: number;
  }> {
    const resultado = await this.cargarPreguntasRendicion(
      manager,
      examenId,
      estudianteId,
      true,
    );

    return {
      total_preguntas: resultado.preguntas.length,
      preguntas_respondidas: resultado.preguntas.filter(
        (pregunta) => pregunta.estado_respuesta === 'respondida',
      ).length,
    };
  }

  /**
   * Comprueba que la pregunta pertenece a la rendición en curso del estudiante
   * y que su tiempo no terminó. Lo usan los endpoints que entregan contenido de
   * una pregunta (recursos).
   */
  async verificarPreguntaDeRendicionActiva(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
  ): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        const rendicion = await manager.getRepository(Rendicion).findOne({
          where: {
            examen_id: examenId,
            estudiante_id: estudianteId,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!rendicion) {
          throw new NotFoundException(
            'La rendición activa no está disponible.',
          );
        }

        await this.verificarTiempoActivo(
          manager,
          rendicion,
          examenId,
        );

        const asignacion = await manager
          .getRepository(AsignacionPregunta)
          .findOne({
            where: {
              examen_id: examenId,
              estudiante_id: estudianteId,
              pregunta_id: preguntaId,
            },
            select: { pregunta_id: true },
          });

        if (!asignacion) {
          throw new NotFoundException(
            'La pregunta no pertenece a esta rendición.',
          );
        }
      });
    } catch (error) {
      await this.finalizarTrasErrorDeTiempo(error, examenId, estudianteId);
    }
  }

  /** Ejecuta una operación de borrador bajo el mismo bloqueo de la rendición
   * que utilizan las respuestas normales y HU-43. No llama al motor externo. */
  private async conIncisoCodigoActivo<T>(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    letra: string,
    operacion: (manager: EntityManager, ejercicio: EjercicioCodigo, rendicion: Rendicion) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const rendicion = await manager.getRepository(Rendicion).findOne({
          where: { examen_id: examenId, estudiante_id: estudianteId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!rendicion) throw new NotFoundException('La rendición activa no está disponible.');
        await this.verificarTiempoActivo(manager, rendicion, examenId);
        const asignacion = await manager.getRepository(AsignacionPregunta).findOne({
          where: { examen_id: examenId, estudiante_id: estudianteId, pregunta_id: preguntaId },
          select: { pregunta_id: true },
        });
        if (!asignacion) throw new NotFoundException('La pregunta no pertenece a esta rendición.');
        const inciso = await manager.getRepository(Inciso).findOne({
          where: { pregunta_id: preguntaId, letra },
          select: { pregunta_id: true, letra: true, tipo_respuesta: true },
        });
        if (inciso?.tipo_respuesta !== 'codigo') {
          throw new NotFoundException('El inciso no es un ejercicio de programación de esta rendición.');
        }
        const ejercicio = await manager.findOneBy(EjercicioCodigo, { pregunta_id: preguntaId, letra });
        if (!ejercicio) throw new ConflictException('El ejercicio no tiene configuración de programación.');
        const resultado = await operacion(manager, ejercicio, rendicion);
        // Si venció mientras se recuperaba o guardaba, revierte la transacción.
        await this.verificarTiempoActivo(manager, rendicion, examenId);
        return resultado;
      });
    } catch (error) {
      return this.finalizarTrasErrorDeTiempo(error, examenId, estudianteId);
    }
  }

  async obtenerBorradorCodigo(examenId: number, estudianteId: number, preguntaId: number, letra: string) {
    return this.conIncisoCodigoActivo(examenId, estudianteId, preguntaId, letra, async (manager, ejercicio) => {
      // La consulta SQL excluye los casos privados; no se recuperan ni serializan.
      const casos = await manager.getRepository(CasoPruebaCodigo).find({
        where: { ejercicio_id: ejercicio.ejercicio_id, es_publico: true },
        select: { orden: true, entrada: true, salida_esperada: true },
        order: { orden: 'ASC' },
      });
      const respuesta = await manager.getRepository(RespuestaInciso).findOne({
        where: { examen_id: examenId, estudiante_id: estudianteId, pregunta_id: preguntaId, letra },
        select: { borrador_codigo: true, guardado_en: true },
      });
      const borrador = respuesta?.borrador_codigo;
      return {
        lenguajes_permitidos: [...ejercicio.lenguajes_permitidos],
        codigo_inicial: Object.fromEntries(ejercicio.lenguajes_permitidos.map(l => [l, ejercicio.codigo_inicial[l] ?? ''])),
        casos_publicos: casos.map(c => ({ orden: c.orden, entrada: c.entrada, salida_esperada: c.salida_esperada })),
        borrador: borrador ? { lenguaje: borrador.lenguaje, codigo: borrador.codigo, guardado_en: respuesta!.guardado_en } : null,
      };
    });
  }

  async guardarBorradorCodigo(examenId: number, estudianteId: number, preguntaId: number, letra: string, valor: unknown) {
    const resultado = await this.conIncisoCodigoActivo(examenId, estudianteId, preguntaId, letra, async (manager, ejercicio, rendicion) => {
      let borrador;
      try {
        borrador = validarBorradorCodigo(valor, ejercicio.lenguajes_permitidos);
      } catch (error) {
        if (error instanceof ErrorBorradorCodigo) throw new BadRequestException(error.message);
        throw error;
      }
      await this.verificarTiempoActivo(manager, rendicion, examenId);
      const guardado_en = new Date();
      // El borrador nunca modifica respuesta_texto, puntaje ni estado de corrección.
      await manager.getRepository(RespuestaInciso).upsert({
        examen_id: examenId, estudiante_id: estudianteId, pregunta_id: preguntaId, letra,
        borrador_codigo: borrador, guardado_en,
      }, ['estudiante_id', 'examen_id', 'pregunta_id', 'letra']);
      return { examen_id: examenId, pregunta_id: preguntaId, letra, guardado_en };
    });
    this.monitoreo.notificarCambio(examenId, 'respuesta_guardada');
    return resultado;
  }

  async guardarRespuesta(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    letra: string,
    dto: GuardarRespuestaEstudianteDto,
  ): Promise<RespuestaGuardadaEstudianteDto> {
    try {
      const resultado = await this.dataSource.transaction<RespuestaGuardadaEstudianteDto>(
        async (manager) => {
          const rendicion = await manager.getRepository(Rendicion).findOne({
            where: {
              examen_id: examenId,
              estudiante_id: estudianteId,
            },
            lock: { mode: 'pessimistic_write' },
          });

          if (!rendicion) {
            throw new NotFoundException(
              'La rendición activa no está disponible.',
            );
          }

          await this.verificarTiempoActivo(
            manager,
            rendicion,
            examenId,
          );

          const asignacion = await manager
            .getRepository(AsignacionPregunta)
            .findOne({
              where: {
                examen_id: examenId,
                estudiante_id: estudianteId,
                pregunta_id: preguntaId,
              },
              select: { pregunta_id: true },
            });

          if (!asignacion) {
            throw new NotFoundException(
              'La pregunta no pertenece a esta rendición.',
            );
          }

          const inciso = await manager.getRepository(Inciso).findOne({
            where: {
              pregunta_id: preguntaId,
              letra,
            },
            select: {
              pregunta_id: true,
              letra: true,
              tipo_respuesta: true,
            },
          });

          if (!inciso) {
            throw new NotFoundException(
              'El inciso no pertenece a la pregunta.',
            );
          }

          const tipo = inciso.tipo_respuesta;
          const tieneDatosModelo =
            dto.modelo_id !== undefined ||
            dto.formula_ids !== undefined ||
            dto.valores !== undefined ||
            dto.resultado_final !== undefined;

          const esTipoDeOpciones =
            tipo === 'opcion_unica' ||
            tipo === 'opcion_multiple' ||
            tipo === 'verdadero_falso';

          const usaRespuestaTexto =
            tipo === 'desarrollo' ||
            tipo === 'numerica';

          if (esTipoDeOpciones) {
            if (
              dto.opciones === undefined &&
              dto.respuesta_texto === undefined &&
              tieneDatosModelo
            ) {
              // Una selección HU-23 puede enviarse sin una respuesta ordinaria.
            } else if (
              dto.opciones === undefined ||
              dto.respuesta_texto !== undefined
            ) {
              throw new BadRequestException(
                'Envía únicamente la lista de opciones seleccionadas.',
              );
            } else {
              await this.validarOpciones(
                manager,
                preguntaId,
                letra,
                tipo,
                dto.opciones,
              );
            }
          } else if (usaRespuestaTexto) {
            if (
              dto.respuesta_texto === undefined &&
              dto.opciones === undefined &&
              tieneDatosModelo
            ) {
              // Una selección HU-23 puede enviarse sin una respuesta ordinaria.
            } else if (
              dto.respuesta_texto === undefined ||
              dto.opciones !== undefined
            ) {
              throw new BadRequestException(
                'Envía únicamente la respuesta en texto.',
              );
            } else {
              this.validarRespuestaTexto(tipo, dto.respuesta_texto);
            }
          } else {
            throw new BadRequestException(
              'El tipo de respuesta de este inciso no está habilitado.',
            );
          }

          if (tieneDatosModelo) {
            await this.validarSeleccionModelo(manager, preguntaId, dto);
          }

          const claveRespuesta = {
            estudiante_id: estudianteId,
            examen_id: examenId,
            pregunta_id: preguntaId,
            letra,
          };

          const guardadoEn = new Date();

          const respuestaRepository =
            manager.getRepository(RespuestaInciso);
          const tieneRespuestaTradicional =
            dto.respuesta_texto !== undefined ||
            dto.opciones !== undefined;

          if (tieneRespuestaTradicional) {
            await respuestaRepository.upsert(
              {
                ...claveRespuesta,
                respuesta_texto:
                  usaRespuestaTexto && dto.respuesta_texto !== undefined
                    ? dto.respuesta_texto.trim() || null
                    : null,
                guardado_en: guardadoEn,
              },
              [
                'estudiante_id',
                'examen_id',
                'pregunta_id',
                'letra',
              ],
            );
          } else if (tieneDatosModelo) {
            const respuestaExistente = await respuestaRepository.findOne({
              where: claveRespuesta,
              select: { estudiante_id: true },
            });

            if (!respuestaExistente) {
              await respuestaRepository.insert({
                ...claveRespuesta,
                respuesta_texto: null,
                guardado_en: guardadoEn,
              });
            }
          }

          if (dto.opciones !== undefined) {
            const opcionMarcadaRepository =
              manager.getRepository(OpcionMarcada);
            await opcionMarcadaRepository.delete(claveRespuesta);

            if (esTipoDeOpciones && dto.opciones.length > 0) {
              await opcionMarcadaRepository.insert(
                dto.opciones.map((nro_opcion) => ({
                  ...claveRespuesta,
                  nro_opcion,
                })),
              );
            }
          }

          if (tieneDatosModelo) {
            const formulaIds = dto.formula_ids!;
            const claveProcedimiento = {
              estudiante_id: estudianteId,
              examen_id: examenId,
              pregunta_id: preguntaId,
              letra,
            };

            await manager.getRepository(RespuestaModelo).save({
              ...claveProcedimiento,
              modelo_id: dto.modelo_id!,
              valores: dto.valores ?? {},
              resultado_final: dto.resultado_final ?? null,
            });

            const formulasElegidasRepository =
              manager.getRepository(FormulaElegida);
            await formulasElegidasRepository.delete(claveProcedimiento);

            if (formulaIds.length > 0) {
              await formulasElegidasRepository.insert(
                formulaIds.map((formula_id) => ({
                  ...claveProcedimiento,
                  formula_id,
                })),
              );
            }
          }

          const incisosPregunta = await manager
            .getRepository(Inciso)
            .find({
              where: { pregunta_id: preguntaId },
              select: {
                letra: true,
                tipo_respuesta: true,
              },
            });

          const [respuestasPregunta, opcionesPregunta, respuestasModeloPregunta] =
            await Promise.all([
              manager.getRepository(RespuestaInciso).find({
                where: {
                  estudiante_id: estudianteId,
                  examen_id: examenId,
                  pregunta_id: preguntaId,
                },
                select: {
                  pregunta_id: true,
                  letra: true,
                  respuesta_texto: true,
                  borrador_codigo: true,
                },
              }),
              manager.getRepository(OpcionMarcada).find({
                where: {
                  estudiante_id: estudianteId,
                  examen_id: examenId,
                  pregunta_id: preguntaId,
                },
                select: {
                  pregunta_id: true,
                  letra: true,
                  nro_opcion: true,
                },
              }),
              manager.getRepository(RespuestaModelo).find({
                where: {
                  estudiante_id: estudianteId,
                  examen_id: examenId,
                  pregunta_id: preguntaId,
                },
                select: {
                  estudiante_id: true,
                  examen_id: true,
                  pregunta_id: true,
                  letra: true,
                  modelo_id: true,
                  valores: true,
                },
              }),
            ]);

          const respuestasPorInciso = new Map(
            respuestasPregunta.map((respuesta) => [
              this.claveInciso(
                respuesta.pregunta_id,
                respuesta.letra,
              ),
              respuesta.respuesta_texto,
            ]),
          );

          const codigoRespondido = new Set(respuestasPregunta.filter(r => typeof r.borrador_codigo?.codigo === 'string' && r.borrador_codigo.codigo.trim().length > 0).map(r => this.claveInciso(r.pregunta_id, r.letra)));

          const opcionesPorInciso = new Map<string, Set<number>>();

          for (const opcion of opcionesPregunta) {
            const clave = this.claveInciso(
              opcion.pregunta_id,
              opcion.letra,
            );

            const seleccionadas =
              opcionesPorInciso.get(clave) ?? new Set<number>();

            seleccionadas.add(opcion.nro_opcion);
            opcionesPorInciso.set(clave, seleccionadas);
          }

          const formulasPorModeloPregunta = new Map<number, Set<number>>();
          const procedimientosValidosPorInciso = new Set<string>();
          if (respuestasModeloPregunta.length > 0) {
            const [formulasElegidasPregunta, preguntasModeloPregunta] =
              await Promise.all([
                manager.getRepository(FormulaElegida).find({
                  where: {
                    estudiante_id: estudianteId,
                    examen_id: examenId,
                    pregunta_id: preguntaId,
                  },
                  select: {
                    estudiante_id: true,
                    examen_id: true,
                    pregunta_id: true,
                    letra: true,
                    formula_id: true,
                  },
                }),
                manager.getRepository(PreguntaModelo).find({
                  where: { pregunta_id: preguntaId },
                  relations: { modelo: true },
                  select: {
                    pregunta_id: true,
                    modelo_id: true,
                    modelo: {
                      modelo_id: true,
                      variables: true,
                    },
                  },
                }),
              ]);
            const modeloIds = [
              ...new Set(
                respuestasModeloPregunta.map(
                  (respuesta) => respuesta.modelo_id,
                ),
              ),
            ];
            const formulasModeloPregunta = await manager
              .getRepository(ModeloFormula)
              .find({
                where: { modelo_id: In(modeloIds) },
                select: { modelo_id: true, formula_id: true },
              });
            for (const formula of formulasModeloPregunta) {
              const ids =
                formulasPorModeloPregunta.get(formula.modelo_id) ??
                new Set<number>();
              ids.add(formula.formula_id);
              formulasPorModeloPregunta.set(formula.modelo_id, ids);
            }
            const modelosPorPreguntaPregunta = new Map(
              preguntasModeloPregunta.map((asociacion) => [
                `${asociacion.pregunta_id}:${asociacion.modelo_id}`,
                asociacion.modelo?.variables,
              ]),
            );
            const formulasElegidasPorInciso = new Map<string, number[]>();
            for (const formula of formulasElegidasPregunta) {
              const clave = this.claveInciso(
                formula.pregunta_id,
                formula.letra,
              );
              const ids = formulasElegidasPorInciso.get(clave) ?? [];
              ids.push(formula.formula_id);
              formulasElegidasPorInciso.set(clave, ids);
            }
            for (const respuestaModelo of respuestasModeloPregunta) {
              const clave = this.claveInciso(
                respuestaModelo.pregunta_id,
                respuestaModelo.letra,
              );
              if (
                this.procedimientoValido(
                  modelosPorPreguntaPregunta.get(
                    `${respuestaModelo.pregunta_id}:${respuestaModelo.modelo_id}`,
                  ),
                  respuestaModelo.valores,
                  formulasElegidasPorInciso.get(clave) ?? [],
                  formulasPorModeloPregunta.get(respuestaModelo.modelo_id),
                )
              ) {
                procedimientosValidosPorInciso.add(clave);
              }
            }
          }

          const preguntaRespondida = this.preguntaRespondida(
            {
              pregunta_id: preguntaId,
              incisos: incisosPregunta,
            },
            respuestasPorInciso,
            opcionesPorInciso,
            procedimientosValidosPorInciso,
            codigoRespondido,
          );

          // Si el tiempo terminó durante el guardado,
          // la transacción se revierte completamente.
          await this.verificarTiempoActivo(
            manager,
            rendicion,
            examenId,
          );

          return {
            examen_id: examenId,
            pregunta_id: preguntaId,
            letra,
            estado_respuesta: preguntaRespondida
              ? 'respondida'
              : 'pendiente',
            guardado_en: guardadoEn,
          };
        });
      this.monitoreo.notificarCambio(
        examenId,
        'respuesta_guardada',
      );

      return resultado;

    } catch (error) {
      return this.finalizarTrasErrorDeTiempo(
        error,
        examenId,
        estudianteId,
      );
    }
  }

  private async validarSeleccionModelo(
    manager: EntityManager,
    preguntaId: number,
    dto: GuardarRespuestaEstudianteDto,
  ): Promise<void> {
    if (
      !Number.isInteger(dto.modelo_id) ||
      dto.modelo_id! < 1 ||
      !Array.isArray(dto.formula_ids)
    ) {
      throw new BadRequestException(
        'Envía un modelo y la lista de fórmulas seleccionadas.',
      );
    }

    if (
      dto.formula_ids.some(
        (formulaId) => !Number.isInteger(formulaId) || formulaId < 1,
      ) ||
      new Set(dto.formula_ids).size !== dto.formula_ids.length
    ) {
      throw new BadRequestException(
        'Los identificadores de fórmulas deben ser válidos y no repetirse.',
      );
    }

    if (
      dto.valores !== undefined &&
      (typeof dto.valores !== 'object' ||
        dto.valores === null ||
        Array.isArray(dto.valores))
    ) {
      throw new BadRequestException(
        'Los valores del procedimiento deben ser un objeto JSON.',
      );
    }

    if (
      dto.resultado_final !== undefined &&
      typeof dto.resultado_final !== 'string'
    ) {
      throw new BadRequestException('El resultado final debe ser texto.');
    }

    if (dto.formula_ids.length === 0) {
      throw new BadRequestException(
        'Selecciona al menos una fórmula permitida para el modelo.',
      );
    }

    const preguntaModelo = await manager
      .getRepository(PreguntaModelo)
      .findOne({
        where: {
          pregunta_id: preguntaId,
          modelo_id: dto.modelo_id,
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

    if (!preguntaModelo?.modelo || !preguntaModelo.modelo.activo) {
      throw new BadRequestException(
        'El modelo seleccionado no está permitido para esta pregunta.',
      );
    }

    const valores = dto.valores ?? {};
    if (
      !this.clavesVariablesValidas(
        preguntaModelo.modelo.variables,
        valores,
      )
    ) {
      throw new BadRequestException(
        'Los valores deben incluir exactamente las variables configuradas para el modelo.',
      );
    }

    const formulasPermitidas = await manager.getRepository(ModeloFormula).find({
      where: {
        modelo_id: dto.modelo_id,
        formula_id: In(dto.formula_ids),
      },
      select: { formula_id: true },
    });

    if (formulasPermitidas.length !== dto.formula_ids.length) {
      throw new BadRequestException(
        'Una o más fórmulas no pertenecen al modelo seleccionado.',
      );
    }
  }

  private async validarOpciones(
    manager: EntityManager,
    preguntaId: number,
    letra: string,
    tipo: string,
    opcionesSeleccionadas: number[],
  ): Promise<void> {
    if (tipo === 'opcion_unica' && opcionesSeleccionadas.length !== 1) {
      throw new BadRequestException(
        'Selecciona exactamente una opción para este inciso.',
      );
    }

    if (tipo === 'verdadero_falso' && opcionesSeleccionadas.length !== 1) {
      throw new BadRequestException('Selecciona Verdadero o Falso.');
    }

    if (tipo === 'opcion_multiple' && opcionesSeleccionadas.length === 0) {
      return;
    }

    if (opcionesSeleccionadas.length === 0) return;

    const opcionesRepository = manager.getRepository(Opcion);
    const opciones = await opcionesRepository.find({
      where: {
        pregunta_id: preguntaId,
        letra,
        nro_opcion: In(opcionesSeleccionadas),
      },
      select: { nro_opcion: true, texto_opcion: true },
    });

    if (opciones.length !== opcionesSeleccionadas.length) {
      throw new BadRequestException(
        'Una o más opciones no pertenecen a este inciso.',
      );
    }

    if (tipo === 'verdadero_falso') {
      const etiquetas = opciones.map((opcion) =>
        opcion.texto_opcion.trim().toLocaleLowerCase('es'),
      );
      if (!['verdadero', 'falso'].includes(etiquetas[0])) {
        throw new BadRequestException(
          'La opción seleccionada no es válida para Verdadero/Falso.',
        );
      }
    }
  }

  private validarRespuestaTexto(tipo: string, valor: string): void {
    if (!valor.trim()) return;

    if (tipo === 'numerica') {
      const formatoNumerico = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
      const numero = Number(valor.trim());
      if (!formatoNumerico.test(valor.trim()) || !Number.isFinite(numero)) {
        throw new BadRequestException('Ingresa una respuesta numérica válida.');
      }
    }
  }

  private construirPreguntasRendicion(
    filas: FilaIncisoRendicion[],
    asignaciones: { pregunta_id: number; orden: number }[],
  ): Omit<
    PreguntaRendicionEstudianteDto,
    'estado_respuesta' | 'requiere_procedimiento'
  >[] {
    const preguntasPorId = new Map<
      number,
      {
        pregunta_id: number;
        orden: number;
        enunciado: string;
        incisos: IncisoRendicionEstudianteDto[];
      }
    >();

    for (const fila of filas) {
      const preguntaId = Number(fila.pregunta_id);
      let pregunta = preguntasPorId.get(preguntaId);
      if (!pregunta) {
        const asignacion = asignaciones.find(
          (item) => item.pregunta_id === preguntaId,
        );
        if (!asignacion) continue;

        pregunta = {
          pregunta_id: preguntaId,
          orden: asignacion.orden,
          enunciado: fila.enunciado,
          incisos: [],
        };
        preguntasPorId.set(preguntaId, pregunta);
      }

      let inciso = pregunta.incisos.find((item) => item.letra === fila.letra);
      if (!inciso) {
        inciso = {
          letra: fila.letra,
          enunciado_inciso: fila.enunciado_inciso,
          tipo_respuesta: fila.tipo_respuesta,
          opciones: [],
          modelos_permitidos: [],
          procedimiento: null,
        };
        pregunta.incisos.push(inciso);
      }

      if (fila.nro_opcion !== null) {
        inciso.opciones.push({
          nro_opcion: Number(fila.nro_opcion),
          texto_opcion: fila.texto_opcion ?? '',
        });
      }
    }

    return asignaciones.flatMap((asignacion) => {
      const pregunta = preguntasPorId.get(asignacion.pregunta_id);
      if (!pregunta) return [];

      const tipos = new Set(
        pregunta.incisos.map((inciso) => inciso.tipo_respuesta),
      );
      return [
        {
          ...pregunta,
          tipo_respuesta:
            tipos.size === 0
              ? null
              : tipos.size === 1
                ? [...tipos][0]
                : 'mixto',
        },
      ];
    });
  }

  /** Agrega al inciso la respuesta que el propio estudiante ya guardó. */
  private conRespuestaGuardada(
    inciso: IncisoRendicionEstudianteDto,
    preguntaId: number,
    respuestas: Map<string, string | null>,
    opciones: Map<string, Set<number>>,
  ): IncisoRendicionEstudianteDto {
    const clave = this.claveInciso(preguntaId, inciso.letra);
    const marcadas = opciones.get(clave);

    if (marcadas && marcadas.size > 0) {
      return {
        ...inciso,
        respuesta: { opciones: [...marcadas].sort((a, b) => a - b) },
      };
    }

    const texto = respuestas.get(clave);
    if (typeof texto === 'string' && texto.trim().length > 0) {
      return { ...inciso, respuesta: { respuesta_texto: texto } };
    }

    return inciso;
  }

  private preguntaRespondida(
    pregunta: {
      pregunta_id: number;
      incisos: Pick<IncisoRendicionEstudianteDto, 'letra' | 'tipo_respuesta'>[];
    },
    respuestas: Map<string, string | null>,
    opciones: Map<string, Set<number>>,
    procedimientosValidos: Set<string> = new Set(),
    codigoRespondido: Set<string> = new Set(),
  ): boolean {
    if (pregunta.incisos.length === 0) return false;

    return pregunta.incisos.every((inciso) => {
      const clave = this.claveInciso(pregunta.pregunta_id, inciso.letra);
      if (inciso.tipo_respuesta === 'codigo') return codigoRespondido.has(clave);
      const texto = respuestas.get(clave)?.trim() ?? '';
      const opcionesMarcadas = opciones.get(clave)?.size ?? 0;
      if (
        procedimientosValidos.has(clave) &&
        this.tipoAdmiteProcedimiento(inciso.tipo_respuesta)
      ) {
        return true;
      }
      return incisoRespondido(
        inciso.tipo_respuesta,
        texto,
        opcionesMarcadas,
      );
    });
  }

  private procedimientoValido(
    variables: Record<string, unknown> | undefined,
    valores: Record<string, unknown>,
    formulaIds: number[],
    formulasPermitidas: Set<number> | undefined,
  ): boolean {
    return (
      variables !== undefined &&
      formulaIds.length > 0 &&
      formulaIds.every((formulaId) => formulasPermitidas?.has(formulaId)) &&
      this.clavesVariablesValidas(variables, valores)
    );
  }

  private tipoAdmiteProcedimiento(tipo: string): boolean {
    return (
      tipo === 'opcion_unica' ||
      tipo === 'opcion_multiple' ||
      tipo === 'verdadero_falso' ||
      tipo === 'desarrollo' ||
      tipo === 'numerica'
    );
  }

  private clavesVariablesValidas(
    variables: Record<string, unknown>,
    valores: Record<string, unknown>,
  ): boolean {
    if (
      typeof variables !== 'object' ||
      variables === null ||
      Array.isArray(variables) ||
      typeof valores !== 'object' ||
      valores === null ||
      Array.isArray(valores)
    ) {
      return false;
    }

    const clavesVariables = Object.keys(variables);
    const clavesValores = Object.keys(valores);
    return (
      clavesVariables.length === clavesValores.length &&
      clavesVariables.every((clave) => Object.hasOwn(valores, clave))
    );
  }

  private claveInciso(preguntaId: number, letra: string): string {
    return `${preguntaId}:${letra}`;
  }

  private claveProcedimiento(
    estudianteId: number,
    examenId: number,
    preguntaId: number,
    letra: string,
  ): string {
    return `${estudianteId}:${examenId}:${preguntaId}:${letra}`;
  }

  private async recuperarExistente(
    manager: EntityManager,
    rendicion: Rendicion,
    examenId: number,
    estudianteId: number,
  ): Promise<RendicionEstudianteDto> {
    if (rendicion.estado !== 'en_curso') {
      throw new ConflictException(
        'La rendición de esta evaluación ya no está en curso.',
      );
    }

    const preguntas = await manager.getRepository(AsignacionPregunta).find({
      where: { examen_id: examenId, estudiante_id: estudianteId },
      select: { pregunta_id: true, orden: true },
      order: { orden: 'ASC' },
    });

    if (preguntas.length === 0) {
      throw new ConflictException(
        'La rendición activa no tiene preguntas asignadas.',
      );
    }

    return {
      examen_id: examenId,
      paralelo_id: rendicion.paralelo_id,
      estado: 'en_curso',
      fecha_inicio: rendicion.fecha_inicio,
      preguntas,
      recuperada: true,
    };
  }

  private async validarParalelo(
    manager: EntityManager,
    modoAsignacion: string,
    examenId: number,
    estudianteId: number,
    paraleloId: number,
  ): Promise<void> {
    const paraleloExamen = await manager
      .getRepository(ParaleloExamen)
      .count({ where: { examen_id: examenId, paralelo_id: paraleloId } });

    if (paraleloExamen === 0) {
      throw new NotFoundException(
        'El paralelo no está asociado a la evaluación.',
      );
    }

    if (modoAsignacion === 'paralelos') {
      const inscripcion = await manager.getRepository(Inscripcion).count({
        where: { estudiante_id: estudianteId, paralelo_id: paraleloId },
      });

      if (inscripcion === 0) {
        throw new NotFoundException(
          'El paralelo no está asociado a la evaluación.',
        );
      }
    }
  }

  private async verificarTiempoActivo(
    manager: EntityManager,
    rendicion: Rendicion,
    examenId: number,
  ): Promise<void> {
    // HU-43: se aplica en lectura, guardado, recursos y recuperación.
    if (rendicion.bloqueada_seguridad_en !== null) {
      throw new ConflictException(
        'HU43_RENDICION_BLOQUEADA: La rendición fue restringida por seguridad. Contacta a tu docente.',
      );
    }

    if (rendicion.estado !== 'en_curso') {
      throw new ConflictException(
        'La rendición ya no está en curso.',
      );
    }

    if (!rendicion.fecha_inicio) {
      throw new ConflictException(
        'La rendición no tiene una fecha de inicio válida.',
      );
    }

    const examen = await manager.getRepository(Examen).findOne({
      where: { examen_id: examenId },
      select: {
        duracion_min: true,
        disponible_hasta: true,
      },
    });

    if (!examen) {
      throw new NotFoundException(
        'No se encontró la evaluación.',
      );
    }

    const fechaLimite = this.calcularFechaLimite(
      rendicion.fecha_inicio,
      examen.duracion_min,
      examen.disponible_hasta,
    );

    if (fechaLimite && Date.now() >= fechaLimite.getTime()) {
      throw new ConflictException(
        'El tiempo de la evaluación terminó.',
      );
    }
  }

  private async finalizarTrasErrorDeTiempo(
    error: unknown,
    examenId: number,
    estudianteId: number,
  ): Promise<never> {
    if (
      error instanceof ConflictException &&
      error.message === 'El tiempo de la evaluación terminó.'
    ) {
      await this.finalizarSiVencida(examenId, estudianteId);

      throw new ConflictException(
        'El tiempo de la evaluación terminó. No se pueden realizar más cambios.',
      );
    }

    throw error;
  }

  private calcularFechaLimite(
    fechaInicio: Date,
    duracionMin: number | null,
    disponibleHasta: Date | null,
  ): Date | null {
    const limites: number[] = [];

    if (duracionMin !== null) {
      limites.push(
        fechaInicio.getTime() + duracionMin * 60_000,
      );
    }

    if (disponibleHasta !== null) {
      limites.push(disponibleHasta.getTime());
    }

    if (limites.length === 0) {
      return null;
    }

    return new Date(Math.min(...limites));
  }

  async finalizarSiVencida(
    examenId: number,
    estudianteId: number,
  ): Promise<boolean> {
    const finalizada = await this.dataSource.transaction(async (manager) => {
      const rendicionRepository =
        manager.getRepository(Rendicion);

      const rendicion = await rendicionRepository.findOne({
        where: {
          examen_id: examenId,
          estudiante_id: estudianteId,
        },
        lock: { mode: 'pessimistic_write' },
      });

      // Puede no existir si falló el primer intento de inicio.
      if (!rendicion) {
        return false;
      }

      // Evita enviar dos veces la misma rendición.
      if (rendicion.estado !== 'en_curso') {
        return false;
      }

      const examen = await manager.getRepository(Examen).findOne({
        where: { examen_id: examenId },
        select: {
          duracion_min: true,
          disponible_hasta: true,
          al_terminar_tiempo: true,
        },
      });

      if (!examen) {
        throw new NotFoundException(
          'No se encontró la evaluación.',
        );
      }

      if (!rendicion.fecha_inicio) {
        throw new ConflictException(
          'La rendición no tiene una fecha de inicio válida.',
        );
      }

      const fechaLimite = this.calcularFechaLimite(
        rendicion.fecha_inicio,
        examen.duracion_min,
        examen.disponible_hasta,
      );

      if (!fechaLimite) {
        return false;
      }

      const ahora = new Date();

      if (ahora.getTime() < fechaLimite.getTime()) {
        return false;
      }

      // El envío automático es la política definida para SafeTest.
      if (examen.al_terminar_tiempo !== 'enviar_automatico') {
        return false;
      }

      rendicion.estado = 'enviada';
      rendicion.fecha_envio = ahora;

      const correccion =
        await this.correccionRendicionService.corregirRendicion(
          manager,
          examenId,
          estudianteId,
        );

      if (correccion.completa) {
        rendicion.estado = 'corregida';
        rendicion.nota_final = correccion.notaFinal;
      }

      await rendicionRepository.save(rendicion);

      // No se eliminan las respuestas: solo se agrega su resultado
      // automático y, si corresponde, la nota final de la rendición.
      return true;
    });
    if (finalizada) {
      this.monitoreo.notificarCambio(
        examenId,
        'rendicion_finalizada',
      );
    }

    return finalizada;
  }

  /**
   * Finaliza manualmente el intento del estudiante autenticado (HU-26).
   *
   * Es idempotente: si la rendición ya fue enviada o corregida devuelve su
   * estado sin volver a escribir ni volver a corregir, de modo que un doble
   * envío no falla. La corrección automática (HU-29) se ejecuta una sola vez,
   * en la misma transacción que marca la rendición como enviada.
   */

  async finalizarRendicion(
    examenId: number,
    estudianteId: number,
  ): Promise<RendicionFinalizadaEstudianteDto> {

    const resultado = await this.dataSource.transaction(
      async (manager) => {
        const rendicionRepository =
          manager.getRepository(Rendicion);

        const rendicion = await rendicionRepository.findOne({
          where: {
            examen_id: examenId,
            estudiante_id: estudianteId,
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!rendicion) {
          throw new NotFoundException(
            'No se encontró la rendición del estudiante.',
          );
        }

        let finalizadaAhora = false;

        if (rendicion.estado === 'en_curso') {

          if (rendicion.bloqueada_seguridad_en !== null) {
            throw new ConflictException(
              'HU43_RENDICION_BLOQUEADA: El docente debe desbloquear tu rendición antes de finalizarla.',
            );
          }

          rendicion.estado = 'enviada';
          rendicion.fecha_envio =
            rendicion.fecha_envio ?? new Date();

          const correccion =
            await this.correccionRendicionService.corregirRendicion(
              manager,
              examenId,
              estudianteId,
            );

          if (correccion.completa) {
            rendicion.estado = 'corregida';
            rendicion.nota_final = correccion.notaFinal;
          }

          await rendicionRepository.save(rendicion);

          finalizadaAhora = true;
        }

        return {
          finalizadaAhora,
          respuesta: {
            examen_id: examenId,
            estado: rendicion.estado as 'enviada' | 'corregida',
            fecha_envio: rendicion.fecha_envio ?? null,
          },
        };
      },
    );

    // Emitir únicamente si realmente se finalizó ahora.
    if (resultado.finalizadaAhora) {
      this.monitoreo.notificarCambio(
        examenId,
        'rendicion_finalizada',
      );
    }

    return resultado.respuesta;
  }

  async obtenerEstadoRendicion(
    examenId: number,
    estudianteId: number,
  ): Promise<{
    examen_id: number;
    estado: string;
    fecha_inicio: Date | null;
    fecha_limite: Date | null;
    fecha_envio: Date | null;
    tiempo_servidor: Date;
    vencida: boolean;
    puede_responder: boolean;
    bloquear_primer_cambio_pestana: boolean;
    bloqueada_seguridad: boolean;
    bloqueada_seguridad_en: Date | null;
  }> {
    // Actualizar primero el estado si venció el tiempo.
    await this.finalizarSiVencida(examenId, estudianteId);

    const rendicion = await this.dataSource
      .getRepository(Rendicion)
      .findOne({
        where: {
          examen_id: examenId,
          estudiante_id: estudianteId,
        },
        select: {
          examen_id: true,
          estudiante_id: true,
          estado: true,
          fecha_inicio: true,
          fecha_envio: true,
          bloqueada_seguridad_en: true,
        },
      });

    if (!rendicion) {
      throw new NotFoundException(
        'No se encontró la rendición del estudiante.',
      );
    }

    const examen = await this.dataSource
      .getRepository(Examen)
      .findOne({
        where: { examen_id: examenId },
        select: {
          duracion_min: true,
          disponible_hasta: true,
          bloquear_primer_cambio_pestana: true,
        },
      });

    if (!examen) {
      throw new NotFoundException(
        'No se encontró la evaluación.',
      );
    }

    const fechaLimite = rendicion.fecha_inicio
      ? this.calcularFechaLimite(
        rendicion.fecha_inicio,
        examen.duracion_min,
        examen.disponible_hasta,
      )
      : null;

    const ahora = new Date();

    const vencida =
      fechaLimite !== null &&
      ahora.getTime() >= fechaLimite.getTime();

    const puedeResponder =
      rendicion.estado === 'en_curso' && !vencida && rendicion.bloqueada_seguridad_en === null;

    return {
      examen_id: examenId,
      estado: rendicion.estado,
      fecha_inicio: rendicion.fecha_inicio ?? null,
      fecha_limite: fechaLimite,
      fecha_envio: rendicion.fecha_envio ?? null,
      tiempo_servidor: ahora,
      vencida,
      puede_responder: puedeResponder,
      bloquear_primer_cambio_pestana: examen.bloquear_primer_cambio_pestana,
      bloqueada_seguridad: rendicion.bloqueada_seguridad_en !== null,
      bloqueada_seguridad_en: rendicion.bloqueada_seguridad_en,
    };
  }

  private async seleccionarPreguntas(
    manager: EntityManager,
    examenId: number,
    examen: {
      modo_seleccion: string;
      orden_preguntas: string;
    },
  ): Promise<number[]> {
    let seleccionadas: number[];

    if (examen.modo_seleccion === 'manual') {
      const filas = await manager.getRepository(ExamenPregunta).find({
        where: { examen_id: examenId },
        select: { pregunta_id: true, orden: true },
        order: { orden: 'ASC' },
      });
      seleccionadas = filas.map((fila) => fila.pregunta_id);
    } else if (examen.modo_seleccion === 'aleatorio') {
      seleccionadas = await this.seleccionarPreguntasDesdeInstantanea(
        manager,
        examenId,
      );
    } else {
      throw new BadRequestException(
        'El modo de selección de preguntas no es válido.',
      );
    }

    return examen.orden_preguntas === 'aleatorio'
      ? this.barajar(seleccionadas)
      : seleccionadas;
  }

  private async seleccionarPreguntasDesdeInstantanea(
    manager: EntityManager,
    examenId: number,
  ): Promise<number[]> {
    const snapshot = await manager
      .getRepository(ExamenPoolSnapshot)
      .findOne({ where: { examen_id: examenId } });

    if (!snapshot) {
      throw new ConflictException(
        'La evaluación aleatoria publicada requiere regularización: no tiene una instantánea del pool de preguntas.',
      );
    }

    const temas = await manager
      .getRepository(ExamenPoolSnapshotTema)
      .find({
        where: { examen_id: examenId },
        order: { tema_id: 'ASC' },
      });

    const candidatas = await manager
      .getRepository(ExamenPoolSnapshotPregunta)
      .find({
        where: { examen_id: examenId },
        select: { tema_id: true, pregunta_id: true },
        order: { tema_id: 'ASC', pregunta_id: 'ASC' },
      });

    const temaIds = new Set(temas.map((tema) => Number(tema.tema_id)));
    const preguntaIds = new Set<number>();
    const preguntasPorTema = new Map<number, number[]>();

    for (const candidata of candidatas) {
      const temaId = Number(candidata.tema_id);
      const preguntaId = Number(candidata.pregunta_id);

      if (!temaIds.has(temaId) || preguntaIds.has(preguntaId)) {
        throw new ConflictException(
          'La instantánea del pool aleatorio está incompleta o es inconsistente; la evaluación requiere regularización.',
        );
      }

      preguntaIds.add(preguntaId);
      const preguntas = preguntasPorTema.get(temaId) ?? [];
      preguntas.push(preguntaId);
      preguntasPorTema.set(temaId, preguntas);
    }

    if (temas.length === 0) {
      throw new ConflictException(
        'La instantánea del pool aleatorio está incompleta o es inconsistente; la evaluación requiere regularización.',
      );
    }

    const seleccionadas: number[] = [];

    for (const tema of temas) {
      const cantidadSeleccionada = Number(tema.cantidad_seleccionada);
      const cantidadCandidatas = Number(tema.cantidad_candidatas);
      const preguntas = preguntasPorTema.get(Number(tema.tema_id)) ?? [];

      if (
        !Number.isInteger(cantidadSeleccionada) ||
        cantidadSeleccionada <= 0 ||
        !Number.isInteger(cantidadCandidatas) ||
        cantidadCandidatas <= 0 ||
        preguntas.length !== cantidadCandidatas ||
        cantidadSeleccionada > preguntas.length
      ) {
        throw new ConflictException(
          'La instantánea del pool aleatorio está incompleta o es inconsistente; la evaluación requiere regularización.',
        );
      }

      seleccionadas.push(
        ...this.barajar(preguntas).slice(0, cantidadSeleccionada),
      );
    }

    return seleccionadas;
  }

  private barajar<T>(elementos: T[]): T[] {
    const resultado = [...elementos];

    for (let indice = resultado.length - 1; indice > 0; indice--) {
      const otroIndice = randomInt(indice + 1);
      [resultado[indice], resultado[otroIndice]] = [
        resultado[otroIndice],
        resultado[indice],
      ];
    }

    return resultado;
  }
}
