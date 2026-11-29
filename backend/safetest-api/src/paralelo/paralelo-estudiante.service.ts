import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { Inscripcion } from '../inscripcion/entity/inscripcion.entity';
import { ParaleloExamen } from '../paraleloexamen/entity/paraleloexamen.entity';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import type {
  DetalleParaleloEstudianteDto,
  HistorialEstudianteDto,
  ParaleloEstudianteDto,
} from './dto/paralelo-estudiante.dto';
import type { Paralelo } from './entity/paralelo.entity';

/**
 * Consultas de solo lectura para las pantallas "Mis paralelos" e
 * "Historial" del estudiante. Todo se filtra por el estudiante autenticado.
 */
@Injectable()
export class ParaleloEstudianteService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // Convierte un paralelo (con relaciones cargadas) al DTO de tarjeta.
  private aDto(paralelo: Paralelo): ParaleloEstudianteDto {
    return {
      paralelo_id: paralelo.paralelo_id,
      nombre_paralelo: paralelo.nombre_paralelo,
      materia: paralelo.materia?.nombre ?? null,
      periodo: paralelo.semestre?.gestion ?? null,
      docente: paralelo.docente?.nombre ?? null,
    };
  }

  /** Paralelos en los que está inscrito el estudiante (más recientes primero). */
  async listarParalelos(estudianteId: number): Promise<ParaleloEstudianteDto[]> {
    const inscripciones = await this.dataSource
      .getRepository(Inscripcion)
      .createQueryBuilder('inscripcion')
      .innerJoin('inscripcion.estudiante', 'estudiante', 'estudiante.activo = true')
      .innerJoinAndSelect('inscripcion.paralelo', 'paralelo')
      .leftJoinAndSelect('paralelo.materia', 'materia')
      .leftJoinAndSelect('paralelo.semestre', 'semestre')
      .leftJoinAndSelect('paralelo.docente', 'docente')
      .where('inscripcion.estudiante_id = :estudianteId', { estudianteId })
      .orderBy('semestre.gestion', 'DESC')
      .addOrderBy('materia.nombre', 'ASC')
      .getMany();

    return inscripciones.map((inscripcion) => this.aDto(inscripcion.paralelo));
  }

  /** Detalle de un paralelo + evaluaciones publicadas asignadas a ese paralelo. */
  async detalleParalelo(
    paraleloId: number,
    estudianteId: number,
  ): Promise<DetalleParaleloEstudianteDto> {
    // Solo puede verlo quien está inscrito (si no, se responde como "no existe").
    const inscripcion = await this.dataSource
      .getRepository(Inscripcion)
      .createQueryBuilder('inscripcion')
      .innerJoin('inscripcion.estudiante', 'estudiante', 'estudiante.activo = true')
      .innerJoinAndSelect('inscripcion.paralelo', 'paralelo')
      .leftJoinAndSelect('paralelo.materia', 'materia')
      .leftJoinAndSelect('paralelo.semestre', 'semestre')
      .leftJoinAndSelect('paralelo.docente', 'docente')
      .where('inscripcion.estudiante_id = :estudianteId', { estudianteId })
      .andWhere('inscripcion.paralelo_id = :paraleloId', { paraleloId })
      .getOne();

    if (!inscripcion) {
      throw new NotFoundException('No estás inscrito en este paralelo.');
    }

    // Evaluaciones publicadas que el docente asignó a todo el paralelo.
    const vinculos = await this.dataSource
      .getRepository(ParaleloExamen)
      .createQueryBuilder('vinculo')
      .innerJoinAndSelect('vinculo.examen', 'examen')
      .where('vinculo.paralelo_id = :paraleloId', { paraleloId })
      .andWhere('examen.estado = :publicado', { publicado: 'publicado' })
      .andWhere('examen.modo_asignacion = :modo', { modo: 'paralelos' })
      .orderBy('examen.disponible_desde', 'DESC')
      .getMany();

    return {
      ...this.aDto(inscripcion.paralelo),
      docente_correo: inscripcion.paralelo.docente?.correo ?? null,
      evaluaciones: vinculos.map((vinculo) => ({
        examen_id: vinculo.examen.examen_id,
        titulo: vinculo.examen.titulo,
        disponible_desde: vinculo.examen.disponible_desde,
        disponible_hasta: vinculo.examen.disponible_hasta,
      })),
    };
  }

  /** Historial: solo resultados que el docente ya publicó (nunca notas ocultas). */
  async historial(estudianteId: number): Promise<HistorialEstudianteDto[]> {
    const rendiciones = await this.dataSource
      .getRepository(Rendicion)
      .createQueryBuilder('rendicion')
      .innerJoin('rendicion.estudiante', 'estudiante', 'estudiante.activo = true')
      .innerJoinAndSelect('rendicion.examen', 'examen')
      .leftJoinAndSelect('examen.materia', 'materia')
      .leftJoinAndSelect('examen.semestre', 'semestre')
      .where('rendicion.estudiante_id = :estudianteId', { estudianteId })
      .andWhere('rendicion.estado = :estado', { estado: 'corregida' })
      .andWhere('rendicion.nota_final IS NOT NULL')
      .andWhere('examen.estado = :publicado', { publicado: 'publicado' })
      .andWhere('examen.resultados_publicados_en IS NOT NULL')
      .andWhere('examen.calificaciones_revisadas_en IS NOT NULL')
      .orderBy('rendicion.fecha_envio', 'DESC')
      .getMany();

    if (rendiciones.length === 0) return [];

    // ¿En qué evaluaciones hay al menos un comentario del docente?
    const filasComentario = await this.dataSource
      .getRepository(RespuestaInciso)
      .createQueryBuilder('respuesta')
      .select('DISTINCT respuesta.examen_id', 'examen_id')
      .where('respuesta.estudiante_id = :estudianteId', { estudianteId })
      .andWhere('respuesta.examen_id IN (:...ids)', {
        ids: rendiciones.map((rendicion) => rendicion.examen_id),
      })
      .andWhere('respuesta.retroalimentacion IS NOT NULL')
      .andWhere("TRIM(respuesta.retroalimentacion) <> ''")
      .getRawMany<{ examen_id: number | string }>();

    const conComentario = new Set(filasComentario.map((fila) => Number(fila.examen_id)));

    return rendiciones.map((rendicion) => ({
      examen_id: rendicion.examen_id,
      titulo: rendicion.examen.titulo,
      materia: rendicion.examen.materia?.nombre ?? null,
      periodo: rendicion.examen.semestre?.gestion ?? null,
      nota_final: rendicion.nota_final as string,
      puntaje_total: rendicion.examen.puntaje_total,
      fecha_envio: rendicion.fecha_envio,
      retroalimentacion_disponible: conComentario.has(rendicion.examen_id),
    }));
  }
}
