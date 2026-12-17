import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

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
} from './evaluacion-grupal.utils';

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

@Injectable()
export class EvaluacionGrupalService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
    private readonly almacen: AlmacenEntregas,
    private readonly extractor: ExtractorTextoService,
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
        dto.evaluacion_pares ?? evaluacion.evaluacion_pares,
        dto.ponderacion_grupal ?? evaluacion.ponderacion_grupal,
      ),
    );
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

    // Si ya estaba publicada, los estudiantes ven qué cambió para no confundirse.
    if (evaluacion.estado === 'publicada') {
      const despues = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
      await this.registrarAviso(
        evaluacionId,
        describirCambios(this.camposVisibles(evaluacion), this.camposVisibles(despues)),
        dto.aviso_docente,
      );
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
    if (dto.preguntas.some((pregunta) => !pregunta.enunciado.trim())) {
      throw new BadRequestException('Cada pregunta debe tener un enunciado.');
    }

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
          modo_respuesta: pregunta.modo_respuesta ?? evaluacion.modo_respuesta,
        };

        if (pregunta.id !== undefined) {
          const actual = actuales.find((p) => p.pregunta_grupal_id === pregunta.id);
          // Cambiar quién responde una pregunta ya respondida dejaría respuestas huérfanas.
          if (actual && actual.modo_respuesta !== datos.modo_respuesta) {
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
          await manager.insert(AvisoEvaluacionGrupal, {
            evaluacion_grupal_id: evaluacionId,
            mensaje: this.armarAviso(['Se modificaron las preguntas. Revisa tus respuestas.'], dto.aviso_docente),
          });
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
    const tieneGuia = Boolean(evaluacion.guia_clave);

    if (usaDocumento && !evaluacion.instrucciones?.trim() && !tieneGuia) {
      problemas.push('Explica qué debe entregar el equipo: escribe las instrucciones o sube un documento guía.');
    }
    if (evaluacion.modalidad === 'preguntas' && !evaluacion.instrucciones?.trim()) {
      problemas.push('Escribe las instrucciones generales del examen grupal.');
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
    const fechasOk = !(evaluacion.disponible_hasta && evaluacion.disponible_hasta < new Date());
    const instruccionesValidas = Boolean(evaluacion.instrucciones?.trim());
    const actividadOk =
      (usaDocumento ? instruccionesValidas || tieneGuia : instruccionesValidas) &&
      (!usaPreguntas || totalPreguntas > 0);
    const piezas = [
      usaDocumento ? 'instrucciones o documento guía' : 'instrucciones generales',
      usaPreguntas ? `preguntas${totalPreguntas > 0 ? ` (${totalPreguntas})` : ''}` : null,
    ].filter(Boolean);

    const pasos: PasoPreparacion[] = [
      {
        clave: 'actividad',
        titulo: 'Define la actividad',
        detalle: `Qué deben hacer los equipos: ${piezas.join(' y ')}${usaDocumento ? ', rúbrica' : ''}.`,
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
          evaluacion.modalidad === 'documento'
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

  async subirGuia(docenteId: number, evaluacionId: number, archivo: ArchivoSubido | undefined, avisoDocente?: string) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (!archivo) {
      throw new BadRequestException('Adjunta el documento en el campo «archivo»');
    }

    let validado: ReturnType<typeof validarArchivo>;
    let texto: string | null = null;
    try {
      validado = validarArchivo({
        nombreOriginal: archivo.originalname,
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
      await this.dataSource.getRepository(EvaluacionGrupal).update(
        { evaluacion_grupal_id: evaluacionId },
        {
          guia_nombre: validado.nombreArchivo,
          guia_clave: clave,
          guia_mime: validado.mime,
          guia_tamano: archivo.buffer.length,
          guia_texto: texto,
        },
      );
    } catch (error) {
      await this.almacen.eliminar(clave);
      throw error;
    }

    if (evaluacion.guia_clave) await this.almacen.eliminar(evaluacion.guia_clave);

    if (evaluacion.estado === 'publicada') {
      await this.registrarAviso(evaluacionId, [`Se ${evaluacion.guia_clave ? 'reemplazó' : 'agregó'} el documento guía «${validado.nombreArchivo}».`], avisoDocente);
    }

    return this.obtener(docenteId, evaluacionId);
  }

  async quitarGuia(docenteId: number, evaluacionId: number, avisoDocente?: string) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (!evaluacion.guia_clave) {
      throw new ConflictException('Esta evaluación no tiene documento guía.');
    }

    await this.dataSource.getRepository(EvaluacionGrupal).update(
      { evaluacion_grupal_id: evaluacionId },
      { guia_nombre: null, guia_clave: null, guia_mime: null, guia_tamano: null, guia_texto: null },
    );
    await this.almacen.eliminar(evaluacion.guia_clave);

    if (evaluacion.estado === 'publicada') {
      await this.registrarAviso(evaluacionId, ['Se quitó el documento guía.'], avisoDocente);
    }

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
      nombre: evaluacion.guia_nombre,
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
      ponderacion_grupal: e.ponderacion_grupal,
      evaluacion_pares: e.evaluacion_pares,
      disponible_desde: e.disponible_desde,
      disponible_hasta: e.disponible_hasta,
    };
  }

  private aGuia(e: EvaluacionGrupal) {
    return e.guia_clave && e.guia_nombre ? { nombre: e.guia_nombre, tamano_bytes: e.guia_tamano ?? 0 } : null;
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
