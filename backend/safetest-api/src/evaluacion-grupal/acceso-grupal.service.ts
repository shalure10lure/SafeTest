import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';

import { Estudiante } from '../estudiante/entity/estudiante.entity';
import { Inscripcion } from '../inscripcion/entity/inscripcion.entity';
import { ActividadEquipo, type TipoActividad } from './entity/actividad-equipo.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';

/** Ventana (ms) en la que una acción idéntica no se vuelve a registrar. */
const VENTANA_DEDUPLICACION_MS = 2 * 60 * 1000;

/**
 * Comprobaciones de pertenencia compartidas por los servicios del docente y
 * del estudiante. Cuando algo no existe o no es de quien pregunta se responde
 * 404, igual que el resto de SafeTest, para no revelar datos ajenos.
 */
@Injectable()
export class AccesoGrupalService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async evaluacionDelDocente(
    docenteId: number,
    evaluacionId: number,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<EvaluacionGrupal> {
    const evaluacion = await manager.findOne(EvaluacionGrupal, {
      where: { evaluacion_grupal_id: evaluacionId, docente_id: docenteId },
    });

    if (!evaluacion) {
      throw new NotFoundException('La evaluación grupal no existe');
    }

    return evaluacion;
  }

  async equipoDeEvaluacion(
    evaluacionId: number,
    equipoId: number,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<EquipoGrupal> {
    const equipo = await manager.findOne(EquipoGrupal, {
      where: { equipo_grupal_id: equipoId, evaluacion_grupal_id: evaluacionId },
    });

    if (!equipo) {
      throw new NotFoundException('El equipo no existe');
    }

    return equipo;
  }

  /** Evaluación publicada del paralelo donde el estudiante está inscrito. */
  async evaluacionVisibleParaEstudiante(
    estudianteId: number,
    evaluacionId: number,
  ): Promise<EvaluacionGrupal> {
    const evaluacion = await this.dataSource
      .getRepository(EvaluacionGrupal)
      .createQueryBuilder('e')
      .innerJoin(
        Inscripcion,
        'i',
        'i.paralelo_id = e.paralelo_id AND i.estudiante_id = :estudianteId',
        { estudianteId },
      )
      .where('e.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .andWhere("e.estado = 'publicada'")
      // La vista del estudiante para exámenes presenciales llega en otra fase.
      .andWhere("e.formato <> 'presencial'")
      .getOne();

    if (!evaluacion) {
      throw new NotFoundException('La evaluación grupal no existe');
    }

    return evaluacion;
  }

  /** Examen presencial publicado, inscrito y sin exponer los snapshots del docente. */
  async evaluacionPresencialVisibleParaEstudiante(
    estudianteId: number,
    evaluacionId: number,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<EvaluacionGrupal> {
    const evaluacion = await manager
      .getRepository(EvaluacionGrupal)
      .createQueryBuilder('e')
      .innerJoin(
        Inscripcion,
        'i',
        'i.paralelo_id = e.paralelo_id AND i.estudiante_id = :estudianteId',
        { estudianteId },
      )
      .where('e.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .andWhere("e.estado = 'publicada'")
      .andWhere("e.formato = 'presencial'")
      .getOne();

    if (!evaluacion) {
      throw new NotFoundException('El examen presencial no existe o no está disponible');
    }

    return evaluacion;
  }

  async equipoDelEstudiante(
    evaluacionId: number,
    estudianteId: number,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<EquipoGrupal | null> {
    const integrante = await manager.findOne(EquipoIntegrante, {
      where: { evaluacion_grupal_id: evaluacionId, estudiante_id: estudianteId },
    });

    if (!integrante) return null;

    return manager.findOne(EquipoGrupal, {
      where: { equipo_grupal_id: integrante.equipo_grupal_id },
    });
  }

  /** Estudiantes activos inscritos en el paralelo de la evaluación. */
  async estudiantesDelParalelo(
    paraleloId: number,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<Estudiante[]> {
    return manager
      .getRepository(Estudiante)
      .createQueryBuilder('est')
      .innerJoin(Inscripcion, 'i', 'i.estudiante_id = est.estudiante_id')
      .where('i.paralelo_id = :paraleloId', { paraleloId })
      .andWhere('est.activo = true')
      .orderBy('est.nombre_completo', 'ASC')
      .getMany();
  }

  /** Integrantes (id, nombre, correo) de un equipo, ordenados por nombre. */
  async integrantesDelEquipo(
    equipoId: number,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<{ estudiante_id: number; nombre_completo: string; correo: string }[]> {
    const filas = await manager
      .getRepository(EquipoIntegrante)
      .createQueryBuilder('ei')
      .innerJoinAndSelect('ei.estudiante', 'est')
      .where('ei.equipo_grupal_id = :equipoId', { equipoId })
      .orderBy('est.nombre_completo', 'ASC')
      .getMany();

    return filas.map((fila) => ({
      estudiante_id: fila.estudiante_id,
      nombre_completo: fila.estudiante.nombre_completo,
      correo: fila.estudiante.correo_institucional,
    }));
  }

  /**
   * Registra una acción en la bitácora del equipo. Si la misma persona hace la
   * misma cosa dos veces seguidas en pocos minutos (p. ej. autoguardado de una
   * respuesta) no se duplica el renglón.
   */
  async registrarActividad(
    equipoId: number,
    estudianteId: number | null,
    tipo: TipoActividad,
    detalle: string,
    manager: EntityManager = this.dataSource.manager,
  ): Promise<void> {
    const texto = detalle.slice(0, 300);
    const repetida = await manager
      .getRepository(ActividadEquipo)
      .createQueryBuilder('a')
      .where('a.equipo_grupal_id = :equipoId', { equipoId })
      .andWhere('a.tipo = :tipo', { tipo })
      .andWhere('a.detalle = :texto', { texto })
      .andWhere(
        estudianteId === null
          ? 'a.estudiante_id IS NULL'
          : 'a.estudiante_id = :estudianteId',
        { estudianteId },
      )
      .andWhere('a.creada_en > :desde', {
        desde: new Date(Date.now() - VENTANA_DEDUPLICACION_MS),
      })
      .getExists();

    if (repetida) return;

    await manager.insert(ActividadEquipo, {
      equipo_grupal_id: equipoId,
      estudiante_id: estudianteId,
      tipo,
      detalle: texto,
    });
  }
}
