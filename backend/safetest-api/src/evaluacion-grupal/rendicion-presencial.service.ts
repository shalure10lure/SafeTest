import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { DataSource, In, IsNull, type EntityManager } from 'typeorm';

import type { ArchivoSubido } from '../materialacademico/materialacademico.types';
import { AlmacenImagenesRespuesta, claveParaFotoProcedimiento, ErrorAlmacenRespuestas } from '../examen/almacen-imagenes-respuesta';
import { RECURSOS_CONFIG, type RecursosConfig } from '../pregunta/recursos/recursos.config';
import { validarImagen } from '../pregunta/recursos/validar-recursos';
import { TIPOS_RESPUESTA, type TipoRespuesta } from '../pregunta/entity/dtos/create-pregunta.dto';
import { AI_CORRECCION_PROVIDER } from '../ia/providers/ai.provider';
import type { AiProvider } from '../ia/providers/ai.provider';
import type { ImagenCorreccion } from '../ia/ai.types';
import { ReglaCorreccion } from '../reglacorreccion/entity/reglacorreccion.entity';
import { formatearPuntaje } from '../reglacorreccion/correccion-puntaje';
import { validarResultadoCorreccionIa } from '../correccionia/correccionia.validacion';
import type {
  CalificarRespuestaPresencialDto,
  EntregarPresencialDto,
  GuardarRespuestaPresencialDto,
  RevisarPropuestaPresencialDto,
} from './dto/rendicion-presencial.dto';
import {
  corregirObjetivasPresencial,
  type IncisoSnapshotPresencial,
} from './correccion-presencial';
import {
  AsignacionPreguntaGrupal,
  SnapshotPreguntaGrupal,
} from './entity/examen-presencial.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import {
  RendicionPresencialGrupal,
  RespuestaImagenPresencialGrupal,
  RespuestaPresencialGrupal,
  type AlcanceRendicionPresencial,
} from './entity/rendicion-presencial.entity';
import { AccesoGrupalService } from './acceso-grupal.service';
import { estadoVentana } from './evaluacion-grupal.utils';

const MAX_FOTOS_POR_INCISO = 3;

interface IncisoSnapshot {
  letra: string;
  enunciado: string;
  tipo_respuesta: string;
  opciones: { nro_opcion: number; texto: string }[];
  puntaje_max?: number | string;
  opciones_correctas?: number[];
  solucion?: {
    valor_correcto?: number | string;
    tolerancia?: number | string;
    rubrica?: string;
  } | null;
}

type ContenidoRespuesta = Record<
  string,
  { texto?: string; seleccionadas?: number[]; numero?: number | null }
>;

function objetoPlano(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whitelist de campos públicos: los campos de solución nunca salen del servidor. */
export function sanitizarSnapshotEstudiante(
  snapshot: Record<string, unknown>,
): Record<string, unknown> {
  const incisos = Array.isArray(snapshot.incisos) ? snapshot.incisos : [];
  const recursos = Array.isArray(snapshot.recursos) ? snapshot.recursos : [];

  return {
    enunciado: typeof snapshot.enunciado === 'string' ? snapshot.enunciado : '',
    tema: typeof snapshot.tema === 'string' ? snapshot.tema : '',
    dificultad: snapshot.dificultad ?? null,
    requiere_procedimiento: snapshot.requiere_procedimiento === true,
    incisos: incisos.filter(objetoPlano).map((inciso) => ({
      letra: typeof inciso.letra === 'string' ? inciso.letra : '',
      enunciado: typeof inciso.enunciado === 'string' ? inciso.enunciado : '',
      tipo_respuesta:
        typeof inciso.tipo_respuesta === 'string' ? inciso.tipo_respuesta : '',
      puntaje_max: Number(inciso.puntaje_max) || 0,
      opciones: (Array.isArray(inciso.opciones) ? inciso.opciones : [])
        .filter(objetoPlano)
        .map((opcion) => ({
          nro_opcion: Number(opcion.nro_opcion),
          texto: typeof opcion.texto === 'string' ? opcion.texto : '',
        })),
    })),
    recursos: recursos.filter(objetoPlano).map((recurso) => ({
      tipo: recurso.tipo,
      contenido: recurso.contenido,
      mime_type: recurso.mime_type,
      nombre_original: recurso.nombre_original,
      ...(typeof recurso.datos_base64 === 'string'
        ? { datos_base64: recurso.datos_base64 }
        : {}),
    })),
  };
}

export function validarContenidoRespuesta(
  contenido: Record<string, unknown>,
  incisos: IncisoSnapshot[],
): ContenidoRespuesta {
  const porLetra = new Map(incisos.map((inciso) => [inciso.letra, inciso]));
  const limpia: ContenidoRespuesta = {};

  for (const [letra, valor] of Object.entries(contenido)) {
    const inciso = porLetra.get(letra);
    if (!inciso || !objetoPlano(valor)) {
      throw new BadRequestException('La respuesta contiene un inciso no asignado.');
    }

    const permitidas = new Set(['texto', 'seleccionadas', 'numero']);
    if (Object.keys(valor).some((key) => !permitidas.has(key))) {
      throw new BadRequestException('La respuesta contiene campos no permitidos.');
    }

    const item: ContenidoRespuesta[string] = {};
    if (valor.texto !== undefined) {
      if (
        inciso.tipo_respuesta !== 'desarrollo' ||
        typeof valor.texto !== 'string' ||
        valor.texto.length > 10_000
      ) {
        throw new BadRequestException('El texto de la respuesta no es válido.');
      }
      item.texto = valor.texto;
    }

    if (valor.seleccionadas !== undefined) {
      if (
        !['opcion_unica', 'opcion_multiple', 'verdadero_falso'].includes(
          inciso.tipo_respuesta,
        )
      ) {
        throw new BadRequestException('Este inciso no acepta opciones seleccionadas.');
      }
      const opciones = new Set(inciso.opciones.map((opcion) => opcion.nro_opcion));
      if (
        !Array.isArray(valor.seleccionadas) ||
        valor.seleccionadas.some(
          (opcion) => !Number.isInteger(opcion) || !opciones.has(opcion),
        ) ||
        (inciso.tipo_respuesta !== 'opcion_multiple' &&
          valor.seleccionadas.length > 1)
      ) {
        throw new BadRequestException('La selección contiene una opción no disponible.');
      }
      item.seleccionadas = [...new Set(valor.seleccionadas as number[])];
    }

    if (valor.numero !== undefined) {
      if (
        inciso.tipo_respuesta !== 'numerica' ||
        valor.numero !== null &&
        (typeof valor.numero !== 'number' || !Number.isFinite(valor.numero))
      ) {
        throw new BadRequestException('La respuesta numérica no es válida.');
      }
      item.numero = valor.numero as number | null;
    }

    limpia[letra] = item;
  }

  return limpia;
}

@Injectable()
export class RendicionPresencialService {
  private readonly logger = new Logger(RendicionPresencialService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
    private readonly almacenFotos: AlmacenImagenesRespuesta,
    @Inject(RECURSOS_CONFIG) private readonly recursosConfig: RecursosConfig,
    @Inject(AI_CORRECCION_PROVIDER) private readonly ia: AiProvider,
  ) {}

  async obtener(estudianteId: number, evaluacionId: number) {
    const evaluacion =
      await this.acceso.evaluacionPresencialVisibleParaEstudiante(
        estudianteId,
        evaluacionId,
      );
    const equipo = await this.acceso.equipoDelEstudiante(
      evaluacionId,
      estudianteId,
    );
    if (!equipo) throw new NotFoundException('El estudiante no tiene equipo asignado.');

    this.validarVentanaConfigurada(evaluacion);
    const ahora = new Date();
    if (ahora >= evaluacion.disponible_hasta!) {
      await this.cerrarVencida(evaluacionId, ahora);
    }

    const asignaciones =
      ahora < evaluacion.disponible_desde!
        ? []
        : await this.dataSource
            .getRepository(AsignacionPreguntaGrupal)
            .find({
              where: [
                {
                  evaluacion_grupal_id: evaluacionId,
                  equipo_grupal_id: equipo.equipo_grupal_id,
                  estudiante_id: IsNull(),
                },
                {
                  evaluacion_grupal_id: evaluacionId,
                  equipo_grupal_id: equipo.equipo_grupal_id,
                  estudiante_id: estudianteId,
                },
              ],
              order: { orden: 'ASC' },
            });

    const snapshots = await this.dataSource.getRepository(SnapshotPreguntaGrupal).find({
      where: { snapshot_id: In(asignaciones.map((a) => a.snapshot_id)) },
    });
    const porSnapshot = new Map(snapshots.map((s) => [s.snapshot_id, s]));
    const respuestas = await this.dataSource
      .getRepository(RespuestaPresencialGrupal)
      .find({
        where: { asignacion_id: In(asignaciones.map((a) => a.asignacion_id)) },
      });
    const porAsignacion = new Map(respuestas.map((r) => [r.asignacion_id, r]));
    const fotos = respuestas.length
      ? await this.dataSource.getRepository(RespuestaImagenPresencialGrupal).find({
          where: { respuesta_id: In(respuestas.map((r) => r.respuesta_id)) },
          order: { creada_en: 'ASC' },
        })
      : [];
    const fotosPorRespuesta = new Map<number, RespuestaImagenPresencialGrupal[]>();
    for (const foto of fotos) {
      fotosPorRespuesta.set(foto.respuesta_id, [
        ...(fotosPorRespuesta.get(foto.respuesta_id) ?? []),
        foto,
      ]);
    }
    const alcances = new Set<AlcanceRendicionPresencial>(
      evaluacion.distribucion === 'mixta'
        ? ['compartida', 'individual']
        : evaluacion.distribucion
          ? [evaluacion.distribucion]
          : [],
    );
    const rendiciones = await this.dataSource.getRepository(RendicionPresencialGrupal).find({
      where: [
        {
          evaluacion_grupal_id: evaluacionId,
          equipo_grupal_id: equipo.equipo_grupal_id,
          alcance: 'compartida',
          estudiante_id: IsNull(),
        },
        {
          evaluacion_grupal_id: evaluacionId,
          equipo_grupal_id: equipo.equipo_grupal_id,
          alcance: 'individual',
          estudiante_id: estudianteId,
        },
      ],
    });
    const porAlcance = new Map(rendiciones.map((r) => [r.alcance, r]));
    const puntajeCompartido = this.puntajeAlcance(
      asignaciones.filter((asignacion) => asignacion.estudiante_id === null),
      porAsignacion,
    );
    const puntajeIndividual = this.puntajeAlcance(
      asignaciones.filter((asignacion) => asignacion.estudiante_id === estudianteId),
      porAsignacion,
    );

    return {
      evaluacion: {
        id: evaluacion.evaluacion_grupal_id,
        titulo: evaluacion.titulo,
        descripcion: evaluacion.descripcion,
        modalidad: 'presencial',
        distribucion: evaluacion.distribucion,
        disponible_desde: evaluacion.disponible_desde,
        disponible_hasta: evaluacion.disponible_hasta,
        ponderacion_grupal: evaluacion.ponderacion_grupal,
        calificaciones_publicadas:
          evaluacion.calificaciones_publicadas_en !== null,
      },
      equipo: { id: equipo.equipo_grupal_id, nombre: equipo.nombre },
      server_now: ahora.toISOString(),
      estado_ventana: estadoVentana(evaluacion),
      rendiciones: {
        compartida: alcances.has('compartida')
          ? porAlcance.get('compartida')?.estado ?? 'en_curso'
          : null,
        individual: alcances.has('individual')
          ? porAlcance.get('individual')?.estado ?? 'en_curso'
          : null,
      },
      calificacion: evaluacion.calificaciones_publicadas_en
        ? {
            nota_compartida: puntajeCompartido.porcentaje,
            nota_individual: puntajeIndividual.porcentaje,
            nota_final: this.notaFinalPresencial(
              evaluacion.distribucion,
              evaluacion.ponderacion_grupal,
              puntajeCompartido.porcentaje,
              puntajeIndividual.porcentaje,
            ),
          }
        : null,
      preguntas: asignaciones.map((asignacion) => {
        const snapshot = porSnapshot.get(asignacion.snapshot_id);
        const respuesta = porAsignacion.get(asignacion.asignacion_id);
        return {
          asignacion_id: asignacion.asignacion_id,
          alcance: asignacion.estudiante_id === null ? 'compartida' : 'individual',
          orden: asignacion.orden,
          puntaje_max: Number(asignacion.puntaje),
          pregunta: sanitizarSnapshotEstudiante(snapshot?.contenido ?? {}),
          respuesta: respuesta
            ? {
                contenido: respuesta.contenido,
                version: respuesta.version,
                actualizado_en: respuesta.actualizada_en,
                fotos: (fotosPorRespuesta.get(respuesta.respuesta_id) ?? []).map(
                  (foto) => ({
                    imagen_id: foto.imagen_id,
                    letra: foto.letra,
                    mime_type: foto.mime_type,
                    bytes: foto.bytes,
                    creada_en: foto.creada_en,
                  }),
                ),
                ...(evaluacion.calificaciones_publicadas_en
                  ? {
                      puntaje_obtenido: respuesta.puntaje_obtenido,
                      retroalimentacion: respuesta.retroalimentacion,
                    }
                  : {}),
              }
              : { contenido: {}, version: 0, actualizado_en: null, fotos: [] },
        };
      }),
    };
  }

  async subirFoto(
    estudianteId: number,
    evaluacionId: number,
    asignacionId: number,
    letra: string,
    archivo: ArchivoSubido | undefined,
  ) {
    const imagen = validarImagen(archivo?.buffer, this.recursosConfig.maxBytesImagen);
    const clave = claveParaFotoProcedimiento(estudianteId, imagen.extension);
    let archivoGuardado = false;

    try {
      return await this.dataSource.transaction(async (manager) => {
        const ahora = new Date();
        await this.exigirEvaluacionActiva(manager, estudianteId, evaluacionId, ahora);
        const equipo = await this.exigirEquipo(manager, evaluacionId, estudianteId);
        const asignacion = await manager
          .getRepository(AsignacionPreguntaGrupal)
          .createQueryBuilder('a')
          .where('a.asignacion_id = :asignacionId', { asignacionId })
          .andWhere('a.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
          .andWhere('a.equipo_grupal_id = :equipoId', {
              equipoId: equipo.equipo_grupal_id,
          })
          .andWhere('(a.estudiante_id IS NULL OR a.estudiante_id = :estudianteId)', {
              estudianteId,
          })
          .setLock('pessimistic_write')
          .getOne();
        if (!asignacion) {
          throw new NotFoundException('La pregunta no está asignada a este estudiante.');
        }
        const alcance: AlcanceRendicionPresencial =
          asignacion.estudiante_id === null ? 'compartida' : 'individual';
        const rendicion = await this.buscarRendicion(
          manager,
          evaluacionId,
          equipo.equipo_grupal_id,
          estudianteId,
          alcance,
          true,
        );
        if (!rendicion || rendicion.estado !== 'en_curso') {
          throw new ConflictException('Esta rendición ya fue entregada o cerrada.');
        }

        const snapshot = await manager.getRepository(SnapshotPreguntaGrupal).findOne({
          where: {
              snapshot_id: asignacion.snapshot_id,
              evaluacion_grupal_id: evaluacionId,
          },
        });
        const incisos = Array.isArray(snapshot?.contenido.incisos)
          ? snapshot.contenido.incisos.filter(objetoPlano)
          : [];
        if (
          snapshot?.contenido.requiere_procedimiento !== true ||
          !incisos.some((inciso) => inciso.letra === letra)
        ) {
          throw new BadRequestException('Este inciso no permite fotos de procedimiento.');
        }

        const repoRespuesta = manager.getRepository(RespuestaPresencialGrupal);
        let respuesta = await repoRespuesta.findOne({
          where: { asignacion_id: asignacionId },
          lock: { mode: 'pessimistic_write' },
        });
        if (!respuesta) {
          respuesta = await repoRespuesta.save(
              repoRespuesta.create({
                asignacion_id: asignacionId,
                contenido: {},
                version: 1,
                actualizada_por_id: estudianteId,
              }),
          );
        }
        const repoFotos = manager.getRepository(RespuestaImagenPresencialGrupal);
        const existentes = await repoFotos.count({
          where: { respuesta_id: respuesta.respuesta_id, letra },
        });
        if (existentes >= MAX_FOTOS_POR_INCISO) {
          throw new ConflictException(
              `Puedes adjuntar hasta ${MAX_FOTOS_POR_INCISO} fotos por inciso.`,
          );
        }

        try {
          await this.almacenFotos.guardar(clave, (archivo as ArchivoSubido).buffer);
          archivoGuardado = true;
        } catch (error) {
          if (error instanceof ErrorAlmacenRespuestas) {
              throw new InternalServerErrorException('No se pudo guardar la foto.');
          }
          throw error;
        }

        const fila = await repoFotos.save(
          repoFotos.create({
              imagen_id: randomUUID(),
              respuesta_id: respuesta.respuesta_id,
              letra,
              clave,
              mime_type: imagen.mime,
              bytes: (archivo as ArchivoSubido).buffer.length,
          }),
        );
        await repoRespuesta.update(
          { respuesta_id: respuesta.respuesta_id },
          {
              version: respuesta.version + 1,
              actualizada_por_id: estudianteId,
              puntaje_obtenido: null,
              detalle_puntaje: null,
              retroalimentacion: null,
              estado_correccion: 'pendiente',
              ia_propuesta: null,
          },
        );
        return {
          imagen_id: fila.imagen_id,
          letra: fila.letra,
          mime_type: fila.mime_type,
          bytes: fila.bytes,
          version: respuesta.version + 1,
        };
      });
    } catch (error) {
      if (archivoGuardado) {
        try {
          await this.almacenFotos.eliminar(clave);
        } catch (cleanupError) {
          const motivo =
              cleanupError instanceof Error ? cleanupError.message : 'Error desconocido';
          this.logger.error(`No se pudo limpiar una foto huérfana de respuesta. ${motivo}`);
        }
      }
      throw error;
    }
  }

  async eliminarFoto(
    estudianteId: number,
    evaluacionId: number,
    asignacionId: number,
    imagenId: string,
  ): Promise<void> {
    const fila = await this.dataSource.transaction(async (manager) => {
      const ahora = new Date();
      await this.exigirEvaluacionActiva(manager, estudianteId, evaluacionId, ahora);
      const equipo = await this.exigirEquipo(manager, evaluacionId, estudianteId);
      const asignacion = await this.buscarAsignacionEstudiante(
        manager,
        estudianteId,
        evaluacionId,
        equipo.equipo_grupal_id,
        asignacionId,
        true,
      );
      const alcance: AlcanceRendicionPresencial =
        asignacion.estudiante_id === null ? 'compartida' : 'individual';
      const rendicion = await this.buscarRendicion(
        manager,
        evaluacionId,
        equipo.equipo_grupal_id,
        estudianteId,
        alcance,
        true,
      );
      if (!rendicion || rendicion.estado !== 'en_curso') {
        throw new ConflictException('Esta rendición ya fue entregada o cerrada.');
      }

      const respuesta = await manager.getRepository(RespuestaPresencialGrupal).findOne({
        where: { asignacion_id: asignacionId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!respuesta) throw new NotFoundException('La foto no existe.');
      const foto = await manager
        .getRepository(RespuestaImagenPresencialGrupal)
        .findOne({
          where: { imagen_id: imagenId, respuesta_id: respuesta.respuesta_id },
        });
      if (!foto) throw new NotFoundException('La foto no existe.');

      await manager
        .getRepository(RespuestaImagenPresencialGrupal)
        .delete({ imagen_id: imagenId });
      await manager.getRepository(RespuestaPresencialGrupal).update(
        { respuesta_id: respuesta.respuesta_id },
        {
          version: respuesta.version + 1,
          actualizada_por_id: estudianteId,
          puntaje_obtenido: null,
          detalle_puntaje: null,
          retroalimentacion: null,
          estado_correccion: 'pendiente',
          ia_propuesta: null,
        },
      );
      return foto;
    });

    try {
      await this.almacenFotos.eliminar(fila.clave);
    } catch (error) {
      this.logger.error(
        `No se pudo borrar el archivo de una foto de respuesta (${error instanceof Error ? error.message : 'Error desconocido'}).`,
      );
      throw new InternalServerErrorException(
        'La referencia a la foto se eliminó, pero el archivo no pudo borrarse.',
      );
    }
  }

  async obtenerArchivoFoto(
    estudianteId: number,
    evaluacionId: number,
    asignacionId: number,
    imagenId: string,
  ): Promise<{ contenido: Buffer; mime: string }> {
    await this.acceso.evaluacionPresencialVisibleParaEstudiante(
      estudianteId,
      evaluacionId,
    );
    const equipo = await this.exigirEquipo(
      this.dataSource.manager,
      evaluacionId,
      estudianteId,
    );
    const asignacion = await this.buscarAsignacionEstudiante(
      this.dataSource.manager,
      estudianteId,
      evaluacionId,
      equipo.equipo_grupal_id,
      asignacionId,
      false,
    );
    const respuesta = await this.dataSource.getRepository(RespuestaPresencialGrupal).findOne({
      where: { asignacion_id: asignacion.asignacion_id },
    });
    if (!respuesta) throw new NotFoundException('La foto no existe.');
    const foto = await this.dataSource.getRepository(RespuestaImagenPresencialGrupal).findOne({
      where: { imagen_id: imagenId, respuesta_id: respuesta.respuesta_id },
    });
    if (!foto) throw new NotFoundException('La foto no existe.');
    try {
      return {
        contenido: await this.almacenFotos.leer(foto.clave),
        mime: foto.mime_type,
      };
    } catch (error) {
      if (error instanceof ErrorAlmacenRespuestas) {
        throw new NotFoundException('La foto no está disponible.');
      }
      throw error;
    }
  }

  async obtenerFotoDocente(
    docenteId: number,
    evaluacionId: number,
    respuestaId: number,
    imagenId: string,
  ): Promise<{ contenido: Buffer; mime: string }> {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    const respuesta = await this.dataSource.getRepository(RespuestaPresencialGrupal).findOne({
      where: { respuesta_id: respuestaId },
    });
    if (!respuesta) throw new NotFoundException('La foto no existe.');
    const asignacion = await this.dataSource.getRepository(AsignacionPreguntaGrupal).findOne({
      where: {
        asignacion_id: respuesta.asignacion_id,
        evaluacion_grupal_id: evaluacionId,
      },
    });
    if (!asignacion) throw new NotFoundException('La foto no existe.');
    const foto = await this.dataSource.getRepository(RespuestaImagenPresencialGrupal).findOne({
      where: { imagen_id: imagenId, respuesta_id: respuestaId },
    });
    if (!foto) throw new NotFoundException('La foto no existe.');
    try {
      return {
        contenido: await this.almacenFotos.leer(foto.clave),
        mime: foto.mime_type,
      };
    } catch (error) {
      if (error instanceof ErrorAlmacenRespuestas) {
        throw new NotFoundException('La foto no está disponible.');
      }
      throw error;
    }
  }

  async guardarRespuesta(
    estudianteId: number,
    evaluacionId: number,
    asignacionId: number,
    dto: GuardarRespuestaPresencialDto,
  ) {
    const ahora = new Date();

    return this.dataSource.transaction(async (manager) => {
      await this.exigirEvaluacionActiva(
        manager,
        estudianteId,
        evaluacionId,
        ahora,
      );
      const equipo = await this.exigirEquipo(manager, evaluacionId, estudianteId);
      const asignacion = await manager
        .getRepository(AsignacionPreguntaGrupal)
        .createQueryBuilder('a')
        .where('a.asignacion_id = :asignacionId', { asignacionId })
        .andWhere('a.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
        .andWhere('a.equipo_grupal_id = :equipoId', {
          equipoId: equipo.equipo_grupal_id,
        })
        .andWhere('(a.estudiante_id IS NULL OR a.estudiante_id = :estudianteId)', {
          estudianteId,
        })
        .setLock('pessimistic_write')
        .getOne();
      if (!asignacion) {
        throw new NotFoundException('La pregunta no está asignada a este estudiante.');
      }

      const alcance: AlcanceRendicionPresencial =
        asignacion.estudiante_id === null ? 'compartida' : 'individual';
      const rendicion = await manager.getRepository(RendicionPresencialGrupal).findOne({
        where:
          alcance === 'compartida'
            ? {
                evaluacion_grupal_id: evaluacionId,
                equipo_grupal_id: equipo.equipo_grupal_id,
                alcance,
                estudiante_id: IsNull(),
              }
            : {
                evaluacion_grupal_id: evaluacionId,
                equipo_grupal_id: equipo.equipo_grupal_id,
                alcance,
                estudiante_id: estudianteId,
              },
        lock: { mode: 'pessimistic_write' },
      });
      if (!rendicion || rendicion.estado !== 'en_curso') {
        throw new ConflictException('Esta rendición ya fue entregada o cerrada.');
      }

      const snapshot = await manager.getRepository(SnapshotPreguntaGrupal).findOne({
        where: {
          snapshot_id: asignacion.snapshot_id,
          evaluacion_grupal_id: evaluacionId,
        },
      });
      if (!snapshot) throw new NotFoundException('La pregunta asignada no existe.');

      const incisos = Array.isArray(snapshot.contenido.incisos)
        ? (snapshot.contenido.incisos.filter(objetoPlano) as unknown as IncisoSnapshot[])
        : [];
      const contenido = validarContenidoRespuesta(dto.contenido, incisos);
      const repo = manager.getRepository(RespuestaPresencialGrupal);
      const actual = await repo.findOne({
        where: { asignacion_id: asignacionId },
        lock: { mode: 'pessimistic_write' },
      });
      if ((actual?.version ?? 0) !== dto.version) {
        throw new ConflictException({
          codigo: 'VERSION_RESPUESTA_DESACTUALIZADA',
          motivo: 'La respuesta cambió desde la última carga. Recarga antes de guardar.',
          version_actual: actual?.version ?? 0,
          contenido_actual: actual?.contenido ?? {},
        });
      }

      if (actual && isDeepStrictEqual(actual.contenido, contenido)) {
        return {
          asignacion_id: asignacionId,
          version: actual.version,
          actualizado_en: actual.actualizada_en,
        };
      }

      const fila = repo.create({
        ...actual,
        asignacion_id: asignacionId,
        contenido,
        version: (actual?.version ?? 0) + 1,
        actualizada_por_id: estudianteId,
        puntaje_obtenido: null,
        detalle_puntaje: null,
        retroalimentacion: null,
        estado_correccion: 'pendiente',
        ia_propuesta: null,
      });
      const guardada = await repo.save(fila);

      return {
        asignacion_id: asignacionId,
        version: guardada.version,
        actualizado_en: guardada.actualizada_en,
      };
    });
  }

  async entregar(estudianteId: number, evaluacionId: number, dto: EntregarPresencialDto) {
    const evaluacion =
      await this.acceso.evaluacionPresencialVisibleParaEstudiante(
        estudianteId,
        evaluacionId,
      );
    this.validarVentanaConfigurada(evaluacion);
    const ahora = new Date();
    if (ahora < evaluacion.disponible_desde!) {
      throw new ConflictException('El examen todavía no está disponible.');
    }
    if (ahora >= evaluacion.disponible_hasta!) {
      await this.cerrarVencida(evaluacionId, ahora);
      return this.obtener(estudianteId, evaluacionId);
    }

    return this.dataSource.transaction(async (manager) => {
      const equipo = await this.exigirEquipo(manager, evaluacionId, estudianteId);
      const alcance: AlcanceRendicionPresencial = dto.alcance;
      const alcanceQuery = alcance === 'compartida' ? IsNull() : estudianteId;
      const rendicion = await manager.getRepository(RendicionPresencialGrupal).findOne({
        where: {
          evaluacion_grupal_id: evaluacionId,
          equipo_grupal_id: equipo.equipo_grupal_id,
          alcance,
          estudiante_id: alcanceQuery,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!rendicion) throw new NotFoundException('No hay preguntas de este tipo asignadas.');
      if (rendicion.estado !== 'en_curso') return { estado: rendicion.estado };

      const asignaciones = await manager.getRepository(AsignacionPreguntaGrupal).find({
        where: {
          evaluacion_grupal_id: evaluacionId,
          equipo_grupal_id: equipo.equipo_grupal_id,
          estudiante_id: alcanceQuery,
        },
      });
      const repoRespuestas = manager.getRepository(RespuestaPresencialGrupal);
      const existentes = await repoRespuestas.find({
        where: { asignacion_id: In(asignaciones.map((a) => a.asignacion_id)) },
      });
      const idsExistentes = new Set(existentes.map((r) => r.asignacion_id));
      const faltantes = asignaciones.filter((a) => !idsExistentes.has(a.asignacion_id));
      if (faltantes.length > 0) {
        await repoRespuestas.insert(
          faltantes.map((asignacion) => ({
            asignacion_id: asignacion.asignacion_id,
            contenido: {},
            version: 1,
            actualizada_por_id: null,
            puntaje_obtenido: '0.00',
            estado_correccion: 'automatica',
          })),
        );
      }
      await this.corregirAsignaciones(manager, evaluacion.docente_id, asignaciones);
      await manager.getRepository(RendicionPresencialGrupal).update(
        { rendicion_id: rendicion.rendicion_id, estado: 'en_curso' },
        { estado: 'entregada', entregada_en: ahora },
      );

      return { estado: 'entregada', entregada_en: ahora };
    });
  }

  async seguimientoDocente(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    const [equipos, asignaciones] = await Promise.all([
      this.dataSource.getRepository(EquipoIntegrante).find({
        where: { evaluacion_grupal_id: evaluacionId },
        relations: { equipo: true, estudiante: true },
      }),
      this.dataSource.getRepository(AsignacionPreguntaGrupal).find({
        where: { evaluacion_grupal_id: evaluacionId },
        order: { equipo_grupal_id: 'ASC', orden: 'ASC' },
      }),
    ]);
    const idsAsignacion = asignaciones.map((a) => a.asignacion_id);
    const respuestas = idsAsignacion.length
      ? await this.dataSource.getRepository(RespuestaPresencialGrupal).find({
          where: { asignacion_id: In(idsAsignacion) },
        })
      : [];
    const respuestaPorAsignacion = new Map(
      respuestas.map((respuesta) => [respuesta.asignacion_id, respuesta]),
    );
    const snapshots = asignaciones.length
      ? await this.dataSource.getRepository(SnapshotPreguntaGrupal).find({
          where: { snapshot_id: In(asignaciones.map((a) => a.snapshot_id)) },
        })
      : [];
    const snapshotPorId = new Map(snapshots.map((snapshot) => [snapshot.snapshot_id, snapshot]));
    const fotos = respuestas.length
      ? await this.dataSource.getRepository(RespuestaImagenPresencialGrupal).find({
          where: { respuesta_id: In(respuestas.map((r) => r.respuesta_id)) },
          order: { creada_en: 'ASC' },
        })
      : [];
    const fotosPorRespuesta = new Map<number, RespuestaImagenPresencialGrupal[]>();
    for (const foto of fotos) {
      fotosPorRespuesta.set(foto.respuesta_id, [
        ...(fotosPorRespuesta.get(foto.respuesta_id) ?? []),
        foto,
      ]);
    }

    return {
      evaluacion: {
        id: evaluacionId,
        titulo: evaluacion.titulo,
        distribucion: evaluacion.distribucion,
        ponderacion_grupal: evaluacion.ponderacion_grupal,
        calificaciones_publicadas_en: evaluacion.calificaciones_publicadas_en,
      },
      equipos: [...new Set(asignaciones.map((a) => a.equipo_grupal_id))].map((equipoId) => ({
        equipo_id: equipoId,
        nombre: equipos.find((i) => i.equipo_grupal_id === equipoId)?.equipo?.nombre ?? `Equipo ${equipoId}`,
        integrantes: equipos
          .filter((i) => i.equipo_grupal_id === equipoId)
          .map((i) => ({
            estudiante_id: i.estudiante_id,
            nombre: i.estudiante?.nombre_completo ?? '',
          })),
        preguntas: asignaciones
          .filter((a) => a.equipo_grupal_id === equipoId)
          .map((asignacion) => {
            const respuesta = respuestaPorAsignacion.get(asignacion.asignacion_id);
            return {
              asignacion_id: asignacion.asignacion_id,
              alcance: asignacion.estudiante_id === null ? 'compartida' : 'individual',
              estudiante_id: asignacion.estudiante_id,
              estudiante: asignacion.estudiante_id === null
                ? null
                : equipos.find((i) => i.estudiante_id === asignacion.estudiante_id)?.estudiante?.nombre_completo ?? null,
              puntaje_max: Number(asignacion.puntaje),
              pregunta: snapshotPorId.get(asignacion.snapshot_id)?.contenido ?? {},
              respuesta: respuesta
                ? {
                    respuesta_id: respuesta.respuesta_id,
                    contenido: respuesta.contenido,
                    version: respuesta.version,
                    puntaje_obtenido: respuesta.puntaje_obtenido,
                    detalle_puntaje: respuesta.detalle_puntaje,
                    retroalimentacion: respuesta.retroalimentacion,
                    estado_correccion: respuesta.estado_correccion,
                    ia_propuesta: respuesta.ia_propuesta,
                    actualizada_en: respuesta.actualizada_en,
                    fotos: (fotosPorRespuesta.get(respuesta.respuesta_id) ?? []).map((foto) => ({
                      imagen_id: foto.imagen_id,
                      letra: foto.letra,
                      mime_type: foto.mime_type,
                      bytes: foto.bytes,
                      creada_en: foto.creada_en,
                    })),
                  }
                : null,
            };
          }),
      })),
    };
  }

  async tablaCalificacionesPresencial(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    const estudiantes = await this.acceso.estudiantesDelParalelo(evaluacion.paralelo_id);
    const [integrantes, equipos, asignaciones] = await Promise.all([
      this.dataSource.getRepository(EquipoIntegrante).find({
        where: { evaluacion_grupal_id: evaluacionId },
      }),
      this.dataSource.getRepository(EquipoIntegrante).find({
        where: { evaluacion_grupal_id: evaluacionId },
        relations: { equipo: true },
      }),
      this.dataSource.getRepository(AsignacionPreguntaGrupal).find({
        where: { evaluacion_grupal_id: evaluacionId },
      }),
    ]);
    const respuestas = asignaciones.length
      ? await this.dataSource.getRepository(RespuestaPresencialGrupal).find({
          where: { asignacion_id: In(asignaciones.map((a) => a.asignacion_id)) },
        })
      : [];
    const respuestaPorAsignacion = new Map(
      respuestas.map((respuesta) => [respuesta.asignacion_id, respuesta]),
    );
    const equipoPorEstudiante = new Map(integrantes.map((i) => [i.estudiante_id, i.equipo_grupal_id]));
    const nombreEquipo = new Map(equipos.map((i) => [i.equipo_grupal_id, i.equipo.nombre]));
    const filas = estudiantes.map((estudiante) => {
      const equipoId = equipoPorEstudiante.get(estudiante.estudiante_id) ?? null;
      const compartida = this.puntajeAlcance(
        asignaciones.filter((a) => a.equipo_grupal_id === equipoId && a.estudiante_id === null),
        respuestaPorAsignacion,
      );
      const individual = this.puntajeAlcance(
        asignaciones.filter((a) => a.equipo_grupal_id === equipoId && a.estudiante_id === estudiante.estudiante_id),
        respuestaPorAsignacion,
      );
      const distribucion = evaluacion.distribucion;
      const final = this.notaFinalPresencial(
        distribucion,
        evaluacion.ponderacion_grupal,
        compartida.porcentaje,
        individual.porcentaje,
      );
      return {
        estudiante_id: estudiante.estudiante_id,
        nombre_completo: estudiante.nombre_completo,
        equipo_id: equipoId,
        equipo: equipoId === null ? null : nombreEquipo.get(equipoId) ?? null,
        nota_compartida: compartida.porcentaje,
        puntaje_compartido: compartida.puntaje,
        maximo_compartido: compartida.maximo,
        nota_individual: individual.porcentaje,
        puntaje_individual: individual.puntaje,
        maximo_individual: individual.maximo,
        nota_final: final,
      };
    });
    const pendientesIa = respuestas.filter((respuesta) =>
      ['ia_pendiente', 'ia_procesando', 'ia_lista'].includes(respuesta.estado_correccion),
    ).length;
    return {
      evaluacion: {
        id: evaluacionId,
        titulo: evaluacion.titulo,
        formato: 'presencial',
        distribucion: evaluacion.distribucion,
        ponderacion_grupal: evaluacion.ponderacion_grupal,
        calificaciones_publicadas_en: evaluacion.calificaciones_publicadas_en,
      },
      filas,
      resumen: {
        total: filas.length,
        pendientes: filas.filter((fila) => fila.nota_final === null).length,
        pendientes_ia: pendientesIa,
      },
    };
  }

  async publicarCalificacionesPresencial(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    if (evaluacion.estado !== 'publicada') {
      throw new ConflictException('Publica primero el examen.');
    }
    const tabla = await this.tablaCalificacionesPresencial(docenteId, evaluacionId);
    if (tabla.resumen.pendientes_ia > 0) {
      throw new ConflictException({
        message: 'No se pueden publicar calificaciones mientras haya revisiones de IA pendientes.',
        pendientes_ia: tabla.resumen.pendientes_ia,
      });
    }
    if (tabla.resumen.pendientes > 0) {
      throw new ConflictException({
        message: 'No se pueden publicar calificaciones mientras falten notas finales.',
        pendientes: tabla.resumen.pendientes,
      });
    }
    await this.dataSource.getRepository(EvaluacionGrupal).update(
      { evaluacion_grupal_id: evaluacionId, docente_id: docenteId },
      { calificaciones_publicadas_en: new Date() },
    );
    return this.tablaCalificacionesPresencial(docenteId, evaluacionId);
  }

  async ocultarCalificacionesPresencial(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    await this.dataSource.getRepository(EvaluacionGrupal).update(
      { evaluacion_grupal_id: evaluacionId, docente_id: docenteId },
      { calificaciones_publicadas_en: null },
    );
    return this.tablaCalificacionesPresencial(docenteId, evaluacionId);
  }

  async calificarRespuestaDocente(
    docenteId: number,
    evaluacionId: number,
    respuestaId: number,
    dto: CalificarRespuestaPresencialDto,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    await this.dataSource.transaction(async (manager) => {
      const respuesta = await manager.getRepository(RespuestaPresencialGrupal).findOne({
        where: { respuesta_id: respuestaId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!respuesta) throw new NotFoundException('La respuesta no existe.');
      const asignacion = await manager.getRepository(AsignacionPreguntaGrupal).findOne({
        where: { asignacion_id: respuesta.asignacion_id, evaluacion_grupal_id: evaluacionId },
      });
      if (!asignacion) throw new NotFoundException('La respuesta no existe.');
      const rendicion = await this.buscarRendicion(
        manager,
        evaluacionId,
        asignacion.equipo_grupal_id,
        asignacion.estudiante_id ?? 0,
        asignacion.estudiante_id === null ? 'compartida' : 'individual',
        true,
      );
      if (!rendicion || !['entregada', 'cerrada'].includes(rendicion.estado)) {
        throw new ConflictException('La rendición debe estar entregada o cerrada antes de calificar.');
      }
      if (dto.version !== respuesta.version) {
        throw new ConflictException('La respuesta cambió desde que se cargó. Recarga antes de calificar.');
      }
      if (dto.puntaje > Number(asignacion.puntaje)) {
        throw new BadRequestException('El puntaje no puede superar el máximo de la pregunta.');
      }
      await manager.getRepository(RespuestaPresencialGrupal).update(
        { respuesta_id: respuestaId },
        {
          version: respuesta.version + 1,
          puntaje_obtenido: formatearPuntaje(dto.puntaje),
          retroalimentacion: dto.retroalimentacion?.trim() || null,
          estado_correccion: 'manual',
          ia_propuesta: null,
        },
      );
    });
    return this.seguimientoDocente(docenteId, evaluacionId);
  }

  async solicitarCorreccionIaPresencial(
    docenteId: number,
    evaluacionId: number,
    respuestaId: number,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    return this.dataSource.transaction(async (manager) => {
      const respuesta = await manager.getRepository(RespuestaPresencialGrupal).findOne({
        where: { respuesta_id: respuestaId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!respuesta) throw new NotFoundException('La respuesta no existe.');
      const asignacion = await manager.getRepository(AsignacionPreguntaGrupal).findOne({
        where: { asignacion_id: respuesta.asignacion_id, evaluacion_grupal_id: evaluacionId },
      });
      if (!asignacion) throw new NotFoundException('La respuesta no existe.');
      if (!['entregada', 'cerrada'].includes(
        (await this.buscarRendicion(
          manager,
          evaluacionId,
          asignacion.equipo_grupal_id,
          asignacion.estudiante_id ?? 0,
          asignacion.estudiante_id === null ? 'compartida' : 'individual',
          false,
        ))?.estado ?? '',
      )) {
        throw new ConflictException('La rendición debe estar entregada o cerrada antes de solicitar IA.');
      }
      if (['ia_pendiente', 'ia_procesando', 'ia_lista'].includes(respuesta.estado_correccion)) {
        throw new ConflictException('La respuesta ya tiene una corrección IA pendiente o lista.');
      }
      if (Object.keys(respuesta.contenido ?? {}).length === 0) {
        const tieneFoto = await manager.getRepository(RespuestaImagenPresencialGrupal)
          .existsBy({ respuesta_id: respuestaId });
        if (!tieneFoto) throw new ConflictException('No hay respuesta o fotografía para revisar con IA.');
      }
      await manager.getRepository(RespuestaPresencialGrupal).update(
        { respuesta_id: respuestaId },
        { estado_correccion: 'ia_pendiente', ia_propuesta: null, puntaje_obtenido: null },
      );
      return { respuesta_id: respuestaId, estado_correccion: 'ia_pendiente' };
    });
  }

  async editarPropuestaIaPresencial(
    docenteId: number,
    evaluacionId: number,
    respuestaId: number,
    dto: RevisarPropuestaPresencialDto,
  ) {
    return this.actualizarPropuestaIaPresencial(
      docenteId,
      evaluacionId,
      respuestaId,
      dto,
      false,
    );
  }

  async aceptarPropuestaIaPresencial(
    docenteId: number,
    evaluacionId: number,
    respuestaId: number,
    dto: RevisarPropuestaPresencialDto,
  ) {
    return this.actualizarPropuestaIaPresencial(
      docenteId,
      evaluacionId,
      respuestaId,
      dto,
      true,
    );
  }

  async descartarPropuestaIaPresencial(
    docenteId: number,
    evaluacionId: number,
    respuestaId: number,
    version: number,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    await this.dataSource.transaction(async (manager) => {
      const respuesta = await manager.getRepository(RespuestaPresencialGrupal).findOne({
        where: { respuesta_id: respuestaId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!respuesta) throw new NotFoundException('La respuesta no existe.');
      const asignacion = await manager.getRepository(AsignacionPreguntaGrupal).findOne({
        where: { asignacion_id: respuesta.asignacion_id, evaluacion_grupal_id: evaluacionId },
      });
      if (!asignacion) throw new NotFoundException('La respuesta no existe.');
      const propuesta = objetoPlano(respuesta.ia_propuesta) ? respuesta.ia_propuesta : null;
      if (!propuesta || propuesta.version !== version) {
        throw new ConflictException('La propuesta IA cambió desde que se cargó.');
      }
      if (!['lista', 'modificada'].includes(String(propuesta.estado))) {
        throw new ConflictException('La propuesta no se puede descartar en su estado actual.');
      }
      await manager.getRepository(RespuestaPresencialGrupal).update(
        { respuesta_id: respuestaId },
        {
          estado_correccion: 'revision',
          ia_propuesta: { ...propuesta, estado: 'descartada', version: version + 1 },
        },
      );
    });
    return this.seguimientoDocente(docenteId, evaluacionId);
  }

  async procesarCorreccionesIaPendientes(limite = 5): Promise<number> {
    const leaseExpirado = new Date(Date.now() - 5 * 60 * 1000);
    await this.dataSource.getRepository(RespuestaPresencialGrupal)
      .createQueryBuilder()
      .update()
      .set({ estado_correccion: 'ia_pendiente' })
      .where("estado_correccion = 'ia_procesando'")
      .andWhere('"actualizada_en" < :leaseExpirado', { leaseExpirado })
      .execute();
    let procesadas = 0;
    for (let indice = 0; indice < limite; indice += 1) {
      const respuestaId = await this.dataSource.transaction(async (manager) => {
        const respuesta = await manager.getRepository(RespuestaPresencialGrupal)
          .createQueryBuilder('r')
          .where("r.estado_correccion = 'ia_pendiente'")
          .orderBy('r.actualizada_en', 'ASC')
          .setLock('pessimistic_write')
          .setOnLocked('skip_locked')
          .getOne();
        if (!respuesta) return null;
        await manager.getRepository(RespuestaPresencialGrupal).update(
          { respuesta_id: respuesta.respuesta_id, estado_correccion: 'ia_pendiente' },
          { estado_correccion: 'ia_procesando' },
        );
        return respuesta.respuesta_id;
      });
      if (respuestaId === null) break;
      await this.ejecutarCorreccionIaPresencial(respuestaId);
      procesadas += 1;
    }
    return procesadas;
  }

  private async actualizarPropuestaIaPresencial(
    docenteId: number,
    evaluacionId: number,
    respuestaId: number,
    dto: RevisarPropuestaPresencialDto,
    aceptar: boolean,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirFormatoPresencial(evaluacion);
    await this.dataSource.transaction(async (manager) => {
      const respuesta = await manager.getRepository(RespuestaPresencialGrupal).findOne({
        where: { respuesta_id: respuestaId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!respuesta) throw new NotFoundException('La respuesta no existe.');
      const asignacion = await manager.getRepository(AsignacionPreguntaGrupal).findOne({
        where: { asignacion_id: respuesta.asignacion_id, evaluacion_grupal_id: evaluacionId },
      });
      if (!asignacion) throw new NotFoundException('La respuesta no existe.');
      const propuesta = objetoPlano(respuesta.ia_propuesta) ? respuesta.ia_propuesta : null;
      if (
        !propuesta ||
        !['lista', 'modificada'].includes(String(propuesta.estado)) ||
        propuesta.version !== dto.version
      ) {
        throw new ConflictException('La propuesta IA cambió o todavía no está lista.');
      }
      if (dto.puntaje > Number(asignacion.puntaje)) {
        throw new BadRequestException('El puntaje no puede superar el máximo de la pregunta.');
      }
      const siguientePropuesta = {
        ...propuesta,
        estado: aceptar ? 'aceptada' : 'modificada',
        version: dto.version + 1,
        puntaje_sugerido: formatearPuntaje(dto.puntaje),
        retroalimentacion: dto.retroalimentacion?.trim() || propuesta.retroalimentacion || null,
      };
      await manager.getRepository(RespuestaPresencialGrupal).save({
        ...respuesta,
        ...(aceptar
          ? {
              version: respuesta.version + 1,
              puntaje_obtenido: formatearPuntaje(dto.puntaje),
              detalle_puntaje: objetoPlano(propuesta.detalle_puntaje)
                ? propuesta.detalle_puntaje as Record<string, unknown>
                : respuesta.detalle_puntaje,
              retroalimentacion: dto.retroalimentacion?.trim() || null,
              estado_correccion: 'ia_aceptada' as const,
            }
          : { estado_correccion: 'ia_lista' as const }),
        ia_propuesta: siguientePropuesta,
      });
    });
    return this.seguimientoDocente(docenteId, evaluacionId);
  }

  private async ejecutarCorreccionIaPresencial(respuestaId: number): Promise<void> {
    const respuesta = await this.dataSource.getRepository(RespuestaPresencialGrupal).findOne({
      where: { respuesta_id: respuestaId, estado_correccion: 'ia_procesando' },
    });
    if (!respuesta) return;
    try {
      const asignacion = await this.dataSource.getRepository(AsignacionPreguntaGrupal).findOne({
        where: { asignacion_id: respuesta.asignacion_id },
      });
      if (!asignacion) throw new NotFoundException('La pregunta asignada no existe.');
      const snapshot = await this.dataSource.getRepository(SnapshotPreguntaGrupal).findOne({
        where: { snapshot_id: asignacion.snapshot_id },
      });
      if (!snapshot) throw new NotFoundException('La pregunta asignada no existe.');
      const incisos = this.leerIncisosSnapshot(snapshot.contenido.incisos);
      const detalles = objetoPlano(respuesta.detalle_puntaje) ? respuesta.detalle_puntaje : {};
      const fotos = await this.dataSource.getRepository(RespuestaImagenPresencialGrupal).find({
        where: { respuesta_id: respuestaId },
      });
      const fotosPorLetra = new Map<string, ImagenCorreccion[]>();
      for (const foto of fotos) {
        if (!this.esMimeImagenCorreccion(foto.mime_type)) continue;
        const imagenes = fotosPorLetra.get(foto.letra) ?? [];
        imagenes.push({
          mime: foto.mime_type,
          base64: (await this.almacenFotos.leer(foto.clave)).toString('base64'),
        });
        fotosPorLetra.set(foto.letra, imagenes);
      }

      const items: Record<string, unknown>[] = [];
      let totalSugerido = 0;
      for (const inciso of incisos) {
        const detalleValue = detalles[inciso.letra];
        const detalle: Record<string, unknown> = objetoPlano(detalleValue)
          ? detalleValue
          : {};
        const requiereIa = detalle.estado === 'revision' &&
          (inciso.tipo_respuesta === 'desarrollo' || fotosPorLetra.has(inciso.letra));
        if (!requiereIa) {
          totalSugerido += Number(detalle.puntaje_obtenido) || 0;
          continue;
        }
        if (!this.esTipoRespuesta(inciso.tipo_respuesta)) continue;
        const respuestaInciso: Record<string, unknown> = objetoPlano(respuesta.contenido[inciso.letra])
          ? respuesta.contenido[inciso.letra] as Record<string, unknown>
          : {};
        const texto = this.textoRespuesta(respuestaInciso);
        const maximo = Number(detalle.puntaje_max) || 0;
        const resultado = await this.ia.corregirRespuesta({
          enunciado: [
            typeof snapshot.contenido.enunciado === 'string' ? snapshot.contenido.enunciado : '',
            inciso.enunciado,
          ].filter(Boolean).join('\n'),
          tipo_respuesta: inciso.tipo_respuesta,
          respuesta_estudiante: texto,
          criterio: {
            ...(inciso.tipo_respuesta === 'numerica' &&
              Number.isFinite(Number(inciso.solucion?.valor_correcto))
              ? { valor_correcto: Number(inciso.solucion?.valor_correcto) }
              : {}),
            ...(inciso.tipo_respuesta === 'numerica' &&
              Number.isFinite(Number(inciso.solucion?.tolerancia))
              ? { tolerancia: Number(inciso.solucion?.tolerancia) }
              : {}),
            rubrica: inciso.solucion?.rubrica || 'Evalúa la respuesta y el procedimiento con base en el enunciado.',
          },
          puntaje_max: maximo,
          ...(fotosPorLetra.has(inciso.letra)
            ? { imagenes: fotosPorLetra.get(inciso.letra) }
            : {}),
        });
        if (!Number.isFinite(resultado.puntaje_sugerido)) {
          throw new BadRequestException('La IA no devolvió un puntaje numérico válido.');
        }
        const puntaje = Math.round(
          Math.min(maximo, Math.max(0, resultado.puntaje_sugerido)) * 100,
        ) / 100;
        validarResultadoCorreccionIa({
          puntaje_max: maximo,
          puntaje_sugerido: puntaje,
          confianza: resultado.confianza,
        });
        totalSugerido += puntaje;
        items.push({
          letra: inciso.letra,
          puntaje_sugerido: formatearPuntaje(puntaje),
          puntaje_max: formatearPuntaje(maximo),
          valoracion: resultado.valoracion,
          explicacion: resultado.explicacion,
          errores: resultado.errores,
          analisis_foto: resultado.analisis_foto ?? null,
          proveedor: resultado.proveedor,
          modelo: resultado.modelo,
        });
        detalles[inciso.letra] = {
          ...detalle,
          puntaje_obtenido: formatearPuntaje(puntaje),
          estado: 'revision',
        };
      }
      const propuesta = {
        estado: 'lista',
        version: 1,
        puntaje_sugerido: formatearPuntaje(Math.min(Number(asignacion.puntaje), totalSugerido)),
        retroalimentacion: items.map((item) => String(item.explicacion ?? '')).filter(Boolean).join('\n\n'),
        items,
        detalle_puntaje: detalles,
      };
      await this.dataSource.getRepository(RespuestaPresencialGrupal).update(
        { respuesta_id: respuestaId, estado_correccion: 'ia_procesando', version: respuesta.version },
        { ia_propuesta: propuesta, estado_correccion: 'ia_lista' },
      );
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'Error desconocido';
      this.logger.error(`Falló la corrección IA presencial de respuesta ${respuestaId}. ${mensaje}`);
      await this.dataSource.getRepository(RespuestaPresencialGrupal).update(
        { respuesta_id: respuestaId, estado_correccion: 'ia_procesando' },
        {
          estado_correccion: 'revision',
          ia_propuesta: { estado: 'error', version: 1, mensaje: 'No se pudo completar la revisión con IA.' },
        },
      );
    }
  }

  private textoRespuesta(respuesta: Record<string, unknown>): string {
    if (typeof respuesta.texto === 'string') return respuesta.texto;
    if (typeof respuesta.numero === 'number') return String(respuesta.numero);
    if (Array.isArray(respuesta.seleccionadas)) {
      return `Opciones seleccionadas: ${respuesta.seleccionadas.join(', ')}`;
    }
    return '';
  }

  private esTipoRespuesta(tipo: string): tipo is TipoRespuesta {
    return (TIPOS_RESPUESTA as readonly string[]).includes(tipo);
  }

  private esMimeImagenCorreccion(mime: string): mime is ImagenCorreccion['mime'] {
    return mime === 'image/png' || mime === 'image/jpeg' || mime === 'image/webp';
  }

  private exigirFormatoPresencial(evaluacion: EvaluacionGrupal): void {
    if (evaluacion.formato !== 'presencial') {
      throw new NotFoundException('El examen presencial no existe.');
    }
  }

  async cerrarVencida(evaluacionId: number, ahora = new Date()): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const evaluacion = await manager.getRepository(EvaluacionGrupal).findOne({
        where: {
          evaluacion_grupal_id: evaluacionId,
          formato: 'presencial',
          estado: 'publicada',
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !evaluacion?.disponible_hasta ||
        evaluacion.disponible_hasta > ahora
      ) {
        return;
      }

      const rendiciones = await manager
        .getRepository(RendicionPresencialGrupal)
        .createQueryBuilder('r')
        .where('r.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
        .andWhere("r.estado <> 'cerrada'")
        .setLock('pessimistic_write')
        .getMany();
      const repoRespuestas = manager.getRepository(RespuestaPresencialGrupal);

      for (const rendicion of rendiciones) {
        const assignments = await manager.getRepository(AsignacionPreguntaGrupal).find({
          where: {
            evaluacion_grupal_id: evaluacionId,
            equipo_grupal_id: rendicion.equipo_grupal_id,
            estudiante_id:
              rendicion.alcance === 'compartida'
                ? IsNull()
                : rendicion.estudiante_id!,
          },
        });
        const actuales = await repoRespuestas.find({
          where: { asignacion_id: In(assignments.map((a) => a.asignacion_id)) },
        });
        const respuestaPorAsignacion = new Map(
          actuales.map((respuesta) => [respuesta.asignacion_id, respuesta]),
        );
        const faltantes = assignments.filter(
          (asignacion) => !respuestaPorAsignacion.has(asignacion.asignacion_id),
        );
        if (faltantes.length > 0) {
          await repoRespuestas.insert(
            faltantes.map((asignacion) => ({
              asignacion_id: asignacion.asignacion_id,
              contenido: {},
              version: 1,
              actualizada_por_id: null,
              puntaje_obtenido: '0.00',
              estado_correccion: 'automatica',
            })),
          );
        }
        await this.corregirAsignaciones(
          manager,
          evaluacion.docente_id,
          assignments,
        );
      }

      await manager.getRepository(RendicionPresencialGrupal).update(
        { evaluacion_grupal_id: evaluacionId, estado: In(['en_curso', 'entregada']) },
        { estado: 'cerrada', cerrada_en: evaluacion.disponible_hasta },
      );
    });
  }

  async cerrarVencidas(ahora = new Date()): Promise<number> {
    const evaluaciones = await this.dataSource
      .getRepository(EvaluacionGrupal)
      .createQueryBuilder('e')
      .select('e.evaluacion_grupal_id', 'evaluacion_grupal_id')
      .where("e.formato = 'presencial'")
      .andWhere("e.estado = 'publicada'")
      .andWhere('e.disponible_hasta <= :ahora', { ahora })
      .getRawMany<{ evaluacion_grupal_id: number }>();

    for (const evaluacion of evaluaciones) {
      await this.cerrarVencida(evaluacion.evaluacion_grupal_id, ahora);
    }
    return evaluaciones.length;
  }

  private async corregirAsignaciones(
    manager: EntityManager,
    docenteId: number,
    asignaciones: AsignacionPreguntaGrupal[],
  ): Promise<void> {
    if (asignaciones.length === 0) return;
    const asignacionIds = asignaciones.map((a) => a.asignacion_id);
    const [respuestas, snapshots, reglas] = await Promise.all([
      manager.getRepository(RespuestaPresencialGrupal).find({
        where: { asignacion_id: In(asignacionIds) },
      }),
      manager.getRepository(SnapshotPreguntaGrupal).find({
        where: { snapshot_id: In(asignaciones.map((a) => a.snapshot_id)) },
      }),
      manager.getRepository(ReglaCorreccion).find({ where: { docente_id: docenteId } }),
    ]);
    const respuestaPorAsignacion = new Map(
      respuestas.map((respuesta) => [respuesta.asignacion_id, respuesta]),
    );
    const snapshotPorId = new Map(snapshots.map((snapshot) => [snapshot.snapshot_id, snapshot]));
    const reglasPorTipo = new Map(
      reglas.map((regla) => [regla.tipo_respuesta, regla]),
    );
    const fotos = respuestas.length
      ? await manager.getRepository(RespuestaImagenPresencialGrupal).find({
          where: { respuesta_id: In(respuestas.map((respuesta) => respuesta.respuesta_id)) },
        })
      : [];
    const letrasConFoto = new Map<number, Set<string>>();
    for (const foto of fotos) {
      const lista = letrasConFoto.get(foto.respuesta_id) ?? new Set<string>();
      lista.add(foto.letra);
      letrasConFoto.set(foto.respuesta_id, lista);
    }

    for (const asignacion of asignaciones) {
      const respuesta = respuestaPorAsignacion.get(asignacion.asignacion_id);
      const snapshot = snapshotPorId.get(asignacion.snapshot_id);
      if (!respuesta || !snapshot) continue;
      if (['manual', 'ia_lista', 'ia_aceptada', 'ia_pendiente'].includes(respuesta.estado_correccion)) {
        continue;
      }

      const incisos = this.leerIncisosSnapshot(snapshot.contenido.incisos);
      const fotosRespuesta = letrasConFoto.get(respuesta.respuesta_id) ?? new Set<string>();
      const resultado = corregirObjetivasPresencial(
        incisos,
        respuesta.contenido,
        Number(asignacion.puntaje),
        reglasPorTipo,
        fotosRespuesta,
        snapshot.contenido.requiere_procedimiento === true,
      );
      const requiereIa = incisos.some((inciso) => {
        const entrada = respuesta.contenido[inciso.letra];
        const texto = objetoPlano(entrada) ? entrada.texto : null;
        return (
          (inciso.tipo_respuesta === 'desarrollo' &&
            typeof texto === 'string' &&
            texto.trim().length > 0) ||
          fotosRespuesta.has(inciso.letra)
        );
      });

      await manager.getRepository(RespuestaPresencialGrupal).update(
        { respuesta_id: respuesta.respuesta_id },
        {
          puntaje_obtenido: resultado.puntaje_obtenido,
          detalle_puntaje: resultado.detalle_puntaje,
          retroalimentacion: null,
          estado_correccion: resultado.estado_correccion === 'automatica'
            ? 'automatica'
            : requiereIa
              ? 'ia_pendiente'
              : 'revision',
          ia_propuesta: null,
        },
      );
    }
  }

  private leerIncisosSnapshot(value: unknown): IncisoSnapshotPresencial[] {
    if (!Array.isArray(value)) return [];
    return value.filter(objetoPlano).flatMap((inciso) => {
      if (typeof inciso.letra !== 'string' || typeof inciso.tipo_respuesta !== 'string') {
        return [];
      }
      const opcionesCorrectas = Array.isArray(inciso.opciones_correctas)
        ? inciso.opciones_correctas.filter(
            (opcion): opcion is number => typeof opcion === 'number' && Number.isInteger(opcion),
          )
        : [];
      const solucion = objetoPlano(inciso.solucion)
        ? {
            valor_correcto: inciso.solucion.valor_correcto as number | string | undefined,
            tolerancia: inciso.solucion.tolerancia as number | string | undefined,
            rubrica: typeof inciso.solucion.rubrica === 'string' ? inciso.solucion.rubrica : undefined,
          }
        : null;
      return [{
        letra: inciso.letra,
        enunciado: typeof inciso.enunciado === 'string' ? inciso.enunciado : '',
        tipo_respuesta: inciso.tipo_respuesta,
        puntaje_max: typeof inciso.puntaje_max === 'number' || typeof inciso.puntaje_max === 'string'
          ? inciso.puntaje_max
          : 0,
        opciones_correctas: opcionesCorrectas,
        solucion,
      }];
    });
  }

  private async exigirEvaluacionActiva(
    manager: EntityManager,
    estudianteId: number,
    evaluacionId: number,
    ahora: Date,
  ): Promise<EvaluacionGrupal> {
    const evaluacion =
      await this.acceso.evaluacionPresencialVisibleParaEstudiante(
        estudianteId,
        evaluacionId,
        manager,
      );
    this.validarVentanaConfigurada(evaluacion);
    if (ahora < evaluacion.disponible_desde!) {
      throw new ConflictException('El examen todavía no está disponible.');
    }
    if (ahora >= evaluacion.disponible_hasta!) {
      throw new ConflictException('El tiempo del examen terminó.');
    }
    return evaluacion;
  }

  private puntajeAlcance(
    asignaciones: AsignacionPreguntaGrupal[],
    respuestas: ReadonlyMap<number, RespuestaPresencialGrupal>,
  ): { porcentaje: number | null; puntaje: number | null; maximo: number } {
    const maximo = asignaciones.reduce((total, asignacion) => total + Number(asignacion.puntaje), 0);
    if (asignaciones.length === 0 || maximo <= 0) {
      return { porcentaje: null, puntaje: null, maximo: 0 };
    }
    let puntaje = 0;
    for (const asignacion of asignaciones) {
      const respuesta = respuestas.get(asignacion.asignacion_id);
      if (!respuesta || respuesta.puntaje_obtenido === null) {
        return { porcentaje: null, puntaje: null, maximo };
      }
      puntaje += Number(respuesta.puntaje_obtenido);
    }
    return {
      porcentaje: Math.round((puntaje / maximo) * 10_000) / 100,
      puntaje: Math.round((puntaje + Number.EPSILON) * 100) / 100,
      maximo: Math.round((maximo + Number.EPSILON) * 100) / 100,
    };
  }

  private notaFinalPresencial(
    distribucion: EvaluacionGrupal['distribucion'],
    ponderacionGrupal: number,
    compartida: number | null,
    individual: number | null,
  ): number | null {
    if (distribucion === 'compartida') return compartida;
    if (distribucion === 'individual') return individual;
    if (distribucion !== 'mixta' || compartida === null || individual === null) return null;
    const ponderada =
      compartida * ponderacionGrupal +
      individual * (100 - ponderacionGrupal);
    return Math.round(ponderada) / 100;
  }

  private async exigirEquipo(
    manager: EntityManager,
    evaluacionId: number,
    estudianteId: number,
  ) {
    const equipo = await manager
      .getRepository(EquipoIntegrante)
      .createQueryBuilder('i')
      .innerJoinAndSelect('i.equipo', 'e')
      .where('i.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .andWhere('i.estudiante_id = :estudianteId', { estudianteId })
      .getOne();
    if (!equipo?.equipo) {
      throw new NotFoundException('El estudiante no tiene equipo asignado.');
    }
    return equipo.equipo;
  }

  private async buscarAsignacionEstudiante(
    manager: EntityManager,
    estudianteId: number,
    evaluacionId: number,
    equipoId: number,
    asignacionId: number,
    bloquear: boolean,
  ) {
    const consulta = manager
      .getRepository(AsignacionPreguntaGrupal)
      .createQueryBuilder('a')
      .where('a.asignacion_id = :asignacionId', { asignacionId })
      .andWhere('a.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .andWhere('a.equipo_grupal_id = :equipoId', { equipoId })
      .andWhere('(a.estudiante_id IS NULL OR a.estudiante_id = :estudianteId)', {
        estudianteId,
      });
    if (bloquear) consulta.setLock('pessimistic_write');
    const asignacion = await consulta.getOne();
    if (!asignacion) {
      throw new NotFoundException('La pregunta no está asignada a este estudiante.');
    }
    return asignacion;
  }

  private async buscarRendicion(
    manager: EntityManager,
    evaluacionId: number,
    equipoId: number,
    estudianteId: number,
    alcance: AlcanceRendicionPresencial,
    bloquear: boolean,
  ) {
    const consulta = manager.getRepository(RendicionPresencialGrupal).createQueryBuilder('r')
      .where('r.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .andWhere('r.equipo_grupal_id = :equipoId', { equipoId })
      .andWhere('r.alcance = :alcance', { alcance })
      .andWhere(
        alcance === 'compartida'
          ? 'r.estudiante_id IS NULL'
          : 'r.estudiante_id = :estudianteId',
        { estudianteId },
      );
    if (bloquear) consulta.setLock('pessimistic_write');
    return consulta.getOne();
  }

  private validarVentanaConfigurada(evaluacion: EvaluacionGrupal): void {
    if (!evaluacion.disponible_desde || !evaluacion.disponible_hasta) {
      throw new ConflictException('El examen no tiene una ventana de rendición configurada.');
    }
  }
}
