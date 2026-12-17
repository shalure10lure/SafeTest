import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, QueryFailedError } from 'typeorm';

import { ErrorMaterial } from '../materialacademico/materialacademico.errores';
import { validarArchivo } from '../materialacademico/extraccion/formatos-archivo';
import { ExtractorTextoService } from '../materialacademico/extraccion/extractor-texto.service';
import type { ArchivoSubido } from '../materialacademico/materialacademico.types';
import { AccesoGrupalService } from './acceso-grupal.service';
import { AlmacenEntregas, maxBytesEntrega } from './almacen-entregas';
import type {
  ActualizarTareaDto,
  CrearTareaDto,
  GuardarRespuestaGrupalDto,
  GuardarValoracionesDto,
} from './dto/estudiante-grupal.dto';
import { ActividadEquipo } from './entity/actividad-equipo.entity';
import { CalificacionEquipo } from './entity/calificacion-equipo.entity';
import { CalificacionIndividual } from './entity/calificacion-individual.entity';
import { EntregaGrupal } from './entity/entrega-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { EvaluacionGrupalService } from './evaluacion-grupal.service';
import { PreguntaGrupal } from './entity/pregunta-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { TareaEquipo } from './entity/tarea-equipo.entity';
import { RendicionPresencialGrupal } from './entity/rendicion-presencial.entity';
import { ValoracionPar } from './entity/valoracion-par.entity';
import {
  aNumero,
  calcularNotaFinal,
  configuracionCalificacion,
  estadoVentana,
  corregirNombreArchivo,
  separarTituloDescripcion,
} from './evaluacion-grupal.utils';

const CODIGO_UNICO_DUPLICADO = '23505';

interface Participacion {
  evaluacion: EvaluacionGrupal;
  equipo: EquipoGrupal;
}

@Injectable()
export class EstudianteGrupalService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
    private readonly almacen: AlmacenEntregas,
    private readonly extractor: ExtractorTextoService,
    private readonly evaluaciones: EvaluacionGrupalService,
  ) {}

  // ------------------------------------------------------------------
  // Listado y espacio de trabajo
  // ------------------------------------------------------------------

  async listar(estudianteId: number) {
    const evaluaciones = await this.dataSource
      .getRepository(EvaluacionGrupal)
      .createQueryBuilder('e')
      .innerJoinAndSelect('e.paralelo', 'p')
      .leftJoinAndSelect('p.materia', 'm')
      .innerJoin('inscripcion', 'i', 'i.paralelo_id = e.paralelo_id AND i.estudiante_id = :estudianteId', {
        estudianteId,
      })
      .where("e.estado = 'publicada'")
      .orderBy('e.disponible_hasta', 'ASC', 'NULLS LAST')
      .addOrderBy('e.creado_en', 'DESC')
      .getMany();

    if (evaluaciones.length === 0) return [];

    const ids = evaluaciones.map((e) => e.evaluacion_grupal_id);
    const [integrantes, califEquipos, califIndividuales] = await Promise.all([
      this.dataSource
        .getRepository(EquipoIntegrante)
        .createQueryBuilder('ei')
        .innerJoinAndSelect('ei.equipo', 'eq')
        .where('ei.estudiante_id = :estudianteId', { estudianteId })
        .andWhere('ei.evaluacion_grupal_id IN (:...ids)', { ids })
        .getMany(),
      this.dataSource
        .getRepository(CalificacionEquipo)
        .createQueryBuilder('c')
        .where('c.evaluacion_grupal_id IN (:...ids)', { ids })
        .getMany(),
      this.dataSource
        .getRepository(CalificacionIndividual)
        .createQueryBuilder('c')
        .where('c.evaluacion_grupal_id IN (:...ids)', { ids })
        .andWhere('c.estudiante_id = :estudianteId', { estudianteId })
        .getMany(),
    ]);
    const equipoIds = [...new Set(integrantes.map((i) => i.equipo_grupal_id))];
    const rendiciones =
      equipoIds.length > 0
        ? await this.dataSource
            .getRepository(RendicionPresencialGrupal)
            .createQueryBuilder('r')
            .where('r.evaluacion_grupal_id IN (:...ids)', { ids })
            .andWhere('r.equipo_grupal_id IN (:...equipoIds)', { equipoIds })
            .andWhere(
              "(r.alcance = 'compartida' AND r.estudiante_id IS NULL) OR (r.alcance = 'individual' AND r.estudiante_id = :estudianteId)",
              { estudianteId },
            )
            .getMany()
        : [];

    return evaluaciones.map((evaluacion) => {
      const mio = integrantes.find((i) => i.evaluacion_grupal_id === evaluacion.evaluacion_grupal_id);
      const equipoId = mio?.equipo_grupal_id ?? null;
      const publicada = evaluacion.calificaciones_publicadas_en !== null;
      const grupal = aNumero(
        califEquipos.find(
          (c) =>
            c.evaluacion_grupal_id === evaluacion.evaluacion_grupal_id &&
            c.equipo_grupal_id === equipoId,
        )?.nota_grupal,
      );
      const individual = aNumero(
        califIndividuales.find((c) => c.evaluacion_grupal_id === evaluacion.evaluacion_grupal_id)
          ?.nota_individual,
      );
      const intentos = rendiciones.filter(
        (r) =>
          r.evaluacion_grupal_id === evaluacion.evaluacion_grupal_id &&
          r.equipo_grupal_id === equipoId,
      );
      const alcancesRequeridos =
        evaluacion.formato !== 'presencial'
          ? []
          : evaluacion.distribucion === 'mixta'
            ? ['compartida', 'individual']
            : evaluacion.distribucion
              ? [evaluacion.distribucion]
              : [];

      return {
        id: evaluacion.evaluacion_grupal_id,
        titulo: evaluacion.titulo,
        modalidad: evaluacion.modalidad,
        formato: evaluacion.formato,
        materia: evaluacion.paralelo.materia?.nombre ?? null,
        paralelo: evaluacion.paralelo.nombre_paralelo,
        disponible_desde: evaluacion.disponible_desde,
        disponible_hasta: evaluacion.disponible_hasta,
        estado_ventana: estadoVentana(evaluacion),
        equipo: mio ? { id: mio.equipo_grupal_id, nombre: mio.equipo.nombre } : null,
        entregado:
          evaluacion.formato === 'presencial'
            ? alcancesRequeridos.length > 0 &&
              alcancesRequeridos.every((alcance) =>
                intentos.some((r) => r.alcance === alcance && r.estado !== 'en_curso'),
              )
            : mio?.equipo.entregado_en != null,
        calificaciones_publicadas: publicada,
        nota_final: publicada && evaluacion.formato !== 'presencial'
          ? calcularNotaFinal(grupal, individual, evaluacion.ponderacion_grupal, evaluacion.modalidad)
          : null,
      };
    });
  }

  async obtener(estudianteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionVisibleParaEstudiante(estudianteId, evaluacionId);
    const paralelo = await this.dataSource
      .getRepository(EvaluacionGrupal)
      .createQueryBuilder('e')
      .innerJoinAndSelect('e.paralelo', 'p')
      .leftJoinAndSelect('p.materia', 'm')
      .where('e.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .getOneOrFail();

    const base = {
      id: evaluacion.evaluacion_grupal_id,
      titulo: evaluacion.titulo,
      descripcion: evaluacion.descripcion,
      instrucciones: evaluacion.instrucciones,
      rubrica: evaluacion.rubrica,
      modalidad: evaluacion.modalidad,
      formato: evaluacion.formato,
      modo_respuesta: evaluacion.modo_respuesta,
      ...configuracionCalificacion(
        evaluacion.modalidad,
        evaluacion.evaluacion_pares,
        evaluacion.ponderacion_grupal,
      ),
      disponible_desde: evaluacion.disponible_desde,
      disponible_hasta: evaluacion.disponible_hasta,
      estado_ventana: estadoVentana(evaluacion),
      materia: paralelo.paralelo.materia?.nombre ?? null,
      paralelo: paralelo.paralelo.nombre_paralelo,
      guia: evaluacion.guia_clave && evaluacion.guia_nombre ? { nombre: corregirNombreArchivo(evaluacion.guia_nombre), tamano_bytes: evaluacion.guia_tamano ?? 0 } : null,
    };
    const avisos = await this.evaluaciones.listarAvisos(evaluacionId);

    const equipo = await this.acceso.equipoDelEstudiante(evaluacionId, estudianteId);

    if (!equipo) {
      return { yo: estudianteId, evaluacion: base, equipo: null, avisos };
    }

    const equipoId = equipo.equipo_grupal_id;
    const integrantes = await this.acceso.integrantesDelEquipo(equipoId);
    const nombres = new Map(integrantes.map((i) => [i.estudiante_id, i.nombre_completo]));

    const [tareas, actividad, preguntas, respuestas, entrega, valoraciones, califEquipo, califIndividual] =
      await Promise.all([
        this.dataSource.getRepository(TareaEquipo).find({
          where: { equipo_grupal_id: equipoId },
          order: { creada_en: 'ASC' },
        }),
        this.dataSource
          .getRepository(ActividadEquipo)
          .createQueryBuilder('a')
          .where('a.equipo_grupal_id = :equipoId', { equipoId })
          .andWhere("a.tipo <> 'valoracion_enviada'")
          .orderBy('a.creada_en', 'DESC')
          .limit(30)
          .getMany(),
        this.dataSource.getRepository(PreguntaGrupal).find({
          where: { evaluacion_grupal_id: evaluacionId },
          order: { orden: 'ASC' },
        }),
        this.dataSource.getRepository(RespuestaGrupal).find({ where: { equipo_grupal_id: equipoId } }),
        this.dataSource.getRepository(EntregaGrupal).findOne({
          where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
        }),
        this.dataSource.getRepository(ValoracionPar).find({
          where: { evaluacion_grupal_id: evaluacionId, evaluador_id: estudianteId },
        }),
        this.dataSource.getRepository(CalificacionEquipo).findOne({
          where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
        }),
        this.dataSource.getRepository(CalificacionIndividual).findOne({
          where: { evaluacion_grupal_id: evaluacionId, estudiante_id: estudianteId },
        }),
      ]);

    const publicadas = evaluacion.calificaciones_publicadas_en !== null;
    const grupal = aNumero(califEquipo?.nota_grupal);
    const nota = aNumero(califIndividual?.nota_individual);

    const miIntegrante = await this.dataSource
      .getRepository(EquipoIntegrante)
      .findOneByOrFail({ equipo_grupal_id: equipoId, estudiante_id: estudianteId });
    const hayIndividuales = preguntas.some((p) => p.modo_respuesta === 'individual') && evaluacion.modalidad !== 'documento';

    return {
      yo: estudianteId,
      evaluacion: base,
      avisos,
      /** Parte individual: respuestas individuales y valoración del equipo. */
      individual: {
        aplica: hayIndividuales || base.evaluacion_pares,
        entregada_en: miIntegrante.entregado_en,
      },
      equipo: {
        id: equipoId,
        nombre: equipo.nombre,
        entregado: equipo.entregado_en
          ? {
              en: equipo.entregado_en,
              por: equipo.entregado_por_id ? (nombres.get(equipo.entregado_por_id) ?? null) : null,
            }
          : null,
        integrantes: integrantes.map((i) => ({
          estudiante_id: i.estudiante_id,
          nombre_completo: i.nombre_completo,
          soy_yo: i.estudiante_id === estudianteId,
        })),
      },
      otros_equipos: evaluacion.ver_otros_equipos
        ? await this.otrosEquipos(evaluacionId, equipoId)
        : [],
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
        detalle: a.detalle,
        fecha: a.creada_en,
      })),
      preguntas:
        evaluacion.modalidad === 'documento'
          ? []
          : preguntas.map((pregunta) => {
              const individual = pregunta.modo_respuesta === 'individual';
              const respuesta = respuestas.find(
                (r) =>
                  r.pregunta_grupal_id === pregunta.pregunta_grupal_id &&
                  (individual ? r.estudiante_id === estudianteId : r.estudiante_id === null),
              );

              return {
                id: pregunta.pregunta_grupal_id,
                enunciado: pregunta.enunciado,
                puntaje: Number(pregunta.puntaje),
                orden: pregunta.orden,
                modo_respuesta: pregunta.modo_respuesta,
                respuesta: respuesta
                  ? {
                      texto: respuesta.texto,
                      version: respuesta.version,
                      actualizado_en: respuesta.actualizado_en,
                      actualizado_por: respuesta.actualizado_por_id
                        ? (nombres.get(respuesta.actualizado_por_id) ?? null)
                        : null,
                      // Retroalimentación solo cuando el docente publica las notas.
                      puntaje: publicadas ? aNumero(respuesta.puntaje) : null,
                      retroalimentacion: publicadas ? respuesta.retroalimentacion : null,
                    }
                  : null,
              };
            }),
      entrega: entrega
        ? {
            nombre_archivo: corregirNombreArchivo(entrega.nombre_archivo),
            tamano_bytes: entrega.tamano_bytes,
            entregado_en: entrega.entregado_en,
            entregado_por: entrega.entregado_por_id ? (nombres.get(entrega.entregado_por_id) ?? null) : null,
            version: entrega.version,
          }
        : null,
      valoraciones: {
        habilitada: base.evaluacion_pares,
        integrantes: integrantes.map((i) => {
          const dada = valoraciones.find((v) => v.evaluado_id === i.estudiante_id);
          return {
            evaluado_id: i.estudiante_id,
            nombre_completo: i.nombre_completo,
            soy_yo: i.estudiante_id === estudianteId,
            puntaje: dada?.puntaje ?? null,
            comentario: dada?.comentario ?? null,
          };
        }),
      },
      calificacion: publicadas
        ? {
            nota_grupal: grupal,
            nota_individual: evaluacion.modalidad === 'documento' ? null : nota,
            nota_final: calcularNotaFinal(
              grupal,
              nota,
              evaluacion.ponderacion_grupal,
              evaluacion.modalidad,
            ),
            observaciones_equipo: califEquipo?.observaciones ?? null,
            observaciones_individual:
              evaluacion.modalidad === 'documento' ? null : califIndividual?.observaciones ?? null,
          }
        : null,
    };
  }

  // ------------------------------------------------------------------
  // Tareas del equipo
  // ------------------------------------------------------------------

  async crearTarea(estudianteId: number, evaluacionId: number, dto: CrearTareaDto) {
    const { equipo } = await this.exigirParticipacion(estudianteId, evaluacionId, { editaTrabajo: true });
    await this.validarResponsable(equipo.equipo_grupal_id, dto.asignada_a_id);

    const { titulo, descripcion } = separarTituloDescripcion(dto.titulo, dto.descripcion);
    this.validarTituloTarea(titulo);

    await this.dataSource.getRepository(TareaEquipo).insert({
      equipo_grupal_id: equipo.equipo_grupal_id,
      titulo,
      descripcion,
      asignada_a_id: dto.asignada_a_id ?? null,
      creada_por_id: estudianteId,
    });
    await this.acceso.registrarActividad(
      equipo.equipo_grupal_id,
      estudianteId,
      'tarea_creada',
      `Creó la tarea «${titulo}»`,
    );

    return this.obtener(estudianteId, evaluacionId);
  }

  async actualizarTarea(
    estudianteId: number,
    evaluacionId: number,
    tareaId: number,
    dto: ActualizarTareaDto,
  ) {
    const { equipo } = await this.exigirParticipacion(estudianteId, evaluacionId, { editaTrabajo: true });
    const repo = this.dataSource.getRepository(TareaEquipo);
    const tarea = await repo.findOne({
      where: { tarea_equipo_id: tareaId, equipo_grupal_id: equipo.equipo_grupal_id },
    });

    if (!tarea) throw new NotFoundException('La tarea no existe');

    if (dto.asignada_a_id !== undefined) {
      await this.validarResponsable(equipo.equipo_grupal_id, dto.asignada_a_id);
    }

    const cambios: Pick<Partial<TareaEquipo>, 'titulo' | 'descripcion' | 'estado' | 'asignada_a_id' | 'actualizada_en'> = {
      actualizada_en: new Date(),
    };
    if (dto.titulo !== undefined || dto.descripcion !== undefined) {
      const separado = separarTituloDescripcion(
        dto.titulo ?? tarea.titulo,
        dto.descripcion === undefined ? tarea.descripcion : dto.descripcion,
      );
      this.validarTituloTarea(separado.titulo);
      cambios.titulo = separado.titulo;
      cambios.descripcion = separado.descripcion;
    }
    if (dto.estado !== undefined) cambios.estado = dto.estado;
    if (dto.asignada_a_id !== undefined) cambios.asignada_a_id = dto.asignada_a_id;

    await repo.update({ tarea_equipo_id: tareaId }, cambios);

    const detalle =
      dto.estado !== undefined && dto.estado !== tarea.estado
        ? `Marcó «${separarTituloDescripcion(tarea.titulo).titulo}» como ${dto.estado.replace('_', ' ')}`
        : `Actualizó la tarea «${cambios.titulo ?? separarTituloDescripcion(tarea.titulo).titulo}»`;
    await this.acceso.registrarActividad(
      equipo.equipo_grupal_id,
      estudianteId,
      'tarea_actualizada',
      detalle,
    );

    return this.obtener(estudianteId, evaluacionId);
  }

  private validarTituloTarea(titulo: string): void {
    if (!titulo) throw new BadRequestException('Escribe qué hay que hacer');
    if (titulo.length > 200) {
      throw new BadRequestException('El título de la tarea admite hasta 200 caracteres; usa la descripción para el detalle.');
    }
  }

  async eliminarTarea(estudianteId: number, evaluacionId: number, tareaId: number) {
    const { equipo } = await this.exigirParticipacion(estudianteId, evaluacionId, { editaTrabajo: true });
    const resultado = await this.dataSource
      .getRepository(TareaEquipo)
      .delete({ tarea_equipo_id: tareaId, equipo_grupal_id: equipo.equipo_grupal_id });

    if (!resultado.affected) throw new NotFoundException('La tarea no existe');

    return this.obtener(estudianteId, evaluacionId);
  }

  // ------------------------------------------------------------------
  // Respuestas a preguntas
  // ------------------------------------------------------------------

  async guardarRespuesta(
    estudianteId: number,
    evaluacionId: number,
    preguntaId: number,
    dto: GuardarRespuestaGrupalDto,
  ) {
    const base = await this.exigirParticipacion(estudianteId, evaluacionId);
    const { evaluacion, equipo } = base;

    if (evaluacion.modalidad === 'documento') {
      throw new BadRequestException('Esta evaluación no tiene preguntas');
    }

    const pregunta = await this.dataSource.getRepository(PreguntaGrupal).findOne({
      where: { pregunta_grupal_id: preguntaId, evaluacion_grupal_id: evaluacionId },
    });
    if (!pregunta) throw new NotFoundException('La pregunta no existe');

    // Respuesta del equipo: se bloquea con la entrega final. Respuesta individual: con la entrega de cada estudiante.
    if (pregunta.modo_respuesta === 'individual') {
      await this.exigirParteIndividualAbierta(estudianteId, equipo.equipo_grupal_id);
    } else if (equipo.entregado_en) {
      throw new ConflictException(
        'Tu equipo ya entregó el trabajo final: no se puede modificar. Si fue un error, pide a tu docente que reabra la entrega.',
      );
    }

    const dueno = pregunta.modo_respuesta === 'individual' ? estudianteId : null;
    const repo = this.dataSource.getRepository(RespuestaGrupal);
    const buscar = () =>
      repo
        .createQueryBuilder('r')
        .where('r.pregunta_grupal_id = :preguntaId', { preguntaId })
        .andWhere('r.equipo_grupal_id = :equipoId', { equipoId: equipo.equipo_grupal_id })
        .andWhere(dueno === null ? 'r.estudiante_id IS NULL' : 'r.estudiante_id = :dueno', { dueno })
        .getOne();

    const existente = await buscar();

    if (!existente) {
      if (dto.version !== undefined && dto.version > 0) {
        throw await this.conflictoDeEdicion(await buscar());
      }

      try {
        await repo.insert({
          pregunta_grupal_id: preguntaId,
          equipo_grupal_id: equipo.equipo_grupal_id,
          estudiante_id: dueno,
          texto: dto.texto,
          actualizado_por_id: estudianteId,
        });
      } catch (error) {
        if (this.esDuplicado(error)) throw await this.conflictoDeEdicion(await buscar());
        throw error;
      }
    } else {
      const esperada = dto.version ?? existente.version;
      const cambioTexto = existente.texto !== dto.texto;
      const resultado = await repo
        .createQueryBuilder()
        .update()
        .set({
          texto: dto.texto,
          version: () => '"version" + 1',
          actualizado_por_id: estudianteId,
          actualizado_en: () => 'now()',
          ...(cambioTexto ? { puntaje: null, retroalimentacion: null } : {}),
        })
        .where('respuesta_grupal_id = :id', { id: existente.respuesta_grupal_id })
        .andWhere('version = :esperada', { esperada })
        .execute();

      if (!resultado.affected) throw await this.conflictoDeEdicion(await buscar());
    }

    await this.acceso.registrarActividad(
      equipo.equipo_grupal_id,
      estudianteId,
      'respuesta_guardada',
      `Trabajó en la pregunta ${pregunta.orden}`,
    );

    const guardada = await buscar();
    return {
      pregunta_id: preguntaId,
      texto: guardada?.texto ?? dto.texto,
      version: guardada?.version ?? 1,
      actualizado_en: guardada?.actualizado_en ?? new Date(),
    };
  }

  // ------------------------------------------------------------------
  // Entrega oficial del equipo
  // ------------------------------------------------------------------

  async subirEntrega(estudianteId: number, evaluacionId: number, archivo: ArchivoSubido | undefined) {
    const { evaluacion, equipo } = await this.exigirParticipacion(estudianteId, evaluacionId, { editaTrabajo: true });

    if (evaluacion.modalidad === 'preguntas') {
      throw new BadRequestException('Esta evaluación no recibe documentos');
    }
    if (!archivo) {
      throw new BadRequestException('Adjunta el documento en el campo «archivo»');
    }

    let validado: ReturnType<typeof validarArchivo>;
    let texto: string | null = null;

    try {
      validado = validarArchivo({
        nombreOriginal: corregirNombreArchivo(archivo.originalname),
        mimeDeclarado: archivo.mimetype,
        contenido: archivo.buffer,
        maxBytes: maxBytesEntrega(),
      });
      try {
        texto = await this.extractor.extraer(validado.tipo, archivo.buffer);
      } catch (error) {
        // Un PDF escaneado se acepta: el docente lo corrige a mano.
        if (!(error instanceof ErrorMaterial && error.motivo === 'sin_texto')) throw error;
      }
    } catch (error) {
      if (error instanceof ErrorMaterial) throw new BadRequestException(error.message);
      throw error;
    }

    const clave = this.almacen.generarClave(evaluacionId, equipo.equipo_grupal_id, validado.extension);
    await this.almacen.guardar(clave, archivo.buffer);

    const repo = this.dataSource.getRepository(EntregaGrupal);
    const anterior = await repo.findOne({
      where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipo.equipo_grupal_id },
    });

    try {
      if (anterior) {
        await repo.update(
          { entrega_grupal_id: anterior.entrega_grupal_id },
          {
            nombre_archivo: validado.nombreArchivo,
            clave_archivo: clave,
            mime: validado.mime,
            tamano_bytes: archivo.buffer.length,
            texto_extraido: texto,
            entregado_por_id: estudianteId,
            entregado_en: new Date(),
            version: anterior.version + 1,
          },
        );
      } else {
        await repo.insert({
          evaluacion_grupal_id: evaluacionId,
          equipo_grupal_id: equipo.equipo_grupal_id,
          nombre_archivo: validado.nombreArchivo,
          clave_archivo: clave,
          mime: validado.mime,
          tamano_bytes: archivo.buffer.length,
          texto_extraido: texto,
          entregado_por_id: estudianteId,
        });
      }
    } catch (error) {
      await this.almacen.eliminar(clave);
      if (this.esDuplicado(error)) {
        throw new ConflictException('Tu equipo acaba de subir otra entrega. Recarga la página.');
      }
      throw error;
    }

    if (anterior) await this.almacen.eliminar(anterior.clave_archivo);

    await this.acceso.registrarActividad(
      equipo.equipo_grupal_id,
      estudianteId,
      'entrega_subida',
      anterior
        ? `Reemplazó la entrega por «${validado.nombreArchivo}»`
        : `Entregó «${validado.nombreArchivo}»`,
    );

    return {
      ...(await this.obtener(estudianteId, evaluacionId)),
      aviso:
        texto === null
          ? 'El documento se entregó, pero no se pudo leer su texto (¿es un PDF escaneado?). Tu docente lo revisará manualmente.'
          : null,
    };
  }

  /**
   * Entrega final del equipo. Cualquier integrante puede hacerla, una sola vez:
   * desde ese momento el trabajo queda bloqueado para todos.
   */
  async entregarTrabajo(estudianteId: number, evaluacionId: number) {
    const { evaluacion, equipo } = await this.exigirParticipacion(estudianteId, evaluacionId, { editaTrabajo: true });

    if (evaluacion.modalidad !== 'preguntas') {
      const subio = await this.dataSource.getRepository(EntregaGrupal).existsBy({
        evaluacion_grupal_id: evaluacionId,
        equipo_grupal_id: equipo.equipo_grupal_id,
      });
      if (!subio) {
        throw new ConflictException('Sube el documento del equipo antes de entregar el trabajo final.');
      }
    }

    // Atómico: si dos integrantes entregan a la vez, solo uno lo consigue.
    const resultado = await this.dataSource
      .getRepository(EquipoGrupal)
      .createQueryBuilder()
      .update()
      .set({ entregado_en: () => 'now()', entregado_por_id: estudianteId })
      .where('equipo_grupal_id = :equipoId', { equipoId: equipo.equipo_grupal_id })
      .andWhere('entregado_en IS NULL')
      .execute();

    if (!resultado.affected) {
      throw new ConflictException('Tu equipo ya entregó el trabajo final.');
    }

    await this.acceso.registrarActividad(
      equipo.equipo_grupal_id,
      estudianteId,
      'entrega_final',
      'Entregó el trabajo final del equipo',
    );

    return this.obtener(estudianteId, evaluacionId);
  }

  /**
   * Entrega individual: cierra las respuestas individuales y la valoración del
   * equipo de este estudiante. Es una sola vez; solo el docente puede reabrirla.
   */
  async entregarParteIndividual(estudianteId: number, evaluacionId: number) {
    const { evaluacion, equipo } = await this.exigirParticipacion(estudianteId, evaluacionId);
    if (evaluacion.modalidad === 'documento') {
      throw new BadRequestException('Este proyecto no requiere una entrega individual.');
    }
    await this.exigirParteIndividualAbierta(estudianteId, equipo.equipo_grupal_id);

    if (evaluacion.evaluacion_pares) {
      const integrantes = await this.acceso.integrantesDelEquipo(equipo.equipo_grupal_id);
      const dadas = await this.dataSource.getRepository(ValoracionPar).countBy({
        evaluacion_grupal_id: evaluacionId,
        evaluador_id: estudianteId,
      });
      if (dadas < integrantes.length) {
        throw new ConflictException('Antes de entregar, valora a todos los integrantes de tu equipo, incluyéndote a ti.');
      }
    }

    const resultado = await this.dataSource
      .getRepository(EquipoIntegrante)
      .createQueryBuilder()
      .update()
      .set({ entregado_en: () => 'now()' })
      .where('equipo_grupal_id = :equipoId AND estudiante_id = :estudianteId', {
        equipoId: equipo.equipo_grupal_id,
        estudianteId,
      })
      .andWhere('entregado_en IS NULL')
      .execute();

    if (!resultado.affected) {
      throw new ConflictException('Ya entregaste tu parte individual.');
    }

    await this.acceso.registrarActividad(
      equipo.equipo_grupal_id,
      estudianteId,
      'entrega_final',
      'Entregó su parte individual',
    );

    return this.obtener(estudianteId, evaluacionId);
  }

  private async exigirParteIndividualAbierta(estudianteId: number, equipoId: number): Promise<void> {
    const integrante = await this.dataSource
      .getRepository(EquipoIntegrante)
      .findOneBy({ equipo_grupal_id: equipoId, estudiante_id: estudianteId });

    if (integrante?.entregado_en) {
      throw new ConflictException(
        'Ya entregaste tu parte individual: tus respuestas y valoraciones no se pueden modificar. Si fue un error, pide a tu docente que la reabra.',
      );
    }
  }

  async archivoGuia(estudianteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionVisibleParaEstudiante(estudianteId, evaluacionId);
    return this.evaluaciones.leerGuia(evaluacion);
  }

  // ------------------------------------------------------------------
  // Autoevaluación y evaluación entre compañeros
  // ------------------------------------------------------------------

  async guardarValoraciones(estudianteId: number, evaluacionId: number, dto: GuardarValoracionesDto) {
    const { evaluacion, equipo } = await this.exigirParticipacion(estudianteId, evaluacionId);

    if (evaluacion.modalidad === 'documento') {
      throw new BadRequestException('Este proyecto se califica como equipo y no requiere valoraciones entre compañeros.');
    }
    if (!evaluacion.evaluacion_pares) {
      throw new BadRequestException('Esta evaluación no usa valoraciones entre compañeros');
    }
    await this.exigirParteIndividualAbierta(estudianteId, equipo.equipo_grupal_id);

    const miembros = new Set(
      (await this.acceso.integrantesDelEquipo(equipo.equipo_grupal_id)).map((i) => i.estudiante_id),
    );
    const vistos = new Set<number>();

    for (const valoracion of dto.valoraciones) {
      if (!miembros.has(valoracion.evaluado_id)) {
        throw new BadRequestException('Solo puedes valorar a integrantes de tu equipo');
      }
      if (vistos.has(valoracion.evaluado_id)) {
        throw new BadRequestException('Cada integrante solo puede valorarse una vez');
      }
      vistos.add(valoracion.evaluado_id);
    }

    await this.dataSource.getRepository(ValoracionPar).upsert(
      dto.valoraciones.map((v) => ({
        evaluacion_grupal_id: evaluacionId,
        evaluador_id: estudianteId,
        evaluado_id: v.evaluado_id,
        puntaje: v.puntaje,
        comentario: v.comentario?.trim() || null,
        actualizada_en: new Date(),
      })),
      ['evaluacion_grupal_id', 'evaluador_id', 'evaluado_id'],
    );
    await this.acceso.registrarActividad(
      equipo.equipo_grupal_id,
      estudianteId,
      'valoracion_enviada',
      'Envió su valoración del equipo',
    );

    return this.obtener(estudianteId, evaluacionId);
  }

  // ------------------------------------------------------------------
  // Descarga del documento (docente dueño o integrante del equipo)
  // ------------------------------------------------------------------

  async archivoDeEntrega(
    usuario: { id: number; tipo: 'docente' | 'estudiante' },
    evaluacionId: number,
    equipoId: number,
  ) {
    if (usuario.tipo === 'docente') {
      await this.acceso.evaluacionDelDocente(usuario.id, evaluacionId);
    } else {
      await this.acceso.evaluacionVisibleParaEstudiante(usuario.id, evaluacionId);
      const propio = await this.acceso.equipoDelEstudiante(evaluacionId, usuario.id);
      if (propio?.equipo_grupal_id !== equipoId) {
        throw new ForbiddenException('Solo los integrantes del equipo pueden descargar su entrega');
      }
    }

    const entrega = await this.dataSource.getRepository(EntregaGrupal).findOne({
      where: { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId },
    });
    if (!entrega) throw new NotFoundException('El equipo no tiene entrega');

    return {
      contenido: await this.almacen.leer(entrega.clave_archivo),
      nombre: corregirNombreArchivo(entrega.nombre_archivo),
      mime: entrega.mime,
    };
  }

  // ------------------------------------------------------------------
  // Reglas internas
  // ------------------------------------------------------------------

  /**
   * Para escribir: el estudiante debe tener equipo y la actividad debe estar
   * abierta (publicada y dentro de las fechas).
   */
  private async exigirParticipacion(
    estudianteId: number,
    evaluacionId: number,
    opciones: { editaTrabajo?: boolean } = {},
  ): Promise<Participacion> {
    const evaluacion = await this.acceso.evaluacionVisibleParaEstudiante(estudianteId, evaluacionId);
    const equipo = await this.acceso.equipoDelEstudiante(evaluacionId, estudianteId);

    if (!equipo) {
      throw new ConflictException('Todavía no tienes equipo en esta evaluación. Consulta a tu docente.');
    }

    const ventana = estadoVentana(evaluacion);
    if (ventana === 'proxima') {
      throw new ConflictException('Esta actividad todavía no está disponible.');
    }
    if (ventana === 'cerrada') {
      throw new ConflictException('La fecha límite ya pasó: no se pueden hacer más cambios.');
    }

    // Tras la entrega final el trabajo del equipo queda bloqueado para todos.
    if (opciones.editaTrabajo && equipo.entregado_en) {
      throw new ConflictException(
        'Tu equipo ya entregó el trabajo final: no se puede modificar. Si fue un error, pide a tu docente que reabra la entrega.',
      );
    }

    return { evaluacion, equipo };
  }

  private async validarResponsable(equipoId: number, responsableId: number | null | undefined) {
    if (responsableId === null || responsableId === undefined) return;

    const pertenece = await this.dataSource
      .getRepository(EquipoIntegrante)
      .existsBy({ equipo_grupal_id: equipoId, estudiante_id: responsableId });

    if (!pertenece) {
      throw new BadRequestException('El responsable debe ser integrante del equipo');
    }
  }

  private async otrosEquipos(evaluacionId: number, equipoPropioId: number) {
    const filas = await this.dataSource
      .getRepository(EquipoIntegrante)
      .createQueryBuilder('ei')
      .innerJoinAndSelect('ei.equipo', 'eq')
      .innerJoinAndSelect('ei.estudiante', 'est')
      .where('ei.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .andWhere('ei.equipo_grupal_id <> :equipoPropioId', { equipoPropioId })
      .orderBy('eq.nombre', 'ASC')
      .addOrderBy('est.nombre_completo', 'ASC')
      .getMany();

    const porEquipo = new Map<number, { id: number; nombre: string; integrantes: string[] }>();
    for (const fila of filas) {
      const equipo = porEquipo.get(fila.equipo_grupal_id) ?? {
        id: fila.equipo_grupal_id,
        nombre: fila.equipo.nombre,
        integrantes: [],
      };
      equipo.integrantes.push(fila.estudiante.nombre_completo);
      porEquipo.set(fila.equipo_grupal_id, equipo);
    }

    return [...porEquipo.values()];
  }

  private async conflictoDeEdicion(actual: RespuestaGrupal | null): Promise<ConflictException> {
    let autor: string | null = null;

    if (actual?.actualizado_por_id) {
      const nombres = await this.acceso.integrantesDelEquipo(actual.equipo_grupal_id);
      autor = nombres.find((n) => n.estudiante_id === actual.actualizado_por_id)?.nombre_completo ?? null;
    }

    return new ConflictException({
      statusCode: 409,
      error: 'Conflict',
      codigo: 'edicion_simultanea',
      message: autor
        ? `${autor} modificó esta respuesta mientras escribías. Revisa su versión antes de guardar.`
        : 'Otra persona modificó esta respuesta mientras escribías. Revisa su versión antes de guardar.',
      actual: actual
        ? { texto: actual.texto, version: actual.version, actualizado_por: autor }
        : null,
    });
  }

  private esDuplicado(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      (error as QueryFailedError & { driverError?: { code?: string } }).driverError?.code ===
        CODIGO_UNICO_DUPLICADO
    );
  }
}
