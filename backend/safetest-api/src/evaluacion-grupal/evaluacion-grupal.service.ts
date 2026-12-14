import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { Inscripcion } from '../inscripcion/entity/inscripcion.entity';
import { Paralelo } from '../paralelo/entity/paralelo.entity';
import { AccesoGrupalService } from './acceso-grupal.service';
import type {
  ActualizarEvaluacionGrupalDto,
  CrearEvaluacionGrupalDto,
  GuardarPreguntasGrupalesDto,
} from './dto/evaluacion-grupal.dto';
import { ActividadEquipo } from './entity/actividad-equipo.entity';
import { EntregaGrupal } from './entity/entrega-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { PreguntaGrupal } from './entity/pregunta-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { TareaEquipo } from './entity/tarea-equipo.entity';
import { estadoVentana } from './evaluacion-grupal.utils';

export interface PreparacionEvaluacion {
  /** Impiden publicar. */
  problemas: string[];
  /** Se puede publicar, pero conviene revisarlas. */
  advertencias: string[];
}

@Injectable()
export class EvaluacionGrupalService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
  ) {}

  // ------------------------------------------------------------------
  // Listado y detalle
  // ------------------------------------------------------------------

  async listar(docenteId: number) {
    const evaluaciones = await this.dataSource
      .getRepository(EvaluacionGrupal)
      .createQueryBuilder('e')
      .innerJoinAndSelect('e.paralelo', 'p')
      .leftJoinAndSelect('p.materia', 'm')
      .leftJoinAndSelect('p.semestre', 's')
      .where('e.docente_id = :docenteId', { docenteId })
      .orderBy('e.creado_en', 'DESC')
      .getMany();

    if (evaluaciones.length === 0) return [];

    const ids = evaluaciones.map((e) => e.evaluacion_grupal_id);
    const [equipos, entregas, estudiantes] = await Promise.all([
      this.contarEquipos(ids),
      this.dataSource
        .getRepository(EquipoGrupal)
        .createQueryBuilder('t')
        .select('t.evaluacion_grupal_id', 'clave')
        .addSelect('COUNT(*)', 'total')
        .where('t.evaluacion_grupal_id IN (:...ids)', { ids })
        .andWhere('t.entregado_en IS NOT NULL')
        .groupBy('t.evaluacion_grupal_id')
        .getRawMany<{ clave: number; total: string }>()
        .then((filas) => new Map(filas.map((f) => [Number(f.clave), Number(f.total)]))),
      this.dataSource
        .getRepository(Inscripcion)
        .createQueryBuilder('i')
        .select('i.paralelo_id', 'clave')
        .addSelect('COUNT(*)', 'total')
        .where('i.paralelo_id IN (:...paralelos)', {
          paralelos: [...new Set(evaluaciones.map((e) => e.paralelo_id))],
        })
        .groupBy('i.paralelo_id')
        .getRawMany<{ clave: number; total: string }>(),
    ]);
    const porParalelo = new Map(estudiantes.map((f) => [Number(f.clave), Number(f.total)]));

    return evaluaciones.map((e) => ({
      ...this.aResumen(e),
      total_equipos: equipos.get(e.evaluacion_grupal_id) ?? 0,
      total_entregas: entregas.get(e.evaluacion_grupal_id) ?? 0,
      total_estudiantes: porParalelo.get(e.paralelo_id) ?? 0,
    }));
  }

  async obtener(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.cargarConParalelo(docenteId, evaluacionId);
    const preguntas = await this.dataSource.getRepository(PreguntaGrupal).find({
      where: { evaluacion_grupal_id: evaluacionId },
      order: { orden: 'ASC', pregunta_grupal_id: 'ASC' },
    });

    return {
      ...this.aResumen(evaluacion),
      descripcion: evaluacion.descripcion,
      instrucciones: evaluacion.instrucciones,
      rubrica: evaluacion.rubrica,
      preguntas: preguntas.map((p) => ({
        id: p.pregunta_grupal_id,
        enunciado: p.enunciado,
        puntaje: Number(p.puntaje),
        orden: p.orden,
      })),
      preparacion: await this.calcularPreparacion(evaluacion, preguntas.length),
      tiene_trabajo: await this.tieneTrabajo(evaluacionId),
    };
  }

  // ------------------------------------------------------------------
  // Crear, editar, borrar
  // ------------------------------------------------------------------

  async crear(docenteId: number, dto: CrearEvaluacionGrupalDto) {
    const paralelo = await this.dataSource
      .getRepository(Paralelo)
      .findOne({ where: { paralelo_id: dto.paralelo_id, docente_id: docenteId } });

    if (!paralelo) {
      throw new BadRequestException('El paralelo seleccionado no es válido');
    }

    this.validarFechas(dto.disponible_desde, dto.disponible_hasta);

    const repo = this.dataSource.getRepository(EvaluacionGrupal);
    const evaluacion = await repo.save(
      repo.create({
        docente_id: docenteId,
        paralelo_id: dto.paralelo_id,
        titulo: dto.titulo.trim(),
        descripcion: this.textoOpcional(dto.descripcion),
        instrucciones: this.textoOpcional(dto.instrucciones),
        rubrica: this.textoOpcional(dto.rubrica),
        modalidad: dto.modalidad,
        modo_respuesta: dto.modo_respuesta ?? 'colaborativa',
        integrantes_por_equipo: dto.integrantes_por_equipo ?? 3,
        ver_otros_equipos: dto.ver_otros_equipos ?? false,
        evaluacion_pares: dto.evaluacion_pares ?? true,
        ponderacion_grupal: dto.ponderacion_grupal ?? 70,
        disponible_desde: dto.disponible_desde ? new Date(dto.disponible_desde) : null,
        disponible_hasta: dto.disponible_hasta ? new Date(dto.disponible_hasta) : null,
      }),
    );

    return { evaluacion_grupal_id: evaluacion.evaluacion_grupal_id };
  }

  async actualizar(
    docenteId: number,
    evaluacionId: number,
    dto: ActualizarEvaluacionGrupalDto,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const desde =
      dto.disponible_desde !== undefined
        ? dto.disponible_desde
        : evaluacion.disponible_desde?.toISOString();
    const hasta =
      dto.disponible_hasta !== undefined
        ? dto.disponible_hasta
        : evaluacion.disponible_hasta?.toISOString();
    this.validarFechas(desde, hasta);

    if (evaluacion.estado === 'publicada') {
      await this.validarCambiosEnPublicada(evaluacion, dto);
    }

    if (
      dto.integrantes_por_equipo !== undefined &&
      dto.integrantes_por_equipo < evaluacion.integrantes_por_equipo
    ) {
      const mayor = await this.tamanoMayorDeEquipo(evaluacionId);
      if (mayor > dto.integrantes_por_equipo) {
        throw new ConflictException(
          `Ya hay un equipo con ${mayor} integrantes. Mueve estudiantes antes de reducir el máximo.`,
        );
      }
    }

    const cambios: Partial<Omit<EvaluacionGrupal, 'docente' | 'paralelo'>> = {};
    if (dto.titulo !== undefined) cambios.titulo = dto.titulo.trim();
    if (dto.descripcion !== undefined) cambios.descripcion = this.textoOpcional(dto.descripcion);
    if (dto.instrucciones !== undefined) cambios.instrucciones = this.textoOpcional(dto.instrucciones);
    if (dto.rubrica !== undefined) cambios.rubrica = this.textoOpcional(dto.rubrica);
    if (dto.modalidad !== undefined) cambios.modalidad = dto.modalidad;
    if (dto.modo_respuesta !== undefined) cambios.modo_respuesta = dto.modo_respuesta;
    if (dto.integrantes_por_equipo !== undefined) cambios.integrantes_por_equipo = dto.integrantes_por_equipo;
    if (dto.ver_otros_equipos !== undefined) cambios.ver_otros_equipos = dto.ver_otros_equipos;
    if (dto.equipos_bloqueados !== undefined) cambios.equipos_bloqueados = dto.equipos_bloqueados;
    if (dto.evaluacion_pares !== undefined) cambios.evaluacion_pares = dto.evaluacion_pares;
    if (dto.ponderacion_grupal !== undefined) cambios.ponderacion_grupal = dto.ponderacion_grupal;
    if (dto.disponible_desde !== undefined) {
      cambios.disponible_desde = dto.disponible_desde ? new Date(dto.disponible_desde) : null;
    }
    if (dto.disponible_hasta !== undefined) {
      cambios.disponible_hasta = dto.disponible_hasta ? new Date(dto.disponible_hasta) : null;
    }

    if (Object.keys(cambios).length > 0) {
      await this.dataSource
        .getRepository(EvaluacionGrupal)
        .update({ evaluacion_grupal_id: evaluacionId }, cambios);
    }

    return this.obtener(docenteId, evaluacionId);
  }

  async eliminar(docenteId: number, evaluacionId: number): Promise<void> {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);

    if (await this.tieneTrabajo(evaluacionId)) {
      throw new ConflictException(
        'Esta evaluación ya tiene trabajo de los estudiantes y no se puede eliminar.',
      );
    }

    await this.dataSource
      .getRepository(EvaluacionGrupal)
      .delete({ evaluacion_grupal_id: evaluacionId });
  }

  // ------------------------------------------------------------------
  // Preguntas
  // ------------------------------------------------------------------

  /**
   * Reemplaza la lista de preguntas. Las que traen `id` se conservan (y con
   * ellas sus respuestas); las que ya no vienen se eliminan.
   */
  async guardarPreguntas(
    docenteId: number,
    evaluacionId: number,
    dto: GuardarPreguntasGrupalesDto,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);

    if (evaluacion.modalidad === 'documento') {
      throw new BadRequestException(
        'Esta evaluación es solo de documento. Cambia la modalidad para agregar preguntas.',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(PreguntaGrupal);
      const actuales = await repo.find({ where: { evaluacion_grupal_id: evaluacionId } });
      const idsActuales = new Set(actuales.map((p) => p.pregunta_grupal_id));
      const idsEnviados = new Set(
        dto.preguntas.filter((p) => p.id !== undefined).map((p) => p.id as number),
      );

      for (const id of idsEnviados) {
        if (!idsActuales.has(id)) {
          throw new BadRequestException('Una de las preguntas no pertenece a esta evaluación');
        }
      }

      const aBorrar = actuales.filter((p) => !idsEnviados.has(p.pregunta_grupal_id));
      if (aBorrar.length > 0) {
        const conRespuestas = await manager
          .getRepository(RespuestaGrupal)
          .createQueryBuilder('r')
          .where('r.pregunta_grupal_id IN (:...ids)', {
            ids: aBorrar.map((p) => p.pregunta_grupal_id),
          })
          .andWhere("r.texto <> ''")
          .getExists();

        if (conRespuestas) {
          throw new ConflictException(
            'No puedes eliminar preguntas que ya tienen respuestas de los estudiantes.',
          );
        }

        await repo.delete(aBorrar.map((p) => p.pregunta_grupal_id));
      }

      for (const [indice, pregunta] of dto.preguntas.entries()) {
        const datos = {
          enunciado: pregunta.enunciado.trim(),
          puntaje: pregunta.puntaje.toFixed(2),
          orden: indice + 1,
        };

        if (pregunta.id !== undefined) {
          await repo.update({ pregunta_grupal_id: pregunta.id }, datos);
        } else {
          await repo.insert({ ...datos, evaluacion_grupal_id: evaluacionId });
        }
      }
    });

    return this.obtener(docenteId, evaluacionId);
  }

  // ------------------------------------------------------------------
  // Publicación
  // ------------------------------------------------------------------

  async publicar(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);

    if (evaluacion.estado === 'publicada') {
      throw new ConflictException('La evaluación ya está publicada');
    }

    const totalPreguntas = await this.dataSource
      .getRepository(PreguntaGrupal)
      .countBy({ evaluacion_grupal_id: evaluacionId });
    const preparacion = await this.calcularPreparacion(evaluacion, totalPreguntas);

    if (preparacion.problemas.length > 0) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        message: 'Faltan datos para publicar la evaluación',
        problemas: preparacion.problemas,
      });
    }

    await this.dataSource
      .getRepository(EvaluacionGrupal)
      .update({ evaluacion_grupal_id: evaluacionId }, { estado: 'publicada' });

    return this.obtener(docenteId, evaluacionId);
  }

  async despublicar(docenteId: number, evaluacionId: number) {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);

    if (await this.tieneTrabajo(evaluacionId)) {
      throw new ConflictException(
        'Los estudiantes ya empezaron a trabajar: no se puede volver a borrador.',
      );
    }

    await this.dataSource.getRepository(EvaluacionGrupal).update(
      { evaluacion_grupal_id: evaluacionId },
      { estado: 'borrador', calificaciones_publicadas_en: null },
    );

    return this.obtener(docenteId, evaluacionId);
  }

  // ------------------------------------------------------------------
  // Reglas internas
  // ------------------------------------------------------------------

  /** ¿Algún estudiante ya trabajó (tareas, respuestas, entrega)? */
  async tieneTrabajo(evaluacionId: number): Promise<boolean> {
    const equipos = await this.dataSource
      .getRepository(EquipoGrupal)
      .find({ where: { evaluacion_grupal_id: evaluacionId }, select: { equipo_grupal_id: true } });

    if (equipos.length === 0) return false;
    const ids = equipos.map((e) => e.equipo_grupal_id);

    const [tareas, actividad, entregas, respuestas] = await Promise.all([
      this.existeEn(TareaEquipo, ids),
      this.existeEn(ActividadEquipo, ids),
      this.dataSource.getRepository(EntregaGrupal).existsBy({ evaluacion_grupal_id: evaluacionId }),
      this.dataSource
        .getRepository(RespuestaGrupal)
        .createQueryBuilder('r')
        .where('r.equipo_grupal_id IN (:...ids)', { ids })
        .andWhere("r.texto <> ''")
        .getExists(),
    ]);

    return tareas || actividad || entregas || respuestas;
  }

  private async existeEn(
    entidad: typeof TareaEquipo | typeof ActividadEquipo,
    equipoIds: number[],
  ): Promise<boolean> {
    return this.dataSource
      .getRepository(entidad)
      .createQueryBuilder('t')
      .where('t.equipo_grupal_id IN (:...ids)', { ids: equipoIds })
      .getExists();
  }

  private async validarCambiosEnPublicada(
    evaluacion: EvaluacionGrupal,
    dto: ActualizarEvaluacionGrupalDto,
  ): Promise<void> {
    const cambiaEstructura =
      (dto.modalidad !== undefined && dto.modalidad !== evaluacion.modalidad) ||
      (dto.modo_respuesta !== undefined && dto.modo_respuesta !== evaluacion.modo_respuesta);

    if (cambiaEstructura && (await this.tieneTrabajo(evaluacion.evaluacion_grupal_id))) {
      throw new ConflictException(
        'Los estudiantes ya empezaron a trabajar: no se puede cambiar la modalidad ni el modo de respuesta.',
      );
    }
  }

  private async calcularPreparacion(
    evaluacion: EvaluacionGrupal,
    totalPreguntas: number,
  ): Promise<PreparacionEvaluacion> {
    const problemas: string[] = [];
    const advertencias: string[] = [];
    const usaDocumento = evaluacion.modalidad !== 'preguntas';
    const usaPreguntas = evaluacion.modalidad !== 'documento';

    if (usaDocumento && !evaluacion.instrucciones?.trim()) {
      problemas.push('Escribe las instrucciones del documento o proyecto.');
    }

    if (usaPreguntas && totalPreguntas === 0) {
      problemas.push('Agrega al menos una pregunta.');
    }

    if (evaluacion.disponible_hasta && evaluacion.disponible_hasta < new Date()) {
      problemas.push('La fecha límite ya pasó. Ajusta las fechas.');
    }

    const [equipos, integrantes, estudiantes] = await Promise.all([
      this.dataSource
        .getRepository(EquipoGrupal)
        .countBy({ evaluacion_grupal_id: evaluacion.evaluacion_grupal_id }),
      this.dataSource
        .getRepository(EquipoIntegrante)
        .countBy({ evaluacion_grupal_id: evaluacion.evaluacion_grupal_id }),
      this.dataSource.getRepository(Inscripcion).countBy({ paralelo_id: evaluacion.paralelo_id }),
    ]);

    if (equipos === 0) {
      problemas.push('Crea los equipos (manual o automáticamente).');
    } else if (integrantes < estudiantes) {
      advertencias.push(
        `${estudiantes - integrantes} estudiante(s) del paralelo siguen sin equipo y no podrán participar.`,
      );
    }

    if (usaDocumento && !evaluacion.rubrica?.trim()) {
      advertencias.push(
        'No definiste una rúbrica: la IA usará criterios generales y los estudiantes no verán cómo se evalúa.',
      );
    }

    return { problemas, advertencias };
  }

  private async cargarConParalelo(docenteId: number, evaluacionId: number) {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);

    return this.dataSource
      .getRepository(EvaluacionGrupal)
      .createQueryBuilder('e')
      .innerJoinAndSelect('e.paralelo', 'p')
      .leftJoinAndSelect('p.materia', 'm')
      .leftJoinAndSelect('p.semestre', 's')
      .where('e.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .getOneOrFail();
  }

  private async tamanoMayorDeEquipo(evaluacionId: number): Promise<number> {
    const fila = await this.dataSource
      .getRepository(EquipoIntegrante)
      .createQueryBuilder('ei')
      .select('COUNT(*)', 'total')
      .where('ei.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .groupBy('ei.equipo_grupal_id')
      .orderBy('total', 'DESC')
      .limit(1)
      .getRawOne<{ total: string }>();

    return fila ? Number(fila.total) : 0;
  }

  private async contarEquipos(ids: number[]): Promise<Map<number, number>> {
    const filas = await this.dataSource
      .getRepository(EquipoGrupal)
      .createQueryBuilder('t')
      .select('t.evaluacion_grupal_id', 'clave')
      .addSelect('COUNT(*)', 'total')
      .where('t.evaluacion_grupal_id IN (:...ids)', { ids })
      .groupBy('t.evaluacion_grupal_id')
      .getRawMany<{ clave: number; total: string }>();

    return new Map(filas.map((f) => [Number(f.clave), Number(f.total)]));
  }

  private validarFechas(
    desde: string | null | undefined,
    hasta: string | null | undefined,
  ): void {
    if (desde && hasta && new Date(hasta) <= new Date(desde)) {
      throw new BadRequestException('La fecha límite debe ser posterior a la fecha de inicio');
    }
  }

  private textoOpcional(valor: string | null | undefined): string | null {
    const texto = valor?.trim();
    return texto ? texto : null;
  }

  private aResumen(e: EvaluacionGrupal) {
    return {
      id: e.evaluacion_grupal_id,
      titulo: e.titulo,
      modalidad: e.modalidad,
      modo_respuesta: e.modo_respuesta,
      estado: e.estado,
      estado_ventana: estadoVentana(e),
      integrantes_por_equipo: e.integrantes_por_equipo,
      ver_otros_equipos: e.ver_otros_equipos,
      equipos_bloqueados: e.equipos_bloqueados,
      evaluacion_pares: e.evaluacion_pares,
      ponderacion_grupal: e.ponderacion_grupal,
      disponible_desde: e.disponible_desde,
      disponible_hasta: e.disponible_hasta,
      calificaciones_publicadas_en: e.calificaciones_publicadas_en,
      paralelo_id: e.paralelo_id,
      paralelo: e.paralelo?.nombre_paralelo ?? null,
      materia: e.paralelo?.materia?.nombre ?? null,
      periodo: e.paralelo?.semestre?.gestion ?? null,
    };
  }
}
