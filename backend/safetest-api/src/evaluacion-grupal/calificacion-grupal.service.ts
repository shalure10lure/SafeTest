import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { IA_CONFIG, type IaConfig } from '../config/ia.config';
import { ErrorGeneracionIa } from '../ia/ia.errors';
import { AI_CORRECCION_PROVIDER, type AiProvider } from '../ia/providers/ai.provider';
import { AccesoGrupalService } from './acceso-grupal.service';
import type {
  CalificarEquipoDto,
  CalificarIndividualDto,
  CalificarRespuestaDto,
} from './dto/calificacion-grupal.dto';
import { ActividadEquipo } from './entity/actividad-equipo.entity';
import { CalificacionEquipo } from './entity/calificacion-equipo.entity';
import { CalificacionIndividual, type PropuestaIndividual } from './entity/calificacion-individual.entity';
import { EntregaGrupal } from './entity/entrega-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { PreguntaGrupal } from './entity/pregunta-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { TareaEquipo } from './entity/tarea-equipo.entity';
import { ValoracionPar } from './entity/valoracion-par.entity';
import {
  etiquetaEstado,
  limpiarEscapesMarkdown,
  REGLAS_EVIDENCIA,
  refinarPropuesta,
  resumirColaboracion,
} from './ia-evidencias';
import {
  aNumero,
  calcularNotaFinal,
  configuracionCalificacion,
  estadoVentana,
  promedio,
  recortarTexto,
  corregirNombreArchivo,
  separarTituloDescripcion,
} from './evaluacion-grupal.utils';

/** Si una corrección lleva más de esto «procesando», se considera perdida. */
const VENCIMIENTO_IA_MS = 5 * 60 * 1000;
const RUBRICA_GENERAL =
  'Valora si el documento responde a las instrucciones, la claridad y organización, la profundidad de los argumentos, el uso de ejemplos o evidencia y la calidad de las conclusiones.';

@Injectable()
export class CalificacionGrupalService {
  private readonly logger = new Logger(CalificacionGrupalService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
    @Inject(AI_CORRECCION_PROVIDER) private readonly ia: AiProvider,
    @Inject(IA_CONFIG) private readonly iaConfig: IaConfig,
  ) {}

  // ------------------------------------------------------------------
  // Seguimiento de un equipo (pantalla del docente)
  // ------------------------------------------------------------------

  async seguimientoEquipo(docenteId: number, evaluacionId: number, equipoId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const equipo = await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId);
    const integrantes = await this.acceso.integrantesDelEquipo(equipoId);
    const nombres = new Map(integrantes.map((i) => [i.estudiante_id, i.nombre_completo]));

    const [tareas, actividad, preguntas, respuestas, entrega, calificacion, individuales, valoraciones] =
      await Promise.all([
        this.dataSource.getRepository(TareaEquipo).find({
          where: { equipo_grupal_id: equipoId },
          order: { creada_en: 'ASC' },
        }),
        this.dataSource.getRepository(ActividadEquipo).find({
          where: { equipo_grupal_id: equipoId },
          order: { creada_en: 'DESC' },
          take: 150,
        }),
        this.dataSource.getRepository(PreguntaGrupal).find({
          where: { evaluacion_grupal_id: evaluacionId },
          order: { orden: 'ASC' },
        }),
        this.dataSource.getRepository(RespuestaGrupal).find({ where: { equipo_grupal_id: equipoId } }),
        this.dataSource.getRepository(EntregaGrupal).findOne({
          where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
        }),
        this.dataSource.getRepository(CalificacionEquipo).findOne({
          where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
        }),
        this.dataSource.getRepository(CalificacionIndividual).find({
          where: { evaluacion_grupal_id: evaluacionId },
        }),
        this.dataSource.getRepository(ValoracionPar).find({ where: { evaluacion_grupal_id: evaluacionId } }),
      ]);

    const miembros = new Set(integrantes.map((i) => i.estudiante_id));
    const entregasIndividuales = new Map(
      (
        await this.dataSource
          .getRepository(EquipoIntegrante)
          .findBy({ equipo_grupal_id: equipoId })
      ).map((fila) => [fila.estudiante_id, fila.entregado_en]),
    );
    const acciones = new Map<number, { total: number; ultima: Date | null }>();
    for (const fila of await this.dataSource
      .getRepository(ActividadEquipo)
      .createQueryBuilder('a')
      .select('a.estudiante_id', 'estudiante')
      .addSelect('COUNT(*)', 'total')
      .addSelect('MAX(a.creada_en)', 'ultima')
      .where('a.equipo_grupal_id = :equipoId', { equipoId })
      .andWhere('a.estudiante_id IS NOT NULL')
      .groupBy('a.estudiante_id')
      .getRawMany<{ estudiante: number; total: string; ultima: Date }>()) {
      acciones.set(Number(fila.estudiante), { total: Number(fila.total), ultima: fila.ultima });
    }

    const totalPuntos = preguntas.reduce((suma, p) => suma + Number(p.puntaje), 0);
    const configCalificacion = configuracionCalificacion(
      evaluacion.modalidad,
      evaluacion.evaluacion_pares,
      evaluacion.ponderacion_grupal,
    );

    return {
      evaluacion: {
        id: evaluacion.evaluacion_grupal_id,
        titulo: evaluacion.titulo,
        modalidad: evaluacion.modalidad,
        modo_respuesta: evaluacion.modo_respuesta,
        ...configCalificacion,
        estado_ventana: estadoVentana(evaluacion),
        calificaciones_publicadas_en: evaluacion.calificaciones_publicadas_en,
      },
      equipo: {
        id: equipo.equipo_grupal_id,
        nombre: equipo.nombre,
        entregado_en: equipo.entregado_en,
        entregado_por: equipo.entregado_por_id ? (nombres.get(equipo.entregado_por_id) ?? null) : null,
      },
      integrantes: integrantes.map((integrante) => {
        const id = integrante.estudiante_id;
        const recibidas = valoraciones.filter((v) => v.evaluado_id === id && v.evaluador_id !== id);
        const propia = valoraciones.find((v) => v.evaluador_id === id && v.evaluado_id === id);
        const individual = individuales.find((i) => i.estudiante_id === id);
        const tareasPropias = tareas.filter((t) => t.asignada_a_id === id);

        return {
          ...integrante,
          acciones: acciones.get(id)?.total ?? 0,
          ultima_accion: acciones.get(id)?.ultima ?? null,
          tareas_asignadas: tareasPropias.length,
          tareas_completadas: tareasPropias.filter((t) => t.estado === 'completada').length,
          valoracion_companeros: promedio(recibidas.map((v) => v.puntaje)),
          cantidad_valoraciones: recibidas.length,
          autoevaluacion: propia?.puntaje ?? null,
          // Solo el docente ve los comentarios y quién los escribió.
          comentarios_recibidos: recibidas
            .filter((v) => v.comentario)
            .map((v) => ({
              de: nombres.get(v.evaluador_id) ?? 'Compañero',
              puntaje: v.puntaje,
              comentario: v.comentario as string,
            })),
          comentario_autoevaluacion: propia?.comentario ?? null,
          nota_individual:
            evaluacion.modalidad === 'documento' ? null : aNumero(individual?.nota_individual),
          observaciones_individual:
            evaluacion.modalidad === 'documento' ? null : individual?.observaciones ?? null,
          ia_propuesta: individual?.ia_propuesta ?? null,
          sugerencia_preguntas: preguntas.some((p) => p.modo_respuesta === 'individual')
            ? this.sugerenciaPreguntas(
                preguntas.filter((p) => p.modo_respuesta === 'individual'),
                respuestas.filter((r) => r.estudiante_id === id),
              )
            : null,
          entrega_individual: entregasIndividuales.get(id) ?? null,
        };
      }),
      tareas: tareas.map((t) => ({
        id: t.tarea_equipo_id,
        ...separarTituloDescripcion(t.titulo, t.descripcion),
        estado: t.estado,
        asignada_a_id: t.asignada_a_id,
        asignada_a: t.asignada_a_id ? (nombres.get(t.asignada_a_id) ?? null) : null,
      })),
      actividad: actividad.map((a) => ({
        id: a.actividad_equipo_id,
        estudiante: a.estudiante_id ? (nombres.get(a.estudiante_id) ?? 'Exintegrante') : null,
        tipo: a.tipo,
        detalle: a.detalle,
        fecha: a.creada_en,
      })),
      preguntas: preguntas.map((pregunta) => ({
        id: pregunta.pregunta_grupal_id,
        enunciado: pregunta.enunciado,
        puntaje_max: Number(pregunta.puntaje),
        modo_respuesta: pregunta.modo_respuesta,
        respuestas: respuestas
          .filter((r) => r.pregunta_grupal_id === pregunta.pregunta_grupal_id)
          .filter((r) => r.estudiante_id === null || miembros.has(r.estudiante_id))
          .map((r) => ({
            id: r.respuesta_grupal_id,
            estudiante_id: r.estudiante_id,
            autor:
              r.estudiante_id !== null
                ? (nombres.get(r.estudiante_id) ?? null)
                : r.actualizado_por_id
                  ? (nombres.get(r.actualizado_por_id) ?? null)
                  : null,
            texto: r.texto,
            puntaje: aNumero(r.puntaje),
            retroalimentacion: r.retroalimentacion,
            actualizado_en: r.actualizado_en,
          })),
      })),
      sugerencia_preguntas_equipo: preguntas.some((p) => p.modo_respuesta === 'colaborativa')
        ? this.sugerenciaPreguntas(
            preguntas.filter((p) => p.modo_respuesta === 'colaborativa'),
            respuestas.filter((r) => r.estudiante_id === null),
          )
        : null,
      total_puntos_preguntas: totalPuntos,
      entrega: entrega ? this.aEntregaDto(entrega, nombres) : null,
      calificacion: this.aCalificacionDto(calificacion, entrega, this.huellaConfiguracionIa(evaluacion)),
    };
  }

  // ------------------------------------------------------------------
  // Notas
  // ------------------------------------------------------------------

  async calificarEquipo(
    docenteId: number,
    evaluacionId: number,
    equipoId: number,
    dto: CalificarEquipoDto,
  ) {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId);

    const fila = await this.obtenerOCrearCalificacion(evaluacionId, equipoId);
    const nota = Math.round(dto.nota_grupal * 100) / 100;
    const iaLista = fila.ia_estado === 'lista' && fila.ia_puntaje !== null;
    const origen = iaLista ? (aNumero(fila.ia_puntaje) === nota ? 'ia' : 'ia_editada') : 'manual';

    await this.dataSource.getRepository(CalificacionEquipo).update(
      { calificacion_equipo_id: fila.calificacion_equipo_id },
      {
        nota_grupal: nota.toFixed(2),
        observaciones: dto.observaciones?.trim() || null,
        nota_origen: origen,
        calificada_en: new Date(),
        ...(iaLista ? { ia_resuelta: true } : {}),
      },
    );

    return this.seguimientoEquipo(docenteId, evaluacionId, equipoId);
  }

  async calificarIndividual(
    docenteId: number,
    evaluacionId: number,
    estudianteId: number,
    dto: CalificarIndividualDto,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (evaluacion.modalidad === 'documento') {
      throw new BadRequestException('Este proyecto se califica únicamente como equipo.');
    }
    const equipo = await this.acceso.equipoDelEstudiante(evaluacionId, estudianteId);

    if (!equipo) {
      throw new NotFoundException('El estudiante no pertenece a ningún equipo de esta evaluación');
    }

    await this.dataSource.getRepository(CalificacionIndividual).upsert(
      {
        evaluacion_grupal_id: evaluacionId,
        estudiante_id: estudianteId,
        nota_individual: (Math.round(dto.nota_individual * 100) / 100).toFixed(2),
        observaciones: dto.observaciones?.trim() || null,
        calificada_en: new Date(),
        // Al calificar, la propuesta queda resuelta y deja de estar pendiente.
        ia_propuesta: null,
      },
      ['evaluacion_grupal_id', 'estudiante_id'],
    );

    return this.seguimientoEquipo(docenteId, evaluacionId, equipo.equipo_grupal_id);
  }

  async calificarRespuesta(
    docenteId: number,
    evaluacionId: number,
    respuestaId: number,
    dto: CalificarRespuestaDto,
  ) {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);

    const respuesta = await this.dataSource
      .getRepository(RespuestaGrupal)
      .createQueryBuilder('r')
      .innerJoinAndSelect('r.pregunta', 'p')
      .where('r.respuesta_grupal_id = :respuestaId', { respuestaId })
      .andWhere('p.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .getOne();

    if (!respuesta) {
      throw new NotFoundException('La respuesta no existe');
    }

    if (dto.puntaje > Number(respuesta.pregunta.puntaje)) {
      throw new BadRequestException(
        `El puntaje máximo de esta pregunta es ${Number(respuesta.pregunta.puntaje)}`,
      );
    }

    await this.dataSource.getRepository(RespuestaGrupal).update(
      { respuesta_grupal_id: respuestaId },
      {
        puntaje: (Math.round(dto.puntaje * 100) / 100).toFixed(2),
        retroalimentacion: dto.retroalimentacion?.trim() || null,
      },
    );

    return this.seguimientoEquipo(docenteId, evaluacionId, respuesta.equipo_grupal_id);
  }

  /**
   * El docente devuelve el trabajo al equipo para que lo corrija. Solo mientras
   * las notas no estén publicadas, para no cambiar lo que ya vieron.
   */
  async reabrirEntrega(docenteId: number, evaluacionId: number, equipoId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const equipo = await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId);

    if (!equipo.entregado_en) {
      throw new ConflictException('Este equipo no tiene una entrega final que reabrir.');
    }
    if (evaluacion.calificaciones_publicadas_en) {
      throw new ConflictException('Las notas ya están publicadas: oculta las notas antes de reabrir la entrega.');
    }
    if (estadoVentana(evaluacion) === 'cerrada') {
      throw new ConflictException(
        'La fecha límite ya pasó. Amplía la fecha límite en la configuración antes de reabrir la entrega.',
      );
    }

    await this.dataSource
      .getRepository(EquipoGrupal)
      .update({ equipo_grupal_id: equipoId }, { entregado_en: null, entregado_por_id: null });
    await this.acceso.registrarActividad(equipoId, null, 'entrega_reabierta', 'El docente reabrió la entrega del equipo');

    return this.seguimientoEquipo(docenteId, evaluacionId, equipoId);
  }

  /** Devuelve a un estudiante su parte individual (respuestas y valoraciones) para que la corrija. */
  async reabrirEntregaIndividual(docenteId: number, evaluacionId: number, estudianteId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (evaluacion.modalidad === 'documento') {
      throw new BadRequestException('Este proyecto no requiere una entrega individual.');
    }
    const equipo = await this.acceso.equipoDelEstudiante(evaluacionId, estudianteId);

    if (!equipo) {
      throw new NotFoundException('El estudiante no pertenece a ningún equipo de esta evaluación');
    }
    if (evaluacion.calificaciones_publicadas_en) {
      throw new ConflictException('Las notas ya están publicadas: oculta las notas antes de reabrir.');
    }
    if (estadoVentana(evaluacion) === 'cerrada') {
      throw new ConflictException('La fecha límite ya pasó. Amplía la fecha límite antes de reabrir.');
    }

    const resultado = await this.dataSource
      .getRepository(EquipoIntegrante)
      .update({ equipo_grupal_id: equipo.equipo_grupal_id, estudiante_id: estudianteId }, { entregado_en: null });
    if (!resultado.affected) {
      throw new ConflictException('Este estudiante no tiene entrega individual que reabrir.');
    }
    // Las respuestas pueden cambiar: la propuesta anterior ya no sirve.
    await this.dataSource
      .getRepository(CalificacionIndividual)
      .update({ evaluacion_grupal_id: evaluacionId, estudiante_id: estudianteId }, { ia_propuesta: null });
    await this.acceso.registrarActividad(equipo.equipo_grupal_id, null, 'entrega_reabierta', 'El docente reabrió la parte individual de un integrante');

    return this.seguimientoEquipo(docenteId, evaluacionId, equipo.equipo_grupal_id);
  }

  // ------------------------------------------------------------------
  // Corrección con IA (propuesta, nunca nota automática)
  // ------------------------------------------------------------------

  async solicitarIa(docenteId: number, evaluacionId: number, equipoId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const equipo = await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId);

    if (evaluacion.modalidad === 'preguntas') {
      throw new BadRequestException('Esta evaluación no recibe documentos, no hay nada que corregir con IA.');
    }

    const entrega = await this.dataSource.getRepository(EntregaGrupal).findOne({
      where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
    });

    if (!entrega) {
      throw new ConflictException('El equipo todavía no entregó su documento.');
    }

    if (!equipo.entregado_en && estadoVentana(evaluacion) !== 'cerrada') {
      throw new ConflictException(
        'El equipo todavía no hizo la entrega final. Puedes corregir con IA cuando entregue o cuando cierre la fecha límite.',
      );
    }

    if (!entrega.texto_extraido?.trim()) {
      throw new ConflictException(
        'No se pudo leer texto del documento (¿es un PDF escaneado?). Corrígelo manualmente.',
      );
    }

    const fila = await this.obtenerOCrearCalificacion(evaluacionId, equipoId);
    const enCurso =
      fila.ia_estado === 'procesando' &&
      fila.ia_solicitada_en !== null &&
      Date.now() - fila.ia_solicitada_en.getTime() < VENCIMIENTO_IA_MS;

    if (enCurso) {
      throw new ConflictException('La IA ya está revisando este documento. Espera unos segundos.');
    }

    const solicitadaEn = new Date();
    await this.dataSource.getRepository(CalificacionEquipo).update(
      { calificacion_equipo_id: fila.calificacion_equipo_id },
      {
        ia_estado: 'procesando',
        ia_solicitada_en: solicitadaEn,
        ia_puntaje: null,
        ia_valoracion: null,
        ia_explicacion: null,
        ia_errores: [],
        ia_detalle: null,
        ia_confianza: null,
        ia_proveedor: null,
        ia_modelo: null,
        ia_entrega_version: null,
        ia_mensaje_error: null,
        ia_resuelta: false,
      },
    );

    // La IA puede tardar más que el timeout HTTP del navegador: se responde ya
    // y el panel consulta el estado.
    void this.ejecutarIa(evaluacion, entrega, fila.calificacion_equipo_id, solicitadaEn);

    return this.seguimientoEquipo(docenteId, evaluacionId, equipoId);
  }

  /**
   * Registro objetivo de participación del equipo para que la IA no tenga que deducir la
   * colaboración de la portada. Va sin nombres («Integrante 1»…); los nombres solo se usan aquí
   * para descartar «evidencias» que son únicamente nombres.
   */
  private async datosColaboracion(entrega: EntregaGrupal): Promise<{ resumen: string; nombres: string[] }> {
    const equipoId = entrega.equipo_grupal_id;
    const integrantes = [...(await this.acceso.integrantesDelEquipo(equipoId))].sort((a, b) => a.estudiante_id - b.estudiante_id);
    const [actividad, tareas, respuestas] = await Promise.all([
      this.dataSource.getRepository(ActividadEquipo).find({ where: { equipo_grupal_id: equipoId } }),
      this.dataSource.getRepository(TareaEquipo).find({ where: { equipo_grupal_id: equipoId } }),
      this.dataSource.getRepository(RespuestaGrupal).find({ where: { equipo_grupal_id: equipoId } }),
    ]);

    return {
      nombres: integrantes.map((i) => i.nombre_completo),
      resumen: resumirColaboracion({
        integrantes: integrantes.map((i) => {
          const propias = tareas.filter((t) => t.asignada_a_id === i.estudiante_id);
          return {
            acciones: actividad.filter((a) => a.estudiante_id === i.estudiante_id).length,
            tareasAsignadas: propias.length,
            tareasCompletadas: propias.filter((t) => t.estado === 'completada').length,
            respuestas: respuestas.filter(
              (r) => (r.estudiante_id ?? r.actualizado_por_id) === i.estudiante_id && r.texto.trim() !== '',
            ).length,
            subioDocumento: entrega.entregado_por_id === i.estudiante_id,
          };
        }),
      }),
    };
  }

  /** Propone la nota de un estudiante usando solo sus propias respuestas. */
  async solicitarIaIndividual(docenteId: number, evaluacionId: number, estudianteId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const equipo = await this.acceso.equipoDelEstudiante(evaluacionId, estudianteId);
    if (!equipo) throw new NotFoundException('El estudiante no pertenece a ningún equipo de esta evaluación');

    const preguntas = await this.dataSource.getRepository(PreguntaGrupal).find({
      where: { evaluacion_grupal_id: evaluacionId, modo_respuesta: 'individual' },
      order: { orden: 'ASC' },
    });
    if (preguntas.length === 0) throw new BadRequestException('Esta evaluación no tiene preguntas individuales.');

    const integrante = await this.dataSource
      .getRepository(EquipoIntegrante)
      .findOneBy({ equipo_grupal_id: equipo.equipo_grupal_id, estudiante_id: estudianteId });
    if (!integrante?.entregado_en && estadoVentana(evaluacion) !== 'cerrada') {
      throw new ConflictException('Espera a que entregue su parte individual o a que cierre la fecha límite.');
    }

    const respuestas = await this.dataSource
      .getRepository(RespuestaGrupal)
      .findBy({ equipo_grupal_id: equipo.equipo_grupal_id, estudiante_id: estudianteId });
    const texto = (id: number) => respuestas.find((r) => r.pregunta_grupal_id === id)?.texto?.trim() ?? '';
    const sinResponder = preguntas.filter((p) => !texto(p.pregunta_grupal_id)).length;

    let propuesta: PropuestaIndividual = {
      nota: null,
      observaciones: 'Requiere revisión docente: no hay respuestas individuales registradas para evaluar.',
    };

    if (sinResponder < preguntas.length) {
      const enunciado = preguntas
        .map((p, i) => `Pregunta ${i + 1} (${Number(p.puntaje)} puntos): ${p.enunciado}`)
        .join('\n');
      const rubrica = [
        evaluacion.rubrica?.trim() || 'Valora corrección, comprensión y justificación.',
        'Pondera cada pregunta según sus puntos; una sin respuesta vale 0.',
        'En lenguaje sencillo indica qué hizo bien y, por cada error, por qué corregirlo, cómo mejorarlo y el criterio relacionado.',
      ].join('\n');
      const respuesta = preguntas
        .map((p, i) => `Respuesta ${i + 1}: ${texto(p.pregunta_grupal_id) || '(sin respuesta)'}`)
        .join('\n\n');
      const limite = Math.floor((this.iaConfig.maxCaracteresTotales - enunciado.length - rubrica.length - 1500) * 0.8);
      // Si no cabe todo, no se califica a partir de una parte.
      if (respuesta.length > limite) {
        throw new BadRequestException('Las respuestas son demasiado largas para la IA. Califica manualmente.');
      }

      try {
        const r = await this.ia.corregirRespuesta({
          enunciado,
          tipo_respuesta: 'desarrollo',
          respuesta_estudiante: respuesta,
          criterio: { rubrica },
          puntaje_max: 100,
        });
        propuesta = {
          nota: Math.round(Math.min(100, Math.max(0, r.puntaje_sugerido)) * 100) / 100,
          observaciones: [
            r.valoracion,
            r.explicacion,
            ...r.errores.map((e) => `• ${e.descripcion}`),
            sinResponder ? `Preguntas sin responder: ${sinResponder}.` : '',
          ].filter(Boolean).join('\n'),
        };
      } catch (error) {
        if (error instanceof ErrorGeneracionIa) throw new ConflictException(error.message);
        throw error;
      }
    }

    await this.dataSource.getRepository(CalificacionIndividual).upsert(
      { evaluacion_grupal_id: evaluacionId, estudiante_id: estudianteId, ia_propuesta: propuesta },
      ['evaluacion_grupal_id', 'estudiante_id'],
    );
    return this.seguimientoEquipo(docenteId, evaluacionId, equipo.equipo_grupal_id);
  }

  /** Rechaza la propuesta individual; la nota oficial no se toca. */
  async descartarIaIndividual(docenteId: number, evaluacionId: number, estudianteId: number) {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const equipo = await this.acceso.equipoDelEstudiante(evaluacionId, estudianteId);
    if (!equipo) throw new NotFoundException('El estudiante no pertenece a ningún equipo de esta evaluación');

    await this.dataSource
      .getRepository(CalificacionIndividual)
      .update({ evaluacion_grupal_id: evaluacionId, estudiante_id: estudianteId }, { ia_propuesta: null });

    return this.seguimientoEquipo(docenteId, evaluacionId, equipo.equipo_grupal_id);
  }

  /** Copia la propuesta de la IA como nota (el docente la confirma al aceptar). */
  async aceptarIa(docenteId: number, evaluacionId: number, equipoId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId);
    const fila = await this.obtenerOCrearCalificacion(evaluacionId, equipoId);

    if (fila.ia_estado !== 'lista' || fila.ia_puntaje === null) {
      throw new ConflictException('No hay una propuesta de la IA para aceptar.');
    }

    if (fila.ia_resuelta) {
      throw new ConflictException(
        'Esta propuesta ya fue resuelta. Para cambiar la nota edítala, o pide una nueva revisión.',
      );
    }

    if (fila.ia_detalle?.huella_configuracion !== this.huellaConfiguracionIa(evaluacion)) {
      throw new ConflictException(
        'La rúbrica, las instrucciones o el documento guía cambiaron después de esta revisión. Solicita una nueva revisión antes de aceptar.',
      );
    }

    const entrega = await this.dataSource.getRepository(EntregaGrupal).findOne({
      where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
    });
    if (entrega && fila.ia_entrega_version !== null && fila.ia_entrega_version !== entrega.version) {
      throw new ConflictException(
        'El equipo cambió su entrega después de esta revisión. Pide una nueva revisión antes de aceptar.',
      );
    }

    const observaciones =
      fila.observaciones?.trim() ||
      [
        fila.ia_valoracion,
        fila.ia_explicacion,
        ...(fila.ia_detalle?.criterios ?? []).map(
          (c) => `• ${c.nombre}: ${c.puntos === null ? 'sin puntaje automático' : `${c.puntos}/${c.maximo}`} (${etiquetaEstado(c.estado)})`,
        ),
        ...(fila.ia_errores ?? []).map((e) => `• ${e.descripcion}`),
      ]
        .filter(Boolean)
        .join('\n\n');

    await this.dataSource.getRepository(CalificacionEquipo).update(
      { calificacion_equipo_id: fila.calificacion_equipo_id },
      {
        nota_grupal: fila.ia_puntaje,
        observaciones: observaciones || null,
        nota_origen: 'ia',
        calificada_en: new Date(),
        ia_resuelta: true,
      },
    );

    return this.seguimientoEquipo(docenteId, evaluacionId, equipoId);
  }

  async descartarIa(docenteId: number, evaluacionId: number, equipoId: number) {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId);

    const actual = await this.obtenerOCrearCalificacion(evaluacionId, equipoId);
    if (actual.ia_estado === 'procesando') {
      throw new ConflictException('La IA todavía está revisando. Espera a que termine.');
    }
    if (actual.ia_resuelta) {
      throw new ConflictException(
        'Esta propuesta ya fue usada para calificar. Solo puedes editar la nota o pedir una nueva revisión.',
      );
    }

    await this.dataSource.getRepository(CalificacionEquipo).update(
      { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
      {
        ia_estado: 'sin_solicitar',
        ia_puntaje: null,
        ia_valoracion: null,
        ia_explicacion: null,
        ia_errores: [],
        ia_detalle: null,
        ia_confianza: null,
        ia_proveedor: null,
        ia_modelo: null,
        ia_solicitada_en: null,
        ia_entrega_version: null,
        ia_mensaje_error: null,
        ia_resuelta: false,
      },
    );

    return this.seguimientoEquipo(docenteId, evaluacionId, equipoId);
  }

  private async ejecutarIa(
    evaluacion: EvaluacionGrupal,
    entrega: EntregaGrupal,
    calificacionId: number,
    solicitadaEn: Date,
  ): Promise<void> {
    const repo = this.dataSource.getRepository(CalificacionEquipo);

    try {
      const { enunciado, rubrica: rubricaBase } = this.contextoIa(evaluacion);
      const colaboracion = await this.datosColaboracion(entrega);
      const rubrica = [rubricaBase, REGLAS_EVIDENCIA, colaboracion.resumen].join('\n\n');
      // El prompt escapa símbolos (&, <, >) y añade encabezados: se deja margen.
      const presupuesto = Math.floor(
        (this.iaConfig.maxCaracteresTotales - enunciado.length - rubrica.length - 1500) * 0.8,
      );

      if (presupuesto < 2000) {
        throw new ErrorGeneracionIa('datos_invalidos', 'Las instrucciones y la rúbrica son demasiado largas para la IA.');
      }

      const { texto, recortado } = recortarTexto(entrega.texto_extraido ?? '', presupuesto);
      const resultado = await this.ia.corregirRespuesta({
        enunciado,
        tipo_respuesta: 'desarrollo',
        respuesta_estudiante: texto,
        criterio: { rubrica },
        puntaje_max: 100,
      });
      // Se comprueba lo que dijo la IA: citas reales, colaboración sin portada y suma de criterios.
      const propuesta = refinarPropuesta({
        resultado,
        documento: texto,
        actividad: colaboracion.resumen,
        nombresIntegrantes: colaboracion.nombres,
      });

      const explicacion = recortado
        ? `${propuesta.explicacion}\n\nNota: el documento era muy extenso y la IA analizó solo el inicio.`
        : propuesta.explicacion;

      await repo
        .createQueryBuilder()
        .update()
        .set({
          ia_estado: 'lista',
          ia_puntaje: propuesta.puntaje.toFixed(2),
          ia_valoracion: propuesta.valoracion,
          ia_explicacion: explicacion,
          ia_errores: propuesta.errores,
          ia_detalle: {
            ...propuesta.detalle,
            huella_configuracion: this.huellaConfiguracionIa(evaluacion),
          },
          ia_confianza: propuesta.confianza === null ? null : propuesta.confianza.toFixed(3),
          ia_proveedor: resultado.proveedor,
          ia_modelo: resultado.modelo,
          ia_entrega_version: entrega.version,
          ia_mensaje_error: null,
        })
        .where('calificacion_equipo_id = :calificacionId', { calificacionId })
        .andWhere("ia_estado = 'procesando'")
        .andWhere('ia_solicitada_en = :solicitadaEn', { solicitadaEn })
        .execute();
    } catch (error) {
      const mensaje =
        error instanceof ErrorGeneracionIa
          ? error.message
          : 'No se pudo completar la corrección con IA. Inténtalo de nuevo.';
      this.logger.warn(`Falló la corrección IA (calificación ${calificacionId}): ${mensaje}`);

      await repo
        .createQueryBuilder()
        .update()
        .set({ ia_estado: 'error', ia_mensaje_error: mensaje })
        .where('calificacion_equipo_id = :calificacionId', { calificacionId })
        .andWhere("ia_estado = 'procesando'")
        .execute()
        .catch(() => undefined);
    }
  }

  // ------------------------------------------------------------------
  // Tabla general y publicación de notas
  // ------------------------------------------------------------------

  async tabla(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    return this.armarTabla(evaluacion);
  }

  async publicarCalificaciones(docenteId: number, evaluacionId: number, forzar: boolean) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);

    if (evaluacion.estado !== 'publicada') {
      throw new ConflictException('Publica primero la evaluación.');
    }

    const tabla = await this.armarTabla(evaluacion);

    if (tabla.resumen.pendientes > 0 && !forzar) {
      throw new ConflictException({
        statusCode: 409,
        error: 'Conflict',
        message: `${tabla.resumen.pendientes} estudiante(s) todavía no tienen nota final. ¿Publicar de todos modos?`,
        pendientes: tabla.resumen.pendientes,
      });
    }

    await this.dataSource
      .getRepository(EvaluacionGrupal)
      .update({ evaluacion_grupal_id: evaluacionId }, { calificaciones_publicadas_en: new Date() });

    return this.armarTabla(await this.acceso.evaluacionDelDocente(docenteId, evaluacionId));
  }

  async ocultarCalificaciones(docenteId: number, evaluacionId: number) {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    await this.dataSource
      .getRepository(EvaluacionGrupal)
      .update({ evaluacion_grupal_id: evaluacionId }, { calificaciones_publicadas_en: null });

    return this.armarTabla(await this.acceso.evaluacionDelDocente(docenteId, evaluacionId));
  }

  /** Notas finales de todo el paralelo, listas para mostrar o publicar. */
  async armarTabla(evaluacion: EvaluacionGrupal) {
    const evaluacionId = evaluacion.evaluacion_grupal_id;
    const [estudiantes, equipos, integrantes, califEquipos, califIndividuales, valoraciones] =
      await Promise.all([
        this.acceso.estudiantesDelParalelo(evaluacion.paralelo_id),
        this.dataSource.getRepository(EquipoGrupal).find({ where: { evaluacion_grupal_id: evaluacionId } }),
        this.dataSource.getRepository(EquipoIntegrante).find({ where: { evaluacion_grupal_id: evaluacionId } }),
        this.dataSource.getRepository(CalificacionEquipo).find({ where: { evaluacion_grupal_id: evaluacionId } }),
        this.dataSource.getRepository(CalificacionIndividual).find({ where: { evaluacion_grupal_id: evaluacionId } }),
        this.dataSource.getRepository(ValoracionPar).find({ where: { evaluacion_grupal_id: evaluacionId } }),
      ]);
    const documentos = new Set(
      (
        await this.dataSource
          .getRepository(EntregaGrupal)
          .find({ where: { evaluacion_grupal_id: evaluacionId }, select: { equipo_grupal_id: true } })
      ).map((e) => e.equipo_grupal_id),
    );

    const equipoDe = new Map(integrantes.map((i) => [i.estudiante_id, i.equipo_grupal_id]));
    const nombreEquipo = new Map(equipos.map((e) => [e.equipo_grupal_id, e.nombre]));
    const entregaron = new Set(equipos.filter((e) => e.entregado_en !== null).map((e) => e.equipo_grupal_id));

    const filas = estudiantes.map((estudiante) => {
      const id = estudiante.estudiante_id;
      const equipoId = equipoDe.get(id) ?? null;
      const grupal = aNumero(
        califEquipos.find((c) => c.equipo_grupal_id === equipoId)?.nota_grupal,
      );
      const individual = aNumero(
        califIndividuales.find((c) => c.estudiante_id === id)?.nota_individual,
      );
      const recibidas = valoraciones.filter((v) => v.evaluado_id === id && v.evaluador_id !== id);

      return {
        estudiante_id: id,
        nombre_completo: estudiante.nombre_completo,
        equipo_id: equipoId,
        equipo: equipoId ? (nombreEquipo.get(equipoId) ?? null) : null,
        entrego: equipoId ? entregaron.has(equipoId) : false,
        nota_grupal: grupal,
        nota_individual: evaluacion.modalidad === 'documento' ? null : individual,
        nota_final: calcularNotaFinal(
          grupal,
          individual,
          evaluacion.ponderacion_grupal,
          evaluacion.modalidad,
        ),
        valoracion_companeros:
          evaluacion.modalidad === 'documento' ? null : promedio(recibidas.map((v) => v.puntaje)),
        autoevaluacion:
          evaluacion.modalidad === 'documento'
            ? null
            : (valoraciones.find((v) => v.evaluador_id === id && v.evaluado_id === id)?.puntaje ?? null),
      };
    });

    const conNota = filas.filter((f) => f.nota_final !== null);

    // Estado de cada equipo, para la pantalla de revisión (una fila por equipo).
    const equiposEstado = equipos
      .map((equipo) => {
        const miembros = integrantes.filter((i) => i.equipo_grupal_id === equipo.equipo_grupal_id);
        const calificacion = califEquipos.find((c) => c.equipo_grupal_id === equipo.equipo_grupal_id);
        return {
          id: equipo.equipo_grupal_id,
          nombre: equipo.nombre,
          integrantes: miembros.length,
          entregado_en: equipo.entregado_en,
          tiene_documento: documentos.has(equipo.equipo_grupal_id),
          nota_grupal: aNumero(calificacion?.nota_grupal),
          ia_estado: calificacion?.ia_estado ?? 'sin_solicitar',
          ia_resuelta: calificacion?.ia_resuelta ?? false,
          individuales_entregadas: miembros.filter((m) => m.entregado_en !== null).length,
          individuales_con_nota: miembros.filter((m) =>
            califIndividuales.some((c) => c.estudiante_id === m.estudiante_id && c.nota_individual !== null),
          ).length,
        };
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));

    return {
      evaluacion: {
        id: evaluacionId,
        titulo: evaluacion.titulo,
        ponderacion_grupal: configuracionCalificacion(
          evaluacion.modalidad,
          evaluacion.evaluacion_pares,
          evaluacion.ponderacion_grupal,
        ).ponderacion_grupal,
        calificaciones_publicadas_en: evaluacion.calificaciones_publicadas_en,
      },
      filas,
      equipos: equiposEstado,
      resumen: {
        total: filas.length,
        con_nota_final: conNota.length,
        pendientes: filas.length - conNota.length,
        promedio: promedio(conNota.map((f) => f.nota_final as number)),
      },
    };
  }

  // ------------------------------------------------------------------
  // Auxiliares
  // ------------------------------------------------------------------

  private async obtenerOCrearCalificacion(evaluacionId: number, equipoId: number) {
    const repo = this.dataSource.getRepository(CalificacionEquipo);
    const existente = await repo.findOne({
      where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
    });
    if (existente) return existente;

    await repo
      .createQueryBuilder()
      .insert()
      .values({ evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId })
      .orIgnore()
      .execute();

    return repo.findOneOrFail({
      where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
    });
  }

  /**
   * % obtenido en las preguntas calificadas. Solo se sugiere cuando todas las
   * preguntas tienen puntaje; si no, se informa cuántas faltan.
   */
  private sugerenciaPreguntas(preguntas: PreguntaGrupal[], respuestas: RespuestaGrupal[]) {
    if (preguntas.length === 0) return null;
    const total = preguntas.reduce((suma, p) => suma + Number(p.puntaje), 0);
    const calificadas = preguntas.filter((p) =>
      respuestas.some((r) => r.pregunta_grupal_id === p.pregunta_grupal_id && r.puntaje !== null),
    );
    const obtenido = respuestas.reduce((suma, r) => suma + (aNumero(r.puntaje) ?? 0), 0);

    return {
      porcentaje:
        calificadas.length === preguntas.length && total > 0
          ? Math.round((obtenido / total) * 10000) / 100
          : null,
      calificadas: calificadas.length,
      total: preguntas.length,
    };
  }

  private aEntregaDto(entrega: EntregaGrupal, nombres: Map<number, string>) {
    return {
      nombre_archivo: corregirNombreArchivo(entrega.nombre_archivo),
      tamano_bytes: entrega.tamano_bytes,
      entregado_en: entrega.entregado_en,
      entregado_por: entrega.entregado_por_id ? (nombres.get(entrega.entregado_por_id) ?? null) : null,
      version: entrega.version,
      tiene_texto: Boolean(entrega.texto_extraido?.trim()),
    };
  }

  private contextoIa(evaluacion: EvaluacionGrupal) {
    const guia = evaluacion.guia_texto?.trim();
    return {
      enunciado: [
        evaluacion.instrucciones?.trim() || evaluacion.titulo,
        guia ? `Documento guía del docente:\n${guia.slice(0, 4000)}` : null,
      ]
        .filter(Boolean)
        .join('\n\n')
        .slice(0, 8000),
      rubrica: limpiarEscapesMarkdown((evaluacion.rubrica?.trim() || RUBRICA_GENERAL).slice(0, 6000)),
    };
  }

  private huellaConfiguracionIa(evaluacion: EvaluacionGrupal): string {
    const contexto = this.contextoIa(evaluacion);
    return createHash('sha256').update(JSON.stringify(contexto)).digest('hex');
  }

  private aCalificacionDto(
    fila: CalificacionEquipo | null,
    entrega: EntregaGrupal | null,
    huellaConfiguracion: string,
  ) {
    const vencida =
      fila?.ia_estado === 'procesando' &&
      fila.ia_solicitada_en !== null &&
      Date.now() - fila.ia_solicitada_en.getTime() >= VENCIMIENTO_IA_MS;
    const detalle = fila?.ia_detalle;

    return {
      nota_grupal: aNumero(fila?.nota_grupal),
      observaciones: fila?.observaciones ?? null,
      nota_origen: fila?.nota_origen ?? null,
      calificada_en: fila?.calificada_en ?? null,
      ia: {
        estado: vencida ? 'error' : (fila?.ia_estado ?? 'sin_solicitar'),
        puntaje: aNumero(fila?.ia_puntaje),
        valoracion: fila?.ia_valoracion ?? null,
        explicacion: fila?.ia_explicacion ?? null,
        errores: fila?.ia_errores ?? [],
        detalle: detalle
          ? {
              criterios: detalle.criterios,
              advertencias: detalle.advertencias,
              puntos_por_verificar: detalle.puntos_por_verificar,
              desglose: detalle.desglose,
            }
          : null,
        confianza: aNumero(fila?.ia_confianza),
        modelo: fila?.ia_modelo ?? null,
        mensaje_error: vencida
          ? 'La corrección tardó demasiado. Vuelve a solicitarla.'
          : (fila?.ia_mensaje_error ?? null),
        // La entrega cambió después del análisis: la propuesta quedó vieja.
        resuelta: fila?.ia_resuelta ?? false,
        desactualizada:
          fila?.ia_estado === 'lista' &&
          ((entrega !== null &&
            fila.ia_entrega_version !== null &&
            fila.ia_entrega_version !== entrega.version) ||
            fila.ia_detalle?.huella_configuracion !== huellaConfiguracion),
      },
    };
  }
}
