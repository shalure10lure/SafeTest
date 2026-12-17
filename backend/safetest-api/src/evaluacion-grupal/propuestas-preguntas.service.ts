import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { ErrorGeneracionIa } from '../ia/ia.errors';
import { AI_PROVIDER, type AiProvider } from '../ia/providers/ai.provider';
import { filtrarPropuestasValidas } from '../iageneracion/iageneracion.validacion';
import { Paralelo } from '../paralelo/entity/paralelo.entity';
import { Pregunta } from '../pregunta/entity/pregunta.entity';
import { AccesoGrupalService } from './acceso-grupal.service';

/** Propuestas (IA y banco): solo lectura, el docente decide qué guardar. */
@Injectable()
export class PropuestasPreguntasService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
    @Inject(AI_PROVIDER) private readonly ia: AiProvider,
  ) {}

  private async contexto(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    if (evaluacion.modalidad === 'documento') {
      throw new BadRequestException('Esta modalidad no usa preguntas.');
    }
    const paralelo = await this.dataSource.getRepository(Paralelo).findOneOrFail({
      where: { paralelo_id: evaluacion.paralelo_id },
      relations: { materia: true },
    });
    return { evaluacion, materia: paralelo.materia };
  }

  async generar(docenteId: number, evaluacionId: number, cantidad: number) {
    const { evaluacion, materia } = await this.contexto(docenteId, evaluacionId);
    const materiales = [
      { titulo: 'Instrucciones del docente', texto: evaluacion.instrucciones?.trim() ?? '' },
      { titulo: evaluacion.guia_nombre ?? 'Documento guía', texto: evaluacion.modalidad === 'preguntas' ? '' : (evaluacion.guia_texto?.trim().slice(0, 20000) ?? '') },
    ].filter((m) => m.texto);
    if (materiales.length === 0) {
      throw new BadRequestException('Escribe las instrucciones o adjunta un documento guía con texto legible.');
    }

    try {
      const resultado = await this.ia.generarPreguntas({
        materia: materia.nombre,
        tema: evaluacion.titulo,
        tipo_respuesta: 'desarrollo',
        cantidad,
        dificultad: 'media',
        materiales,
      });
      return filtrarPropuestasValidas(resultado.preguntas, 'desarrollo', 'media', cantidad)
        .filter((p) => !p.recursos?.length && !p.opciones?.length)
        .map((p) => ({
          enunciado: p.enunciado,
          sin_evidencia: p.verificacion?.evidencia_en_material === false,
        }));
    } catch (error) {
      if (error instanceof ErrorGeneracionIa) throw new ConflictException(error.message);
      throw error;
    }
  }

  /** Solo preguntas abiertas de texto de la materia: es lo que el módulo puede responder y calificar. */
  async banco(docenteId: number, evaluacionId: number, buscar: string) {
    const { materia } = await this.contexto(docenteId, evaluacionId);
    const consulta = this.dataSource
      .getRepository(Pregunta)
      .createQueryBuilder('p')
      .innerJoin('p.tema', 't')
      .innerJoin('t.materia', 'm')
      .leftJoinAndSelect('p.incisos', 'i')
      .leftJoinAndSelect('i.opciones', 'o')
      .leftJoinAndSelect('p.recursos', 'r')
      .where('m.materia_id = :materiaId AND m.docente_id = :docenteId', { materiaId: materia.materia_id, docenteId })
      .andWhere('p.activo = true AND p.requiere_procedimiento = false')
      .orderBy('p.creado_en', 'DESC');
    if (buscar.trim()) consulta.andWhere('p.enunciado ILIKE :buscar', { buscar: `%${buscar.trim()}%` });

    return (await consulta.getMany())
      .filter(
        (p) => p.incisos.length === 1 && p.incisos[0].tipo_respuesta === 'desarrollo' &&
          !p.incisos[0].opciones?.length && !p.recursos?.length,
      )
      .slice(0, 50)
      .map((p) => ({
        id: p.pregunta_id,
        enunciado: [p.enunciado, p.incisos[0].enunciado_inciso].filter((t, i, a) => t && a.indexOf(t) === i).join('\n'),
      }));
  }
}
