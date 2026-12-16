import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';

import { AsignacionPregunta } from '../asignacionpregunta/entity/asignacionpregunta.entity';
import { ExamenPregunta } from '../examenpregunta/entity/examenpregunta.entity';
import { ExamenPoolSnapshotPregunta } from '../examenpoolsnapshot/entity/examen-pool-snapshot-pregunta.entity';
import { Inciso } from '../inciso/entity/inciso.entity';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import { formatearPuntaje } from '../reglacorreccion/correccion-puntaje';
import { Examen } from './entity/examen.entity';
import { EnvioResultadosCorreoService } from './envio-resultados-correo.service';
import { calcularAportePregunta } from './puntajes-incisos';
import { EntregaCodigo } from '../programacion/entity/entrega-codigo.entity';
import { resultadoCodigoEstudiante } from '../programacion/resultado-codigo-estudiante';

@Injectable()
export class PublicacionResultadosService {
  private readonly logger = new Logger(PublicacionResultadosService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly correos: EnvioResultadosCorreoService,
  ) {}

  /** HU-32 + HU-34: primero publica las notas y registra los correos en la MISMA transacción. */
  async publicar(examenId: number, docenteId: number) {
    const publicacion = await this.dataSource.transaction(async (manager) => {
      const examen = await manager.getRepository(Examen)
        .createQueryBuilder('examen')
        .where('examen.examen_id = :examenId', { examenId })
        .andWhere('examen.docente_id = :docenteId', { docenteId })
        .setLock('pessimistic_write')
        .getOne();

      if (!examen) throw new NotFoundException('La evaluación no existe o no pertenece al docente.');
      if (examen.estado !== 'publicado') {
        throw new ConflictException('Primero debes publicar la evaluación para que se pueda rendir.');
      }
      // Una segunda solicitud NO vuelve a crear envíos ni modifica la fecha.
      if (examen.resultados_publicados_en !== null) {
        return {
          examen_id: examenId,
          resultados_publicados_en: examen.resultados_publicados_en,
          ya_publicados: true,
          enviar_resultados_correo: examen.enviar_resultados_correo,
        };
      }
      if (examen.calificaciones_revisadas_en === null) {
        throw new ConflictException('Primero confirma la revisión de calificaciones (HU-31).');
      }
      if (!examen.disponible_hasta || new Date(examen.disponible_hasta).getTime() > Date.now()) {
        throw new ConflictException('La evaluación debe haber finalizado antes de publicar resultados.');
      }

      const rendiciones = await manager.getRepository(Rendicion).find({ where: { examen_id: examenId } });
      if (!rendiciones.length) throw new ConflictException('No existen rendiciones para publicar.');
      if (rendiciones.some((r) => r.estado !== 'corregida' || r.nota_final === null)) {
        throw new ConflictException('Existen rendiciones sin corregir o con nota pendiente.');
      }

      // Los registros pendientes quedan guardados en PostgreSQL junto a la publicación.
      if (examen.enviar_resultados_correo) {
        await this.correos.prepararPendientes(manager, examenId, rendiciones);
      }
      const fecha = new Date();
      await manager.getRepository(Examen).update(
        { examen_id: examenId, docente_id: docenteId },
        { resultados_publicados_en: fecha },
      );
      return {
        examen_id: examenId,
        resultados_publicados_en: fecha,
        ya_publicados: false,
        enviar_resultados_correo: examen.enviar_resultados_correo,
      };
    });

    if (!publicacion.enviar_resultados_correo) return publicacion;

    if (publicacion.ya_publicados) return publicacion;

    // Gmail NO se llama dentro de la transacción de publicación.
    try {
      const envios = await this.correos.procesar(examenId, docenteId);
      return { ...publicacion, envios };
    } catch (error) {
      // La publicación ya ocurrió: no reportarla como fallida ni revertirla por Gmail.
      this.logger.error(`La evaluación ${examenId} se publicó, pero falló el proceso de correos: ${error instanceof Error ? error.name : 'error'}`);
      return {
        ...publicacion,
        aviso_correo: 'Las notas se publicaron. No se pudo completar el procesamiento de correos; revisa su estado.',
      };
    }
  }

  /** El estudiante ve sus propias rendiciones; una nota nunca sale antes de publicarse. */
  async listarParaEstudiante(estudianteId: number) {
    const rendiciones = await this.dataSource.getRepository(Rendicion)
      .createQueryBuilder('rendicion')
      .innerJoin('rendicion.estudiante', 'estudiante', 'estudiante.activo = true')
      .innerJoinAndSelect('rendicion.examen', 'examen')
      .leftJoinAndSelect('examen.materia', 'materia')
      .leftJoinAndSelect('examen.docente', 'docente')
      .where('rendicion.estudiante_id = :estudianteId', { estudianteId })
      .andWhere('rendicion.estado <> :estadoEnCurso', { estadoEnCurso: 'en_curso' })
      .andWhere('examen.estado = :estadoExamen', { estadoExamen: 'publicado' })
      .orderBy('rendicion.fecha_envio', 'DESC')
      .getMany();

    return rendiciones.map((rendicion) => {
      const examen = rendicion.examen;
      const publicado = examen.resultados_publicados_en !== null &&
        examen.calificaciones_revisadas_en !== null &&
        rendicion.estado === 'corregida' && rendicion.nota_final !== null;
      return {
        examen_id: examen.examen_id,
        titulo: examen.titulo,
        materia: examen.materia?.nombre ?? null,
        docente: examen.docente?.nombre ?? null,
        fecha_envio: rendicion.fecha_envio,
        resultados_publicados_en: publicado ? examen.resultados_publicados_en : null,
        estado: publicado ? 'publicado' : 'pendiente',
        // Nunca revelar una nota todavía no publicada.
        nota_final: publicado ? rendicion.nota_final : null,
        puntaje_total: publicado ? examen.puntaje_total : null,
      };
    });
  }

  /** Detalle oficial: pregunta, puntaje y retroalimentación, SIN soluciones. */
  async detalleParaEstudiante(examenId: number, estudianteId: number) {
    const rendicion = await this.dataSource.getRepository(Rendicion)
      .createQueryBuilder('rendicion')
      .innerJoin('rendicion.estudiante', 'estudiante', 'estudiante.activo = true')
      .innerJoinAndSelect('rendicion.examen', 'examen')
      .leftJoinAndSelect('examen.materia', 'materia')
      .leftJoinAndSelect('examen.docente', 'docente')
      .where('rendicion.examen_id = :examenId', { examenId })
      .andWhere('rendicion.estudiante_id = :estudianteId', { estudianteId })
      .getOne();
    if (!rendicion) throw new NotFoundException('No se encontró el resultado solicitado.');

    const examen = rendicion.examen;
    if (examen.estado !== 'publicado' ||
        examen.calificaciones_revisadas_en === null ||
        examen.resultados_publicados_en === null ||
        rendicion.estado !== 'corregida' || rendicion.nota_final === null) {
      throw new ForbiddenException('El resultado oficial todavía no fue publicado.');
    }

    const asignaciones = await this.dataSource.getRepository(AsignacionPregunta).find({
      where: { examen_id: examenId, estudiante_id: estudianteId },
      relations: { pregunta: true },
      order: { orden: 'ASC' },
    });
    const ids = [...new Set(asignaciones.map((a) => a.pregunta_id))];
    if (!ids.length) throw new ConflictException('La rendición no tiene preguntas asignadas.');

    // La autorización de respuestas correctas es distinta de la publicación de notas.
    // Antes de autorizar, NO consultamos tablas de soluciones.
    const solucionesPublicadas = examen.respuestas_publicadas_en !== null;
    const [incisos, respuestas, puntajesManuales, puntajesSnapshot] = await Promise.all([
      this.dataSource.getRepository(Inciso).find({
        where: { pregunta_id: In(ids) },
        order: { letra: 'ASC' },
        ...(solucionesPublicadas ? {
          relations: { solucion: true, solucionesOpcion: true, opciones: true },
        } : {}),
      }),
      this.dataSource.getRepository(RespuestaInciso).find({
        where: { examen_id: examenId, estudiante_id: estudianteId, pregunta_id: In(ids) },
      }),
      this.dataSource.getRepository(ExamenPregunta).find({ where: { examen_id: examenId, pregunta_id: In(ids) } }),
      this.dataSource.getRepository(ExamenPoolSnapshotPregunta).find({ where: { examen_id: examenId, pregunta_id: In(ids) } }),
    ]);

    // Esta consulta se ejecuta únicamente DESPUÉS de verificar la publicación oficial.
    // Los IDs de estudiante provienen del JWT, nunca del cliente.
    const incisosCodigo = incisos.filter((i) => i.tipo_respuesta === 'codigo');
    const idsCodigo = [...new Set(incisosCodigo.map((i) => i.pregunta_id))];
    const clavesCodigo = new Set(incisosCodigo.map((i) => `${i.pregunta_id}:${i.letra}`));
    const entregasPorClave = new Map<string, ReturnType<typeof resultadoCodigoEstudiante>>();
    if (idsCodigo.length) {
      const consulta = this.dataSource.getRepository(EntregaCodigo).createQueryBuilder('entrega')
        .select(['entrega.examen_id', 'entrega.estudiante_id', 'entrega.pregunta_id', 'entrega.letra',
          'entrega.estado', 'entrega.porcentaje'])
        .addSelect('entrega.borrador')
        .where('entrega.examen_id = :examenId', { examenId })
        .andWhere('entrega.estudiante_id = :estudianteId', { estudianteId })
        .andWhere('entrega.pregunta_id IN (:...idsCodigo)', { idsCodigo });
      if (solucionesPublicadas) consulta.addSelect(['entrega.configuracion', 'entrega.resultados']);
      for (const entrega of await consulta.getMany()) {
        const clave = `${entrega.pregunta_id}:${entrega.letra}`;
        if (entrega.examen_id === examenId && entrega.estudiante_id === estudianteId && clavesCodigo.has(clave)) {
          entregasPorClave.set(clave, resultadoCodigoEstudiante(entrega, solucionesPublicadas));
        }
      }
    }

    const maximos = new Map<number, number>();
    for (const fila of puntajesSnapshot) {
      const max = Number(fila.puntaje_maximo_pregunta);
      if (Number.isFinite(max) && max > 0) maximos.set(fila.pregunta_id, max);
    }
    for (const fila of puntajesManuales) {
      const max = Number(fila.puntaje);
      if (fila.puntaje !== null && Number.isFinite(max) && max > 0) maximos.set(fila.pregunta_id, max);
    }
    const respuestasPorClave = new Map(respuestas.map((r) => [`${r.pregunta_id}:${r.letra}`, r]));
    const pesosPorPregunta = new Map<number, unknown>();
    for (const fila of puntajesManuales) {
      if (fila.puntajes_incisos !== null && fila.puntajes_incisos !== undefined) {
        pesosPorPregunta.set(fila.pregunta_id, fila.puntajes_incisos);
      }
    }

    const preguntas = asignaciones.map((asignacion) => {
      const incisosPregunta = incisos.filter((i) => i.pregunta_id === asignacion.pregunta_id);
      const maximoBanco = incisosPregunta.reduce((s, i) => s + Number(i.puntaje_max), 0);
      const maximoExamen = maximos.get(asignacion.pregunta_id) ?? maximoBanco;
      const obtenido = calcularAportePregunta(
        incisosPregunta.map((inciso) => ({
          letra: inciso.letra,
          puntaje_max: Number(inciso.puntaje_max),
        })),
        incisosPregunta.map((inciso) => ({
          letra: inciso.letra,
          puntaje_obtenido: Number(
            respuestasPorClave.get(`${inciso.pregunta_id}:${inciso.letra}`)
              ?.puntaje_obtenido ?? 0,
          ),
        })),
        maximoExamen,
        pesosPorPregunta.get(asignacion.pregunta_id),
      );

      return {
        pregunta_id: asignacion.pregunta_id,
        orden: asignacion.orden,
        enunciado: asignacion.pregunta.enunciado,
        // La explicación de la pregunta también es contenido restringido.
        explicacion: solucionesPublicadas ? (asignacion.pregunta.explicacion ?? null) : null,
        puntaje_max: formatearPuntaje(maximoExamen),
        puntaje_obtenido: formatearPuntaje(obtenido),
        incisos: incisosPregunta.map((inciso) => {
          const respuesta = respuestasPorClave.get(`${inciso.pregunta_id}:${inciso.letra}`);
          const esCodigo = inciso.tipo_respuesta === 'codigo';
          const entregaCodigo = esCodigo ? entregasPorClave.get(`${inciso.pregunta_id}:${inciso.letra}`) ?? null : null;
          const correctas = solucionesPublicadas
            ? new Set((inciso.solucionesOpcion ?? []).map((solucion) => solucion.nro_opcion))
            : new Set<number>();
          return {
            letra: inciso.letra,
            enunciado_inciso: inciso.enunciado_inciso,
            puntaje_max: inciso.puntaje_max,
            puntaje_obtenido: respuesta?.puntaje_obtenido ?? '0.00',
            retroalimentacion: respuesta?.retroalimentacion ?? null,
            // Compatibilidad con la vista anterior: el texto de programación es el código congelado.
            respuesta_estudiante: esCodigo ? entregaCodigo?.codigo ?? null : respuesta?.respuesta_texto ?? null,
            ...(esCodigo ? { tipo_respuesta: 'codigo' as const, entrega_codigo: entregaCodigo } : {}),
            // Solo se incluyen soluciones tras la autorización explícita del docente.
            respuesta_correcta: solucionesPublicadas && !esCodigo ? {
              opciones_correctas: (inciso.opciones ?? [])
                .filter((opcion) => correctas.has(opcion.nro_opcion))
                .map((opcion) => ({
                  nro_opcion: opcion.nro_opcion,
                  texto_opcion: opcion.texto_opcion,
                })),
              valor_correcto: inciso.solucion?.valor_correcto ?? null,
              tolerancia: inciso.solucion?.tolerancia ?? null,
              solucion_referencia: inciso.solucion?.rubrica ?? null,
            } : null,
          };
        }),
      };
    });

    return {
      examen_id: examenId,
      titulo: examen.titulo,
      materia: examen.materia?.nombre ?? null,
      docente: examen.docente?.nombre ?? null,
      nota_final: rendicion.nota_final,
      puntaje_total: examen.puntaje_total,
      fecha_publicacion: examen.resultados_publicados_en,
      respuestas_correctas_disponibles: examen.respuestas_publicadas_en !== null,
      preguntas,
    };
  }
}
