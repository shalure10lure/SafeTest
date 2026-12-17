import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, IsNull, Not } from 'typeorm';

import { AccesoGrupalService } from './acceso-grupal.service';
import type {
  CrearEquipoDto,
  FormarEquiposDto,
} from './dto/equipos-grupales.dto';
import { ActividadEquipo } from './entity/actividad-equipo.entity';
import { CalificacionEquipo } from './entity/calificacion-equipo.entity';
import { EntregaGrupal } from './entity/entrega-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { TareaEquipo } from './entity/tarea-equipo.entity';
import { ValoracionPar } from './entity/valoracion-par.entity';
import {
  mezclar,
  nombreEquipo,
  siguienteNumeroEquipo,
  tamanosDeEquipos,
} from './evaluacion-grupal.utils';

@Injectable()
export class EquiposGrupalesService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
  ) {}

  /** Equipos con sus integrantes y el estudiantado que sigue sin equipo. */
  async listar(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    return this.armarListado(evaluacion);
  }

  async crear(docenteId: number, evaluacionId: number, dto: CrearEquipoDto) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirEquiposEditables(evaluacion);

    await this.dataSource.transaction(async (manager) => {
      await this.bloquearSiRepartido(manager, evaluacionId);
      const existentes = await manager.find(EquipoGrupal, {
        where: { evaluacion_grupal_id: evaluacionId },
      });
      const nombre =
        dto.nombre?.trim() ||
        nombreEquipo(siguienteNumeroEquipo(existentes.map((e) => e.nombre)));

      if (existentes.some((e) => e.nombre.toLowerCase() === nombre.toLowerCase())) {
        throw new ConflictException(`Ya existe un equipo llamado «${nombre}»`);
      }

      const ids = [...new Set(dto.estudiante_ids ?? [])];
      if (ids.length > evaluacion.integrantes_por_equipo) {
        throw new BadRequestException(
          `Un equipo admite como máximo ${evaluacion.integrantes_por_equipo} integrantes`,
        );
      }

      await this.validarEstudiantesLibres(manager, evaluacion, ids);

      const equipo = await manager.save(
        manager.create(EquipoGrupal, { evaluacion_grupal_id: evaluacionId, nombre }),
      );

      if (ids.length > 0) {
        await manager.insert(
          EquipoIntegrante,
          ids.map((estudiante_id) => ({
            equipo_grupal_id: equipo.equipo_grupal_id,
            estudiante_id,
            evaluacion_grupal_id: evaluacionId,
          })),
        );
      }
    });

    return this.armarListado(evaluacion);
  }

  async renombrar(docenteId: number, evaluacionId: number, equipoId: number, nombre: string) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId);

    const limpio = nombre.trim();
    const repetido = await this.dataSource
      .getRepository(EquipoGrupal)
      .createQueryBuilder('e')
      .where('e.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .andWhere('LOWER(e.nombre) = LOWER(:nombre)', { nombre: limpio })
      .andWhere('e.equipo_grupal_id <> :equipoId', { equipoId })
      .getExists();

    if (repetido) {
      throw new ConflictException(`Ya existe un equipo llamado «${limpio}»`);
    }

    await this.dataSource
      .getRepository(EquipoGrupal)
      .update({ equipo_grupal_id: equipoId }, { nombre: limpio });

    return this.armarListado(evaluacion);
  }

  async eliminar(docenteId: number, evaluacionId: number, equipoId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirEquiposEditables(evaluacion);
    await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId);

    if (await this.equipoTieneTrabajo(this.dataSource.manager, evaluacionId, equipoId)) {
      throw new ConflictException(
        'Este equipo ya tiene trabajo registrado (entrega, respuestas, tareas o nota) y no se puede eliminar.',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await this.bloquearSiRepartido(manager, evaluacionId);
      await manager.delete(EquipoGrupal, { equipo_grupal_id: equipoId });
    });

    return this.armarListado(evaluacion);
  }

  /** Agrega al estudiante al equipo; si estaba en otro, lo mueve. */
  async agregarIntegrante(
    docenteId: number,
    evaluacionId: number,
    equipoId: number,
    estudianteId: number,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirEquiposEditables(evaluacion);

    await this.dataSource.transaction(async (manager) => {
      await this.bloquearSiRepartido(manager, evaluacionId);
      const destino = await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId, manager);
      this.exigirEquipoSinEntrega(destino);

      const estudiantes = await this.acceso.estudiantesDelParalelo(evaluacion.paralelo_id, manager);
      if (!estudiantes.some((e) => e.estudiante_id === estudianteId)) {
        throw new BadRequestException('El estudiante no pertenece al paralelo de esta evaluación');
      }

      const actual = await manager.findOne(EquipoIntegrante, {
        where: { evaluacion_grupal_id: evaluacionId, estudiante_id: estudianteId },
      });

      if (actual?.equipo_grupal_id === equipoId) return;

      const ocupados = await manager.countBy(EquipoIntegrante, { equipo_grupal_id: equipoId });
      if (ocupados >= evaluacion.integrantes_por_equipo) {
        throw new ConflictException(
          `El equipo ya tiene el máximo de ${evaluacion.integrantes_por_equipo} integrantes`,
        );
      }

      if (actual) {
        const origen = await this.acceso.equipoDeEvaluacion(evaluacionId, actual.equipo_grupal_id, manager);
        this.exigirEquipoSinEntrega(origen);
        await this.desvincular(manager, evaluacionId, actual.equipo_grupal_id, estudianteId);
      }

      await manager.insert(EquipoIntegrante, {
        equipo_grupal_id: equipoId,
        estudiante_id: estudianteId,
        evaluacion_grupal_id: evaluacionId,
      });
    });

    return this.armarListado(evaluacion);
  }

  async quitarIntegrante(
    docenteId: number,
    evaluacionId: number,
    equipoId: number,
    estudianteId: number,
  ) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirEquiposEditables(evaluacion);

    await this.dataSource.transaction(async (manager) => {
      await this.bloquearSiRepartido(manager, evaluacionId);
      const origen = await this.acceso.equipoDeEvaluacion(evaluacionId, equipoId, manager);
      this.exigirEquipoSinEntrega(origen);
      const pertenece = await manager.existsBy(EquipoIntegrante, {
        equipo_grupal_id: equipoId,
        estudiante_id: estudianteId,
      });

      if (!pertenece) {
        throw new BadRequestException('El estudiante no está en este equipo');
      }

      await this.desvincular(manager, evaluacionId, equipoId, estudianteId);
    });

    return this.armarListado(evaluacion);
  }

  /**
   * Formación automática.
   *  - Sin `rehacer`: llena primero los equipos con lugar libre y arma equipos
   *    nuevos solo con quienes siguen sin equipo.
   *  - Con `rehacer`: empieza de cero (solo si ningún equipo tiene trabajo).
   */
  async formarAutomaticamente(docenteId: number, evaluacionId: number, dto: FormarEquiposDto) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    this.exigirEquiposEditables(evaluacion);

    const advertencias: string[] = [];

    await this.dataSource.transaction(async (manager) => {
      await this.bloquearSiRepartido(manager, evaluacionId);
      if (dto.rehacer) {
        const equipos = await manager.find(EquipoGrupal, {
          where: { evaluacion_grupal_id: evaluacionId },
        });

        for (const equipo of equipos) {
          if (await this.equipoTieneTrabajo(manager, evaluacionId, equipo.equipo_grupal_id)) {
            throw new ConflictException(
              `«${equipo.nombre}» ya tiene trabajo registrado. No se pueden rehacer los equipos.`,
            );
          }
        }

        await manager.delete(EquipoGrupal, { evaluacion_grupal_id: evaluacionId });
      }

      const estudiantes = await this.acceso.estudiantesDelParalelo(evaluacion.paralelo_id, manager);
      if (estudiantes.length === 0) {
        throw new BadRequestException('El paralelo no tiene estudiantes inscritos');
      }

      const asignados = new Set(
        (await manager.find(EquipoIntegrante, { where: { evaluacion_grupal_id: evaluacionId } })).map(
          (i) => i.estudiante_id,
        ),
      );
      const libres = mezclar(
        estudiantes.filter((e) => !asignados.has(e.estudiante_id)).map((e) => e.estudiante_id),
      );

      if (libres.length === 0) {
        advertencias.push('Todos los estudiantes ya tienen equipo.');
        return;
      }

      const maximo = evaluacion.integrantes_por_equipo;

      // 1) Completar equipos que tienen lugar, empezando por los más vacíos.
      const equipos = await manager.find(EquipoGrupal, {
        where: { evaluacion_grupal_id: evaluacionId },
      });
      const ocupacion = await this.ocupacion(manager, evaluacionId);
      const conLugar = equipos
        .map((equipo) => ({ equipo, tamano: ocupacion.get(equipo.equipo_grupal_id) ?? 0 }))
        .filter((e) => e.tamano < maximo && !e.equipo.entregado_en)
        .sort((a, b) => a.tamano - b.tamano);

      const nuevos: Pick<EquipoIntegrante, 'equipo_grupal_id' | 'estudiante_id' | 'evaluacion_grupal_id'>[] = [];

      for (const candidato of conLugar) {
        while (libres.length > 0 && candidato.tamano < maximo) {
          nuevos.push({
            equipo_grupal_id: candidato.equipo.equipo_grupal_id,
            estudiante_id: libres.shift() as number,
            evaluacion_grupal_id: evaluacionId,
          });
          candidato.tamano += 1;
        }
      }

      // 2) Equipos nuevos para el resto, con tamaños parejos.
      let numero = siguienteNumeroEquipo(equipos.map((e) => e.nombre)) - 1;
      for (const tamano of tamanosDeEquipos(libres.length, maximo)) {
        numero += 1;
        const nombresUsados = new Set(equipos.map((e) => e.nombre));
        while (nombresUsados.has(nombreEquipo(numero))) numero += 1;

        const equipo = await manager.save(
          manager.create(EquipoGrupal, {
            evaluacion_grupal_id: evaluacionId,
            nombre: nombreEquipo(numero),
          }),
        );
        equipos.push(equipo);

        if (tamano < 2) {
          advertencias.push(
            `«${equipo.nombre}» quedó con un solo integrante. Muévelo a otro equipo o aumenta el máximo.`,
          );
        }

        for (let i = 0; i < tamano; i += 1) {
          nuevos.push({
            equipo_grupal_id: equipo.equipo_grupal_id,
            estudiante_id: libres.shift() as number,
            evaluacion_grupal_id: evaluacionId,
          });
        }
      }

      if (nuevos.length > 0) {
        await manager.insert(EquipoIntegrante, nuevos);
      }
    });

    return { ...(await this.armarListado(evaluacion)), advertencias };
  }

  // ------------------------------------------------------------------
  // Reglas internas
  // ------------------------------------------------------------------

  private exigirEquipoSinEntrega(equipo: EquipoGrupal): void {
    if (equipo.entregado_en) {
      throw new ConflictException(
        `«${equipo.nombre}» ya entregó su trabajo final: no se puede cambiar su composición.`,
      );
    }
  }

  /** Un examen presencial publicado ya tiene preguntas repartidas por equipo. */
  private async bloquearSiRepartido(manager: EntityManager, evaluacionId: number): Promise<void> {
    const actual = await manager.findOne(EvaluacionGrupal, {
      where: { evaluacion_grupal_id: evaluacionId },
      lock: { mode: 'pessimistic_write' },
    });
    if (actual?.formato === 'presencial' && actual.estado === 'publicada') {
      throw new ConflictException(
        'El examen ya está publicado y repartido: los equipos no se pueden cambiar.',
      );
    }
  }

  private exigirEquiposEditables(evaluacion: EvaluacionGrupal): void {
    if (evaluacion.equipos_bloqueados) {
      throw new ConflictException(
        'Los equipos están bloqueados. Desbloquéalos en la configuración para modificarlos.',
      );
    }
  }

  private async validarEstudiantesLibres(
    manager: EntityManager,
    evaluacion: EvaluacionGrupal,
    ids: number[],
  ): Promise<void> {
    if (ids.length === 0) return;

    const delParalelo = new Set(
      (await this.acceso.estudiantesDelParalelo(evaluacion.paralelo_id, manager)).map(
        (e) => e.estudiante_id,
      ),
    );

    if (ids.some((id) => !delParalelo.has(id))) {
      throw new BadRequestException('Hay estudiantes que no pertenecen al paralelo de esta evaluación');
    }

    const ocupados = await manager.countBy(EquipoIntegrante, {
      evaluacion_grupal_id: evaluacion.evaluacion_grupal_id,
      estudiante_id: In(ids),
    });

    if (ocupados > 0) {
      throw new ConflictException('Algún estudiante ya pertenece a otro equipo');
    }
  }

  /** Cantidad de integrantes por equipo. */
  private async ocupacion(manager: EntityManager, evaluacionId: number) {
    const filas = await manager
      .getRepository(EquipoIntegrante)
      .createQueryBuilder('ei')
      .select('ei.equipo_grupal_id', 'equipo')
      .addSelect('COUNT(*)', 'total')
      .where('ei.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .groupBy('ei.equipo_grupal_id')
      .getRawMany<{ equipo: number; total: string }>();

    return new Map(filas.map((f) => [Number(f.equipo), Number(f.total)]));
  }

  private async equipoTieneTrabajo(
    manager: EntityManager,
    evaluacionId: number,
    equipoId: number,
  ): Promise<boolean> {
    const [entrega, tareas, actividad, respuestas, calificado] = await Promise.all([
      manager.existsBy(EntregaGrupal, { evaluacion_grupal_id: evaluacionId, equipo_grupal_id: equipoId }),
      manager.existsBy(TareaEquipo, { equipo_grupal_id: equipoId }),
      manager.existsBy(ActividadEquipo, { equipo_grupal_id: equipoId }),
      manager
        .getRepository(RespuestaGrupal)
        .createQueryBuilder('r')
        .where('r.equipo_grupal_id = :equipoId', { equipoId })
        .andWhere("r.texto <> ''")
        .getExists(),
      // Un equipo calificado no se borra aunque no haya entregado: se perdería la nota.
      manager.existsBy(CalificacionEquipo, { equipo_grupal_id: equipoId, nota_grupal: Not(IsNull()) }),
    ]);

    return entrega || tareas || actividad || respuestas || calificado;
  }

  /**
   * Saca a un estudiante de su equipo. Si ya respondió de forma individual se
   * bloquea: moverlo dejaría sus respuestas en un equipo al que ya no pertenece.
   */
  private async desvincular(
    manager: EntityManager,
    evaluacionId: number,
    equipoId: number,
    estudianteId: number,
  ): Promise<void> {
    const respondio = await manager
      .getRepository(RespuestaGrupal)
      .createQueryBuilder('r')
      .where('r.equipo_grupal_id = :equipoId', { equipoId })
      .andWhere('r.estudiante_id = :estudianteId', { estudianteId })
      .andWhere("r.texto <> ''")
      .getExists();

    if (respondio) {
      throw new ConflictException(
        'Este estudiante ya respondió preguntas individuales en su equipo y no se puede mover.',
      );
    }

    await manager.delete(RespuestaGrupal, { equipo_grupal_id: equipoId, estudiante_id: estudianteId });
    await manager.update(
      TareaEquipo,
      { equipo_grupal_id: equipoId, asignada_a_id: estudianteId },
      { asignada_a_id: null },
    );
    // Las valoraciones entre compañeros dejan de tener sentido en el equipo anterior.
    await manager
      .createQueryBuilder()
      .delete()
      .from(ValoracionPar)
      .where('evaluacion_grupal_id = :evaluacionId', { evaluacionId })
      .andWhere('(evaluador_id = :estudianteId OR evaluado_id = :estudianteId)', { estudianteId })
      .execute();
    await manager.delete(EquipoIntegrante, { equipo_grupal_id: equipoId, estudiante_id: estudianteId });
  }

  private async armarListado(evaluacion: EvaluacionGrupal) {
    const evaluacionId = evaluacion.evaluacion_grupal_id;
    const [equipos, integrantes, estudiantes] = await Promise.all([
      this.dataSource.getRepository(EquipoGrupal).find({
        where: { evaluacion_grupal_id: evaluacionId },
        order: { nombre: 'ASC' },
      }),
      this.dataSource
        .getRepository(EquipoIntegrante)
        .createQueryBuilder('ei')
        .innerJoinAndSelect('ei.estudiante', 'est')
        .where('ei.evaluacion_grupal_id = :evaluacionId', { evaluacionId })
        .orderBy('est.nombre_completo', 'ASC')
        .getMany(),
      this.acceso.estudiantesDelParalelo(evaluacion.paralelo_id),
    ]);

    const asignados = new Set(integrantes.map((i) => i.estudiante_id));

    return {
      equipos: equipos.map((equipo) => ({
        id: equipo.equipo_grupal_id,
        nombre: equipo.nombre,
        integrantes: integrantes
          .filter((i) => i.equipo_grupal_id === equipo.equipo_grupal_id)
          .map((i) => ({
            estudiante_id: i.estudiante_id,
            nombre_completo: i.estudiante.nombre_completo,
            correo: i.estudiante.correo_institucional,
          })),
      })),
      sin_equipo: estudiantes
        .filter((e) => !asignados.has(e.estudiante_id))
        .map((e) => ({
          estudiante_id: e.estudiante_id,
          nombre_completo: e.nombre_completo,
          correo: e.correo_institucional,
        })),
      integrantes_por_equipo: evaluacion.integrantes_por_equipo,
      equipos_bloqueados: evaluacion.equipos_bloqueados,
      advertencias: [] as string[],
    };
  }
}
