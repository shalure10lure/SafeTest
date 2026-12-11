import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { ExamenPregunta } from '../examenpregunta/entity/examenpregunta.entity';
import { ExamenTema } from '../examentema/entity/examentema.entity';
import { ParaleloExamen } from '../paraleloexamen/entity/paraleloexamen.entity';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import type { AmpliarTiempoDto } from './dto/ampliar-tiempo.dto';
import { Examen } from './entity/examen.entity';
import { validarAmpliacionTiempo } from './tiempo-evaluacion';

/**
 * Acciones del docente sobre evaluaciones que ya existen:
 *  - ampliar el tiempo de una evaluación publicada,
 *  - crear una evaluación nueva a partir de una existente.
 * No cambia la lógica de calificación: solo prepara datos que el resto
 * del sistema ya sabe leer.
 */
@Injectable()
export class ExamenGestionService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Amplía la duración y/o el cierre de una evaluación publicada. El tiempo
   * límite de cada intento se calcula con estos valores, así que quienes ya
   * empezaron reciben el tiempo extra sin reiniciar su intento.
   */
  async ampliarTiempo(examenId: number, dto: AmpliarTiempoDto, docenteId: number) {
    return this.dataSource.transaction(async (manager) => {
      const examen = await manager
        .getRepository(Examen)
        .createQueryBuilder('examen')
        .where('examen.examen_id = :examenId', { examenId })
        .andWhere('examen.docente_id = :docenteId', { docenteId })
        .setLock('pessimistic_write')
        .getOne();

      if (!examen) throw new NotFoundException('La evaluación no existe.');

      const nuevo = validarAmpliacionTiempo(
        examen,
        {
          duracion_min: dto.duracion_min,
          disponible_hasta:
            dto.disponible_hasta === undefined ? undefined : new Date(dto.disponible_hasta),
        },
        new Date(),
      );

      await manager.update(
        Examen,
        { examen_id: examenId },
        { duracion_min: nuevo.duracion_min, disponible_hasta: nuevo.disponible_hasta },
      );

      // Solo informativo: cuántos estudiantes están rindiendo ahora mismo.
      const enCurso = await manager.count(Rendicion, {
        where: { examen_id: examenId, estado: 'en_curso' },
      });

      return {
        examen_id: examenId,
        duracion_min: nuevo.duracion_min,
        disponible_hasta: nuevo.disponible_hasta,
        rendiciones_en_curso: enCurso,
      };
    });
  }

  /**
   * Crea un BORRADOR nuevo a partir de una evaluación existente: copia datos
   * generales, configuración, preguntas (con sus puntajes), criterios y
   * paralelos. No copia fechas, estudiantes, rendiciones ni resultados, y no
   * toca la evaluación original.
   */
  async duplicar(examenId: number, docenteId: number) {
    return this.dataSource.transaction(async (manager) => {
      const origen = await manager.getRepository(Examen).findOne({
        where: { examen_id: examenId, docente_id: docenteId },
      });

      if (!origen) throw new NotFoundException('La evaluación no existe.');

      const base = (origen.titulo ?? 'Evaluación sin título').trim();
      const titulo = `${base} (copia)`.slice(0, 200);

      const copia = await manager.save(
        manager.getRepository(Examen).create({
          titulo,
          instrucciones: origen.instrucciones,
          materia_id: origen.materia_id,
          semestre_id: origen.semestre_id,
          docente_id: docenteId,
          modo_seleccion: origen.modo_seleccion,
          modo_entrega_nota: origen.modo_entrega_nota,
          orden_preguntas: origen.orden_preguntas,
          al_terminar_tiempo: origen.al_terminar_tiempo,
          duracion_min: origen.duracion_min,
          puntaje_total: origen.puntaje_total,
          bloquear_primer_cambio_pestana: origen.bloquear_primer_cambio_pestana,
          enviar_resultados_correo: origen.enviar_resultados_correo,
          modo_asignacion: 'paralelos',
          estado: 'borrador',
          // Sin fecha, número ni resultados: el docente los define de nuevo.
          nro_prueba: null,
          fecha: null,
          disponible_desde: null,
          disponible_hasta: null,
          resultados_publicados_en: null,
          calificaciones_revisadas_en: null,
          respuestas_publicadas_en: null,
        }),
      );

      const preguntas = await manager.getRepository(ExamenPregunta).find({
        where: { examen_id: examenId },
        order: { orden: 'ASC' },
      });
      if (preguntas.length > 0) {
        await manager.insert(
          ExamenPregunta,
          preguntas.map((fila) => ({
            examen_id: copia.examen_id,
            pregunta_id: fila.pregunta_id,
            orden: fila.orden,
            puntaje: fila.puntaje,
          })),
        );
      }

      const criterios = await manager.getRepository(ExamenTema).find({
        where: { examen_id: examenId },
      });
      if (criterios.length > 0) {
        await manager.insert(
          ExamenTema,
          criterios.map((fila) => ({
            examen_id: copia.examen_id,
            tema_id: fila.tema_id,
            dificultad: fila.dificultad,
            cantidad: fila.cantidad,
          })),
        );
      }

      // El paralelo se conserva para que el borrador quede coherente;
      // el docente puede cambiarlo en el paso 1 o en la asignación.
      const paralelos = await manager.getRepository(ParaleloExamen).find({
        where: { examen_id: examenId },
      });
      if (paralelos.length > 0) {
        await manager.insert(
          ParaleloExamen,
          paralelos.map((fila) => ({
            examen_id: copia.examen_id,
            paralelo_id: fila.paralelo_id,
          })),
        );
      }

      return { examen_id: copia.examen_id, titulo: copia.titulo };
    });
  }
}
