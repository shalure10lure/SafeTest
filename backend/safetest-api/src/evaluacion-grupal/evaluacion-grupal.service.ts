import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';

import { Inscripcion } from '../inscripcion/entity/inscripcion.entity';
import { Paralelo } from '../paralelo/entity/paralelo.entity';
import { ErrorMaterial } from '../materialacademico/materialacademico.errores';
import { validarArchivo } from '../materialacademico/extraccion/formatos-archivo';
import { ExtractorTextoService } from '../materialacademico/extraccion/extractor-texto.service';
import type { ArchivoSubido } from '../materialacademico/materialacademico.types';
import { AccesoGrupalService } from './acceso-grupal.service';
import { AlmacenEntregas, maxBytesEntrega } from './almacen-entregas';
import type {
  ActualizarEvaluacionGrupalDto,
  CrearEvaluacionGrupalDto,
  DuplicarEvaluacionGrupalDto,
  GuardarPreguntasGrupalesDto,
} from './dto/evaluacion-grupal.dto';
import { AvisoEvaluacionGrupal } from './entity/aviso-evaluacion-grupal.entity';
import { CorreccionEvaluacionGrupal } from './entity/correccion-evaluacion-grupal.entity';
import { ActividadEquipo } from './entity/actividad-equipo.entity';
import { EntregaGrupal } from './entity/entrega-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { PreguntaGrupal } from './entity/pregunta-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { TareaEquipo } from './entity/tarea-equipo.entity';
import {
  configuracionCalificacion,
  describirCambios,
  estadoVentana,
  type CamposVisibles,
  corregirNombreArchivo,
} from './evaluacion-grupal.utils';
import { SeleccionPresencialService } from './seleccion-presencial.service';
import { presencialIniciado } from './seleccion-presencial.utils';

export interface PasoPreparacion {
  clave: 'actividad' | 'equipos' | 'configuracion' | 'publicar';
  titulo: string;
  detalle: string;
  hecho: boolean;
  /** Página del asistente donde se completa el paso. */
  ruta: 'actividad' | 'equipos' | 'configuracion' | 'resumen';
}

export interface PreparacionEvaluacion {
  /** Pasos en orden, con su estado, para guiar al docente. */
  pasos: PasoPreparacion[];
  /** Impiden publicar. */
  problemas: string[];
  /** Se puede publicar, pero conviene revisarlas. */
  advertencias: string[];
}

/** Campos de la ventana de fechas: lo único que se puede ajustar en una evaluación cerrada. */
const CAMPOS_DE_FECHA = ['disponible_desde', 'disponible_hasta'];

@Injectable()
export class EvaluacionGrupalService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
    private readonly almacen: AlmacenEntregas,
    private readonly extractor: ExtractorTextoService,
    private readonly presencial: SeleccionPresencialService,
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
      guia: this.aGuia(evaluacion),
      preguntas: preguntas.map((p) => ({
        id: p.pregunta_grupal_id,
        enunciado: p.enunciado,
        puntaje: Number(p.puntaje),
        orden: p.orden,
        modo_respuesta: p.modo_respuesta,
      })),
      preparacion: await this.calcularPreparacion(evaluacion, preguntas.length),
      tiene_trabajo: await this.tieneTrabajo(evaluacionId),
      avisos: await this.listarAvisos(evaluacionId),
    };
  }

  // ------------------------------------------------------------------
  // Crear, editar, borrar
  // ------------------------------------------------------------------

  async crear(docenteId: number, dto: CrearEvaluacionGrupalDto) {
    const titulo = dto.titulo.trim();
    if (!titulo) {
      throw new BadRequestException('El título es obligatorio.');
    }

    const paralelo = await this.dataSource
      .getRepository(Paralelo)
      .findOne({ where: { paralelo_id: dto.paralelo_id, docente_id: docenteId } });

    if (!paralelo) {
      throw new BadRequestException('El paralelo seleccionado no es válido');
    }

    this.validarFechas(dto.disponible_desde, dto.disponible_hasta);

    const calificacion = configuracionCalificacion(
      dto.modalidad,
      dto.evaluacion_pares ?? true,
      dto.ponderacion_grupal ?? 70,
    );
    const repo = this.dataSource.getRepository(EvaluacionGrupal);
    const evaluacion = await repo.save(
      repo.create({
        docente_id: docenteId,
        paralelo_id: dto.paralelo_id,
        titulo,
        descripcion: this.textoOpcional(dto.descripcion),
        instrucciones: this.textoOpcional(dto.instrucciones),
        rubrica: this.textoOpcional(dto.rubrica),
        modalidad: dto.modalidad,
        modo_respuesta: dto.modo_respuesta ?? 'colaborativa',
        integrantes_por_equipo: dto.integrantes_por_equipo ?? 3,
        ver_otros_equipos: dto.ver_otros_equipos ?? false,
        ...calificacion,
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
    if (dto.titulo !== undefined && !dto.titulo.trim()) {
      throw new BadRequestException('El título no puede estar vacío.');
    }
    const desde =
      dto.disponible_desde !== undefined
        ? dto.disponible_desde
        : evaluacion.disponible_desde?.toISOString();
    const hasta =
      dto.disponible_hasta !== undefined
        ? dto.disponible_hasta
        : evaluacion.disponible_hasta?.toISOString();
    this.validarFechas(desde, hasta);
    if (evaluacion.formato === 'presencial') this.validarCambiosPresencial(evaluacion, dto);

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
    const modalidad = dto.modalidad ?? evaluacion.modalidad;
    Object.assign(
      cambios,
      configuracionCalificacion(
        modalidad,
        // Un examen presencial no tiene valoración entre compañeros.
        evaluacion.formato === 'presencial'
          ? false
          : (dto.evaluacion_pares ?? evaluacion.evaluacion_pares),
        dto.ponderacion_grupal ?? evaluacion.ponderacion_grupal,
      ),
    );
    if (dto.disponible_desde !== undefined) {
      cambios.disponible_desde = dto.disponible_desde ? new Date(dto.disponible_desde) : null;
    }
    if (dto.disponible_hasta !== undefined) {
      cambios.disponible_hasta = dto.disponible_hasta ? new Date(dto.disponible_hasta) : null;
    }

    // Publicada: solo se corrige con motivo (y cerrada, únicamente las fechas). Los bloqueos de
    // equipos son gestión de equipos y no cuentan como corrección de la evaluación.
    let motivo: string | null = null;
    if (evaluacion.estado === 'publicada') {
      const modificados = Object.entries(cambios)
        .filter(([campo]) => campo !== 'equipos_bloqueados')
        .filter(([campo, valor]) => !this.mismoValor((evaluacion as unknown as Record<string, unknown>)[campo], valor))
        .map(([campo]) => campo);
      if (modificados.length > 0) {
        this.exigirVentanaEditable(evaluacion, modificados.every((campo) => CAMPOS_DE_FECHA.includes(campo)));
        this.validarReapertura(evaluacion, cambios, modificados);
        motivo = this.motivoObligatorio(dto.motivo_correccion);
      }
    }

    await this.dataSource.transaction(async (manager) => {
      if (Object.keys(cambios).length > 0) {
        await manager
          .getRepository(EvaluacionGrupal)
          .update({ evaluacion_grupal_id: evaluacionId }, cambios);
      }

      if (motivo) {
        const despues = { ...evaluacion, ...cambios };
        const frases = describirCambios(this.camposVisibles(evaluacion), this.camposVisibles(despues));
        await this.registrarCorreccion(
          manager,
          docenteId,
          evaluacionId,
          motivo,
          frases.length ? frases : ['Se corrigió la configuración de la evaluación.'],
          dto.aviso_docente,
        );
      }
    });

    return this.obtener(docenteId, evaluacionId);
  }

  async eliminar(docenteId: number, evaluacionId: number): Promise<void> {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (evaluacion.formato === 'presencial' && presencialIniciado(evaluacion)) {
      throw new ConflictException('El examen ya inició y no se puede eliminar.');
    }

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
    if (dto.preguntas.some((pregunta) => !pregunta.enunciado.trim())) {
      throw new BadRequestException('Cada pregunta debe tener un enunciado.');
    }

    if (evaluacion.formato === 'presencial') {
      throw new BadRequestException('Las preguntas de un examen presencial salen del banco.');
    }
    if (evaluacion.modalidad === 'documento') {
      throw new BadRequestException(
        'Esta evaluación es solo de documento. Cambia la modalidad para agregar preguntas.',
      );
    }
    if (evaluacion.estado === 'publicada') this.exigirVentanaEditable(evaluacion, false);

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
          modo_respuesta: pregunta.modo_respuesta ?? evaluacion.modo_respuesta,
        };

        if (pregunta.id !== undefined) {
          const actual = actuales.find((p) => p.pregunta_grupal_id === pregunta.id);
          const cambiaEnunciado = actual?.enunciado !== datos.enunciado;
          const cambiaPuntaje = actual !== undefined && Number(actual.puntaje) !== pregunta.puntaje;
          const cambiaModo = actual?.modo_respuesta !== datos.modo_respuesta;

          // Cambiar quién responde una pregunta ya respondida dejaría respuestas huérfanas.
          if (actual && cambiaModo) {
            const respondida = await manager
              .getRepository(RespuestaGrupal)
              .createQueryBuilder('r')
              .where('r.pregunta_grupal_id = :id', { id: pregunta.id })
              .andWhere("r.texto <> ''")
              .getExists();
            if (respondida) {
              throw new ConflictException(
                `La pregunta ${indice + 1} ya tiene respuestas: no se puede cambiar quién la responde.`,
              );
            }
          }

          if (actual && cambiaModo) {
            await manager
              .getRepository(RespuestaGrupal)
              .delete({ pregunta_grupal_id: pregunta.id });
          } else if (actual && (cambiaEnunciado || cambiaPuntaje)) {
            await manager.getRepository(RespuestaGrupal).update(
              { pregunta_grupal_id: pregunta.id },
              {
                ...(cambiaEnunciado ? { texto: '', actualizado_por_id: null } : {}),
                version: () => '"version" + 1',
                actualizado_en: () => 'now()',
                puntaje: null,
                retroalimentacion: null,
              },
            );
          }

          await repo.update({ pregunta_grupal_id: pregunta.id }, datos);
        } else {
          await repo.insert({ ...datos, evaluacion_grupal_id: evaluacionId });
        }
      }

      if (evaluacion.estado === 'publicada') {
        const cambio =
          actuales.length !== dto.preguntas.length ||
          dto.preguntas.some((p, i) => {
            const previa = actuales.find((a) => a.pregunta_grupal_id === p.id);
            return (
              !previa ||
              previa.enunciado !== p.enunciado.trim() ||
              Number(previa.puntaje) !== p.puntaje ||
              previa.modo_respuesta !== (p.modo_respuesta ?? evaluacion.modo_respuesta) ||
              previa.orden !== i + 1
            );
          });
        if (cambio) {
          // Si falta el motivo se lanza dentro de la transacción y no se guarda nada.
          const motivo = this.motivoObligatorio(dto.motivo_correccion);
          await this.registrarCorreccion(manager, docenteId, evaluacionId, motivo, ['Se modificaron las preguntas. Revisa tus respuestas.'], dto.aviso_docente);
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

    if (evaluacion.formato === 'presencial') {
      await this.presencial.publicar(docenteId, evaluacionId);
    } else {
      await this.dataSource
        .getRepository(EvaluacionGrupal)
        .update({ evaluacion_grupal_id: evaluacionId }, { estado: 'publicada' });
    }

    return this.obtener(docenteId, evaluacionId);
  }

  async despublicar(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (evaluacion.formato === 'presencial') {
      await this.presencial.despublicar(docenteId, evaluacionId);
      return this.obtener(docenteId, evaluacionId);
    }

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

  private validarCambiosPresencial(
    evaluacion: EvaluacionGrupal,
    dto: ActualizarEvaluacionGrupalDto,
  ): void {
    if (dto.modalidad !== undefined && dto.modalidad !== 'preguntas') {
      throw new ConflictException('Un examen presencial no admite documentos.');
    }
    if (evaluacion.estado !== 'publicada') return;

    const fecha = dto.disponible_desde;
    const cambiaInicio =
      fecha !== undefined &&
      (fecha ? new Date(fecha).getTime() : null) !== (evaluacion.disponible_desde?.getTime() ?? null);
    const cambiaEquipos =
      dto.equipos_bloqueados === false ||
      (dto.integrantes_por_equipo !== undefined &&
        dto.integrantes_por_equipo !== evaluacion.integrantes_por_equipo);

    // Mover el inicio permitiría "desiniciar" el examen y volver a repartir.
    if (cambiaInicio || cambiaEquipos) {
      throw new ConflictException(
        'El examen está publicado: el inicio y los equipos no se pueden cambiar.',
      );
    }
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
    const presencial = evaluacion.formato === 'presencial';
    const usaDocumento = evaluacion.modalidad !== 'preguntas';
    const usaPreguntas = evaluacion.modalidad !== 'documento';
    // Ya publicado, el snapshot manda: los cambios del banco no afectan.
    const deSeleccion =
      presencial && evaluacion.estado !== 'publicada'
        ? await this.presencial.problemas(evaluacion)
        : [];
    problemas.push(...deSeleccion);
    const tieneGuia = Boolean(evaluacion.guia_clave);

    if (usaDocumento && !evaluacion.instrucciones?.trim() && !tieneGuia) {
      problemas.push('Explica qué debe entregar el equipo: escribe las instrucciones o sube un documento guía.');
    }
    if (!presencial && evaluacion.modalidad === 'preguntas' && !evaluacion.instrucciones?.trim()) {
      problemas.push('Escribe las instrucciones generales del examen grupal.');
    }
    if (presencial && !evaluacion.disponible_desde) {
      problemas.push('Define la fecha y hora de inicio del examen.');
    }
    if (presencial && !evaluacion.disponible_hasta) {
      problemas.push('Define la fecha y hora de cierre del examen.');
    }
    if (
      presencial &&
      evaluacion.disponible_desde &&
      evaluacion.disponible_hasta &&
      evaluacion.disponible_hasta <= evaluacion.disponible_desde
    ) {
      problemas.push('La fecha y hora de cierre debe ser posterior al inicio.');
    }
    if (!presencial && usaPreguntas && totalPreguntas === 0) {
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
        .find({
          where: { evaluacion_grupal_id: evaluacion.evaluacion_grupal_id },
          select: { estudiante_id: true },
        }),
      this.acceso.estudiantesDelParalelo(evaluacion.paralelo_id),
    ]);

    if (equipos === 0) {
      problemas.push('Forma los equipos (manual o automáticamente).');
    } else {
      const asignados = new Set(integrantes.map((integrante) => integrante.estudiante_id));
      const sinEquipo = estudiantes.filter((estudiante) => !asignados.has(estudiante.estudiante_id));
      if (sinEquipo.length > 0) {
        problemas.push(
          `Asigna a todos los estudiantes inscritos a un equipo antes de publicar. Faltan ${sinEquipo.length}.`,
        );
      }
    }
    if (usaDocumento && !evaluacion.rubrica?.trim()) {
      advertencias.push(
        'No definiste una rúbrica: la IA usará criterios generales y los estudiantes no verán cómo se evalúa.',
      );
    }

    const publicada = evaluacion.estado === 'publicada';
    const fechasOk = presencial
      ? Boolean(
          evaluacion.disponible_desde &&
            evaluacion.disponible_hasta &&
            evaluacion.disponible_hasta > evaluacion.disponible_desde &&
            evaluacion.disponible_hasta >= new Date(),
        )
      : !(evaluacion.disponible_hasta && evaluacion.disponible_hasta < new Date());
    const instruccionesValidas = Boolean(evaluacion.instrucciones?.trim());
    const actividadOk = presencial
      ? deSeleccion.length === 0
      : (usaDocumento ? instruccionesValidas || tieneGuia : instruccionesValidas) &&
        (!usaPreguntas || totalPreguntas > 0);
    const piezas = [
      usaDocumento ? 'instrucciones o documento guía' : 'instrucciones generales',
      usaPreguntas ? `preguntas${totalPreguntas > 0 ? ` (${totalPreguntas})` : ''}` : null,
    ].filter(Boolean);

    const pasos: PasoPreparacion[] = [
      {
        clave: 'actividad',
        titulo: 'Define la actividad',
        detalle: presencial
          ? 'Preguntas del banco por tema y dificultad.'
          : `Qué deben hacer los equipos: ${piezas.join(' y ')}${usaDocumento ? ', rúbrica' : ''}.`,
        hecho: actividadOk,
        ruta: 'actividad',
      },
      {
        clave: 'equipos',
        titulo: 'Forma los equipos',
        detalle:
          equipos > 0
            ? `${equipos} equipo(s) con ${integrantes.length} estudiante(s).`
            : 'Manual o automáticamente, con los estudiantes del paralelo.',
        hecho: equipos > 0,
        ruta: 'equipos',
      },
      {
        clave: 'configuracion',
        titulo: 'Configura fechas y notas',
        detalle:
          presencial
            ? 'Define el inicio y cierre obligatorios del examen; la hora se controla en el servidor.'
            : evaluacion.modalidad === 'documento'
            ? 'Define las fechas; la calificación del equipo se aplicará por igual a todos sus integrantes.'
            : 'Fecha de inicio y límite, peso de las notas y valoración entre compañeros.',
        hecho: fechasOk,
        ruta: 'configuracion',
      },
      {
        clave: 'publicar',
        titulo: 'Revisa y publica',
        detalle: 'Los estudiantes la verán al instante.',
        hecho: publicada,
        ruta: 'resumen',
      },
    ];

    return { pasos, problemas, advertencias };
  }

  // ------------------------------------------------------------------
  // Duplicar (reutilizar una evaluación)
  // ------------------------------------------------------------------

  /**
   * Copia la configuración, las preguntas y la guía a una evaluación nueva en
   * borrador. No copia equipos, trabajo, notas ni fechas: son de cada grupo.
   */
  async duplicar(docenteId: number, evaluacionId: number, dto: DuplicarEvaluacionGrupalDto) {
    const origen = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const paraleloId = dto.paralelo_id ?? origen.paralelo_id;

    const paralelo = await this.dataSource
      .getRepository(Paralelo)
      .findOne({ where: { paralelo_id: paraleloId, docente_id: docenteId } });
    if (!paralelo) {
      throw new BadRequestException('El paralelo seleccionado no es válido');
    }

    let claveGuia: string | null = null;
    if (origen.guia_clave) {
      const extension = origen.guia_clave.slice(origen.guia_clave.lastIndexOf('.'));
      claveGuia = this.almacen.generarClaveGuia(origen.evaluacion_grupal_id, extension);
      await this.almacen.guardar(claveGuia, await this.almacen.leer(origen.guia_clave));
    }

    try {
      const nuevoId = await this.dataSource.transaction(async (manager) => {
        const copia = await manager.save(
          manager.create(EvaluacionGrupal, {
            docente_id: docenteId,
            paralelo_id: paraleloId,
            titulo: (dto.titulo?.trim() || `Copia de ${origen.titulo}`).slice(0, 200),
            descripcion: origen.descripcion,
            instrucciones: origen.instrucciones,
            rubrica: origen.rubrica,
            modalidad: origen.modalidad,
            formato: origen.formato,
            distribucion: origen.distribucion,
            modo_seleccion: origen.modo_seleccion,
            modo_respuesta: origen.modo_respuesta,
            integrantes_por_equipo: origen.integrantes_por_equipo,
            ver_otros_equipos: origen.ver_otros_equipos,
            ...configuracionCalificacion(
              origen.modalidad,
              origen.evaluacion_pares,
              origen.ponderacion_grupal,
            ),
            guia_nombre: origen.guia_nombre,
            guia_clave: claveGuia,
            guia_mime: origen.guia_mime,
            guia_tamano: origen.guia_tamano,
            guia_texto: origen.guia_texto,
          }),
        );

        if (origen.formato === 'presencial') {
          await this.presencial.copiarSeleccion(manager, evaluacionId, copia.evaluacion_grupal_id);
        }

        const preguntas = await manager.find(PreguntaGrupal, {
          where: { evaluacion_grupal_id: evaluacionId },
          order: { orden: 'ASC' },
        });
        if (preguntas.length > 0) {
          await manager.insert(
            PreguntaGrupal,
            preguntas.map((p) => ({
              evaluacion_grupal_id: copia.evaluacion_grupal_id,
              enunciado: p.enunciado,
              puntaje: p.puntaje,
              orden: p.orden,
              modo_respuesta: p.modo_respuesta,
            })),
          );
        }
        return copia.evaluacion_grupal_id;
      });

      return { evaluacion_grupal_id: nuevoId };
    } catch (error) {
      if (claveGuia) await this.almacen.eliminar(claveGuia);
      throw error;
    }
  }

  // ------------------------------------------------------------------
  // Documento guía del docente
  // ------------------------------------------------------------------

  async subirGuia(
    docenteId: number,
    evaluacionId: number,
    archivo: ArchivoSubido | undefined,
    avisoDocente?: string,
    motivoCorreccion?: string,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (evaluacion.formato === 'presencial') {
      throw new ConflictException('Un examen presencial no usa documentos.');
    }
    if (!archivo) {
      throw new BadRequestException('Adjunta el documento en el campo «archivo»');
    }
    let motivo: string | null = null;
    if (evaluacion.estado === 'publicada') {
      this.exigirVentanaEditable(evaluacion, false);
      motivo = this.motivoObligatorio(motivoCorreccion);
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
        // Un PDF escaneado se acepta: los estudiantes lo leen igual, la IA no.
        if (!(error instanceof ErrorMaterial && error.motivo === 'sin_texto')) throw error;
      }
    } catch (error) {
      if (error instanceof ErrorMaterial) throw new BadRequestException(error.message);
      throw error;
    }

    const clave = this.almacen.generarClaveGuia(evaluacionId, validado.extension);
    await this.almacen.guardar(clave, archivo.buffer);

    try {
      await this.dataSource.transaction(async (manager) => {
        await manager.getRepository(EvaluacionGrupal).update(
          { evaluacion_grupal_id: evaluacionId },
          {
            guia_nombre: validado.nombreArchivo,
            guia_clave: clave,
            guia_mime: validado.mime,
            guia_tamano: archivo.buffer.length,
            guia_texto: texto,
          },
        );

        if (motivo) {
          await this.registrarCorreccion(
            manager,
            docenteId,
            evaluacionId,
            motivo,
            [`Se ${evaluacion.guia_clave ? 'reemplazó' : 'agregó'} el documento guía «${validado.nombreArchivo}».`],
            avisoDocente,
          );
        }
      });
    } catch (error) {
      await this.almacen.eliminar(clave);
      throw error;
    }

    if (evaluacion.guia_clave) await this.almacen.eliminar(evaluacion.guia_clave);

    return this.obtener(docenteId, evaluacionId);
  }

  async quitarGuia(docenteId: number, evaluacionId: number, avisoDocente?: string, motivoCorreccion?: string) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (!evaluacion.guia_clave) {
      throw new ConflictException('Esta evaluación no tiene documento guía.');
    }
    let motivo: string | null = null;
    if (evaluacion.estado === 'publicada') {
      this.exigirVentanaEditable(evaluacion, false);
      motivo = this.motivoObligatorio(motivoCorreccion);
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(EvaluacionGrupal).update(
        { evaluacion_grupal_id: evaluacionId },
        { guia_nombre: null, guia_clave: null, guia_mime: null, guia_tamano: null, guia_texto: null },
      );

      if (motivo) {
        await this.registrarCorreccion(
          manager,
          docenteId,
          evaluacionId,
          motivo,
          ['Se quitó el documento guía.'],
          avisoDocente,
        );
      }
    });
    await this.almacen.eliminar(evaluacion.guia_clave);

    return this.obtener(docenteId, evaluacionId);
  }

  async archivoGuia(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    return this.leerGuia(evaluacion);
  }

  /** Lectura compartida con la vista del estudiante (que valida su pertenencia antes). */
  async leerGuia(evaluacion: EvaluacionGrupal) {
    if (!evaluacion.guia_clave || !evaluacion.guia_nombre || !evaluacion.guia_mime) {
      throw new NotFoundException('Esta evaluación no tiene documento guía');
    }
    return {
      contenido: await this.almacen.leer(evaluacion.guia_clave),
      nombre: corregirNombreArchivo(evaluacion.guia_nombre),
      mime: evaluacion.guia_mime,
    };
  }

  // ------------------------------------------------------------------
  // Avisos a los estudiantes
  // ------------------------------------------------------------------

  async listarAvisos(evaluacionId: number) {
    const avisos = await this.dataSource.getRepository(AvisoEvaluacionGrupal).find({
      where: { evaluacion_grupal_id: evaluacionId },
      order: { creado_en: 'DESC' },
      take: 10,
    });
    return avisos.map((a) => ({ id: a.aviso_id, mensaje: a.mensaje, fecha: a.creado_en }));
  }

  /** Una corrección de una evaluación publicada exige un motivo claro: lo ven los estudiantes y queda registrado. */
  private motivoObligatorio(motivo?: string): string {
    const limpio = motivo?.trim() ?? '';
    if (limpio.length < 10) {
      throw new BadRequestException(
        'La evaluación ya está publicada: para corregirla indica el motivo (al menos 10 caracteres). Los estudiantes lo verán en un aviso.',
      );
    }
    return limpio.slice(0, 400);
  }

  /**
   * Una evaluación cerrada (fecha límite vencida) no admite correcciones ordinarias; solo se puede
   * ampliar la fecha para reabrirla. Una fecha límite vacía NO significa cerrada.
   */
  private exigirVentanaEditable(evaluacion: EvaluacionGrupal, soloFechas: boolean): void {
    if (estadoVentana(evaluacion) === 'cerrada' && !soloFechas) {
      throw new ConflictException(
        'La evaluación está cerrada: no admite correcciones. Si necesitas reabrirla, amplía la fecha límite.',
      );
    }
  }

  private validarReapertura(
    evaluacion: EvaluacionGrupal,
    cambios: Partial<EvaluacionGrupal>,
    modificados: string[],
  ): void {
    if (estadoVentana(evaluacion) !== 'cerrada') return;

    const nuevaFechaLimite = cambios.disponible_hasta;
    const fechaLimiteActual = evaluacion.disponible_hasta;
    if (
      modificados.length !== 1 ||
      modificados[0] !== 'disponible_hasta' ||
      !(nuevaFechaLimite instanceof Date) ||
      !fechaLimiteActual ||
      nuevaFechaLimite <= fechaLimiteActual ||
      nuevaFechaLimite <= new Date()
    ) {
      throw new ConflictException(
        'La evaluación está cerrada: para reabrirla, solo puedes ampliar la fecha límite a una fecha futura.',
      );
    }
  }

  private mismoValor(actual: unknown, nuevo: unknown): boolean {
    const normal = (v: unknown) => (v instanceof Date ? v.getTime() : v === undefined || v === null || v === '' ? null : String(v));
    return normal(actual) === normal(nuevo);
  }

  /** Aviso a los estudiantes + registro de la corrección, en la misma operación. */
  private async registrarCorreccion(
    manager: EntityManager,
    docenteId: number,
    evaluacionId: number,
    motivo: string,
    cambios: string[],
    notaDocente?: string,
  ): Promise<void> {
    await manager.insert(CorreccionEvaluacionGrupal, {
      evaluacion_grupal_id: evaluacionId,
      docente_id: docenteId,
      motivo,
      cambios,
    });
    await manager.insert(AvisoEvaluacionGrupal, {
      evaluacion_grupal_id: evaluacionId,
      mensaje: this.armarAviso([...cambios, `Motivo de la corrección: ${motivo}.`], notaDocente),
    });
  }

  private armarAviso(frases: string[], notaDocente?: string): string {
    const nota = notaDocente?.trim();
    return [...frases, nota ? `Nota del docente: ${nota}` : null].filter(Boolean).join(' ').slice(0, 600);
  }

  private async registrarAviso(evaluacionId: number, frases: string[], notaDocente?: string): Promise<void> {
    if (frases.length === 0) return;
    await this.dataSource.getRepository(AvisoEvaluacionGrupal).insert({
      evaluacion_grupal_id: evaluacionId,
      mensaje: this.armarAviso(frases, notaDocente),
    });
  }

  private camposVisibles(e: EvaluacionGrupal): CamposVisibles {
    return {
      titulo: e.titulo,
      descripcion: e.descripcion,
      instrucciones: e.instrucciones,
      rubrica: e.rubrica,
      ver_otros_equipos: e.ver_otros_equipos,
      ponderacion_grupal: e.ponderacion_grupal,
      evaluacion_pares: e.evaluacion_pares,
      disponible_desde: e.disponible_desde,
      disponible_hasta: e.disponible_hasta,
    };
  }

  private aGuia(e: EvaluacionGrupal) {
    return e.guia_clave && e.guia_nombre ? { nombre: corregirNombreArchivo(e.guia_nombre), tamano_bytes: e.guia_tamano ?? 0 } : null;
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
    const calificacion = configuracionCalificacion(
      e.modalidad,
      e.evaluacion_pares,
      e.ponderacion_grupal,
    );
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
      ...calificacion,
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
