import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomInt } from 'node:crypto';
import { DataSource, In, type EntityManager } from 'typeorm';

import { Modelo } from '../modelo/entity/modelo.entity';
import { Paralelo } from '../paralelo/entity/paralelo.entity';
import { Pregunta } from '../pregunta/entity/pregunta.entity';
import { AlmacenImagenesPregunta } from '../pregunta/recursos/almacen-imagenes-pregunta';
import { PreguntaModelo } from '../preguntamodelo/entity/preguntamodelo.entity';
import { SolucionFormula } from '../solucionformula/entity/solucionformula.entity';
import { Tema } from '../tema/entity/tema.entity';
import { AccesoGrupalService } from './acceso-grupal.service';
import type { GuardarSeleccionPresencialDto } from './dto/seleccion-presencial.dto';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import {
  AsignacionPreguntaGrupal,
  CriterioGrupal,
  SeleccionPreguntaGrupal,
  SnapshotPreguntaGrupal,
} from './entity/examen-presencial.entity';
import { RendicionPresencialGrupal } from './entity/rendicion-presencial.entity';
import {
  presencialIniciado,
  problemasDeDisponibilidad,
  repartirEquipo,
} from './seleccion-presencial.utils';

function barajar<T>(lista: readonly T[]): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

const puntajeDeBanco = (p: Pregunta) =>
  p.incisos.reduce((total, i) => total + Number(i.puntaje_max), 0);

/**
 * Selección de preguntas del examen grupal presencial: configuración,
 * disponibilidad, snapshot y asignaciones.
 */
@Injectable()
export class SeleccionPresencialService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly acceso: AccesoGrupalService,
    private readonly imagenes: AlmacenImagenesPregunta,
  ) {}

  async obtener(docenteId: number, evaluacionId: number) {
    const evaluacion = await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const manager = this.dataSource.manager;
    const where = { evaluacion_grupal_id: evaluacionId };
    const [criterios, elegidas, banco] = await Promise.all([
      manager.find(CriterioGrupal, { where, order: { criterio_grupal_id: 'ASC' } }),
      manager.find(SeleccionPreguntaGrupal, { where }),
      this.banco(manager, evaluacion),
    ]);

    return {
      formato: evaluacion.formato,
      distribucion: evaluacion.distribucion,
      modo_seleccion: evaluacion.modo_seleccion,
      iniciado: presencialIniciado(evaluacion),
      criterios,
      preguntas: elegidas.map((e) => e.pregunta_id),
      temas: banco.temas.map((t) => ({ tema_id: t.tema_id, nombre: t.nombre_tema })),
      banco: banco.preguntas.map((p) => ({
        pregunta_id: p.pregunta_id,
        tema_id: p.tema_id,
        dificultad: p.dificultad,
        enunciado: p.enunciado,
        puntaje: puntajeDeBanco(p),
      })),
    };
  }

  /** Convierte un borrador en examen presencial y reemplaza su selección. */
  async guardar(docenteId: number, evaluacionId: number, dto: GuardarSeleccionPresencialDto) {
    const alcances = new Set(dto.criterios.map((c) => c.alcance));
    const esperado =
      dto.distribucion === 'mixta' ? ['compartida', 'individual'] : [dto.distribucion];
    if (alcances.size !== esperado.length || !esperado.every((a) => alcances.has(a as never))) {
      throw new BadRequestException('Los criterios no corresponden a la distribución elegida.');
    }

    await this.dataSource.transaction(async (manager) => {
      const evaluacion = await this.bloquear(manager, docenteId, evaluacionId);
      if (evaluacion.estado !== 'borrador') {
        throw new ConflictException('Vuelve la evaluación a borrador para cambiar las preguntas.');
      }

      const banco = await this.banco(manager, evaluacion);
      const temas = new Set(banco.temas.map((t) => t.tema_id));
      if (dto.criterios.some((c) => !temas.has(c.tema_id))) {
        throw new BadRequestException('Hay temas que no pertenecen a la materia.');
      }
      const preguntas = dto.modo_seleccion === 'manual' ? (dto.preguntas ?? []) : [];
      const validas = new Set(banco.preguntas.map((p) => p.pregunta_id));
      if (preguntas.some((id) => !validas.has(id))) {
        throw new BadRequestException('Hay preguntas que no están disponibles en esta materia.');
      }

      const where = { evaluacion_grupal_id: evaluacionId };
      await manager.delete(CriterioGrupal, where);
      await manager.delete(SeleccionPreguntaGrupal, where);
      await manager.insert(
        CriterioGrupal,
        dto.criterios.map((c) => ({
          ...where,
          alcance: c.alcance,
          tema_id: c.tema_id,
          dificultad: c.dificultad ?? null,
          cantidad: c.cantidad,
          puntaje: c.puntaje?.toFixed(2) ?? null,
        })),
      );
      if (preguntas.length > 0) {
        await manager.insert(
          SeleccionPreguntaGrupal,
          preguntas.map((pregunta_id) => ({ ...where, pregunta_id })),
        );
      }
      await manager.update(EvaluacionGrupal, where, {
        formato: 'presencial',
        modalidad: 'preguntas',
        evaluacion_pares: false,
        distribucion: dto.distribucion,
        modo_seleccion: dto.modo_seleccion,
      });
    });

    return this.obtener(docenteId, evaluacionId);
  }

  /** Lo que impide publicar por el lado de las preguntas. */
  async problemas(evaluacion: EvaluacionGrupal, manager = this.dataSource.manager) {
    return (await this.revisar(manager, evaluacion)).problemas;
  }

  /** Congela las preguntas, las reparte y publica, todo o nada. */
  async publicar(docenteId: number, evaluacionId: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const evaluacion = await this.bloquear(manager, docenteId, evaluacionId);
      if (evaluacion.estado !== 'borrador') {
        throw new ConflictException('La evaluación ya está publicada');
      }

      const { problemas, criterios, candidatas, equipos } = await this.revisar(
        manager,
        evaluacion,
        true,
      );
      const enEquipo = new Set([...equipos.values()].flat());
      const inscritos = await this.acceso.estudiantesDelParalelo(evaluacion.paralelo_id, manager);
      if (equipos.size === 0 || inscritos.some((e) => !enEquipo.has(e.estudiante_id))) {
        problemas.push('Todos los estudiantes inscritos deben tener equipo.');
      }
      if (problemas.length > 0) {
        throw new ConflictException({
          statusCode: 409,
          error: 'Conflict',
          message: 'Faltan datos para publicar la evaluación',
          problemas,
        });
      }

      const repartos = [...equipos].map(([equipo, estudiantes]) => ({
        equipo,
        reparto: repartirEquipo(criterios, candidatas, estudiantes, barajar),
      }));
      const usadas = new Set(repartos.flatMap((r) => r.reparto.map((x) => x.pregunta_id)));
      const porId = new Map(candidatas.map((p) => [p.pregunta_id, p]));
      const snapshots = new Map<number, number>();

      for (const id of usadas) {
        const guardado = await manager.save(
          manager.create(SnapshotPreguntaGrupal, {
            evaluacion_grupal_id: evaluacionId,
            pregunta_id: id,
            contenido: await this.copiaCompleta(manager, porId.get(id) as Pregunta),
          }),
        );
        snapshots.set(id, guardado.snapshot_id);
      }

      await manager.insert(
        AsignacionPreguntaGrupal,
        repartos.flatMap(({ equipo, reparto }) =>
          reparto.map((r) => ({
            evaluacion_grupal_id: evaluacionId,
            equipo_grupal_id: equipo,
            estudiante_id: r.estudiante_id,
            snapshot_id: snapshots.get(r.pregunta_id) as number,
            orden: r.orden,
            puntaje:
              r.criterio.puntaje ?? puntajeDeBanco(porId.get(r.pregunta_id) as Pregunta).toFixed(2),
          })),
        ),
      );
      const intentos = new Map<
        string,
        {
          evaluacion_grupal_id: number;
          equipo_grupal_id: number;
          estudiante_id: number | null;
          alcance: 'compartida' | 'individual';
          estado: 'en_curso';
          iniciada_en: Date;
        }
      >();
      for (const { equipo, reparto } of repartos) {
        for (const asignacion of reparto) {
          const alcance = asignacion.estudiante_id === null ? 'compartida' : 'individual';
          const clave = `${equipo}:${alcance}:${asignacion.estudiante_id ?? ''}`;
          if (!intentos.has(clave)) {
            intentos.set(clave, {
              evaluacion_grupal_id: evaluacionId,
              equipo_grupal_id: equipo,
              estudiante_id: asignacion.estudiante_id,
              alcance,
              estado: 'en_curso',
              iniciada_en: evaluacion.disponible_desde as Date,
            });
          }
        }
      }
      if (intentos.size > 0) {
        await manager.insert(RendicionPresencialGrupal, [...intentos.values()]);
      }
      await manager.update(
        EvaluacionGrupal,
        { evaluacion_grupal_id: evaluacionId },
        { estado: 'publicada', equipos_bloqueados: true },
      );
    });
  }

  /** Antes del inicio se puede volver a borrador; se descarta el reparto. */
  async despublicar(docenteId: number, evaluacionId: number): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const evaluacion = await this.bloquear(manager, docenteId, evaluacionId);
      if (presencialIniciado(evaluacion)) {
        throw new ConflictException('El examen ya inició: no se pueden cambiar las preguntas.');
      }
      const where = { evaluacion_grupal_id: evaluacionId };
      await manager.delete(AsignacionPreguntaGrupal, where);
      await manager.delete(SnapshotPreguntaGrupal, where);
      await manager.update(EvaluacionGrupal, where, {
        estado: 'borrador',
        equipos_bloqueados: false,
      });
    });
  }

  /** Vista del docente. Lee solo lo persistido: nunca vuelve a sortear. */
  async asignaciones(docenteId: number, evaluacionId: number) {
    await this.acceso.evaluacionDelDocente(docenteId, evaluacionId);
    const where = { evaluacion_grupal_id: evaluacionId };
    const [asignaciones, snapshots] = await Promise.all([
      this.dataSource.manager.find(AsignacionPreguntaGrupal, {
        where,
        order: { equipo_grupal_id: 'ASC', estudiante_id: 'ASC', orden: 'ASC' },
      }),
      this.dataSource.manager.find(SnapshotPreguntaGrupal, { where }),
    ]);
    const preguntas = snapshots.map((s) => ({
      snapshot_id: s.snapshot_id,
      // Las imágenes en base64 no viajan en este listado.
      ...(JSON.parse(
        JSON.stringify(s.contenido, (clave, valor) => (clave === 'datos_base64' ? undefined : valor)),
      ) as object),
    }));

    return { asignaciones, preguntas };
  }

  /** Copia la configuración (no el snapshot) al duplicar. */
  async copiarSeleccion(manager: EntityManager, origenId: number, destinoId: number) {
    const where = { evaluacion_grupal_id: origenId };
    const criterios = await manager.find(CriterioGrupal, { where });
    const elegidas = await manager.find(SeleccionPreguntaGrupal, { where });
    if (criterios.length > 0) {
      await manager.insert(
        CriterioGrupal,
        criterios.map(({ criterio_grupal_id: _id, ...c }) => ({
          ...c,
          evaluacion_grupal_id: destinoId,
        })),
      );
    }
    if (elegidas.length > 0) {
      await manager.insert(
        SeleccionPreguntaGrupal,
        elegidas.map((e) => ({ pregunta_id: e.pregunta_id, evaluacion_grupal_id: destinoId })),
      );
    }
  }

  private async bloquear(manager: EntityManager, docenteId: number, evaluacionId: number) {
    await manager.findOne(EvaluacionGrupal, {
      where: { evaluacion_grupal_id: evaluacionId },
      lock: { mode: 'pessimistic_write' },
    });
    return this.acceso.evaluacionDelDocente(docenteId, evaluacionId, manager);
  }

  /** Temas y preguntas activas (con puntaje válido) de la materia del paralelo. */
  private async banco(manager: EntityManager, evaluacion: EvaluacionGrupal, bloquear = false) {
    const paralelo = await manager.findOneOrFail(Paralelo, {
      where: { paralelo_id: evaluacion.paralelo_id },
      relations: { materia: true },
    });
    const temas = await manager.find(Tema, {
      where: { materia_id: paralelo.materia.materia_id },
      order: { tema_id: 'ASC' },
    });
    if (temas.length === 0) return { temas, preguntas: [] as Pregunta[] };

    const where = { tema_id: In(temas.map((t) => t.tema_id)), activo: true };
    // Mismo bloqueo que usa la edición del banco: la copia queda consistente.
    if (bloquear) {
      await manager.find(Pregunta, {
        where,
        order: { pregunta_id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
    }
    const preguntas = await manager.find(Pregunta, {
      where,
      relations: { incisos: true },
      order: { pregunta_id: 'ASC', incisos: { letra: 'ASC' } },
    });

    return { temas, preguntas: preguntas.filter((p) => puntajeDeBanco(p) > 0) };
  }

  private async revisar(manager: EntityManager, evaluacion: EvaluacionGrupal, bloquear = false) {
    const where = { evaluacion_grupal_id: evaluacion.evaluacion_grupal_id };
    const criterios = await manager.find(CriterioGrupal, {
      where,
      order: { criterio_grupal_id: 'ASC' },
    });
    const elegidas = await manager.find(SeleccionPreguntaGrupal, { where });
    const integrantes = await manager.find(EquipoIntegrante, { where });
    const banco = await this.banco(manager, evaluacion, bloquear);

    const equipos = new Map<number, number[]>();
    for (const i of integrantes) {
      equipos.set(i.equipo_grupal_id, [...(equipos.get(i.equipo_grupal_id) ?? []), i.estudiante_id]);
    }
    const conjunto = new Set(elegidas.map((e) => e.pregunta_id));
    const candidatas =
      evaluacion.modo_seleccion === 'manual'
        ? banco.preguntas.filter((p) => conjunto.has(p.pregunta_id))
        : banco.preguntas;
    const nombres = new Map(banco.temas.map((t) => [t.tema_id, t.nombre_tema]));
    const mayor = Math.max(1, ...[...equipos.values()].map((e) => e.length));

    const problemas = problemasDeDisponibilidad(
      criterios,
      candidatas,
      mayor,
      (id) => nombres.get(id) ?? `#${id}`,
    );
    if (criterios.length === 0) problemas.push('Configura las preguntas del examen.');
    if (criterios.some((c) => !nombres.has(c.tema_id))) {
      problemas.push('Algún tema ya no pertenece a la materia del paralelo.');
    }
    return { problemas, criterios, candidatas, equipos };
  }

  /** Enunciado, incisos, opciones, soluciones, recursos y modelos de fórmulas. */
  private async copiaCompleta(
    manager: EntityManager,
    base: Pregunta,
  ): Promise<Record<string, unknown>> {
    const pregunta = await manager.findOneOrFail(Pregunta, {
      where: { pregunta_id: base.pregunta_id },
      relations: {
        tema: true,
        recursos: true,
        incisos: { opciones: true, solucion: true, solucionesOpcion: true, solucionesTexto: true },
      },
      relationLoadStrategy: 'query',
    });
    const formulas = await manager.find(SolucionFormula, {
      where: { pregunta_id: base.pregunta_id },
      relations: { formula: true },
    });
    const vinculos = await manager.find(PreguntaModelo, {
      where: { pregunta_id: base.pregunta_id },
    });
    const modelos = vinculos.length
      ? await manager.find(Modelo, {
          where: { modelo_id: In(vinculos.map((v) => v.modelo_id)) },
          relations: { formulas: { formula: true } },
        })
      : [];
    const recursos = await Promise.all(
      pregunta.recursos.map(async (r) => ({
        recurso: r.recurso,
        tipo: r.tipo,
        contenido: r.contenido,
        mime_type: r.mime_type,
        nombre_original: r.nombre_original,
        // La imagen se copia dentro del snapshot: sobrevive al borrado del original.
        datos_base64:
          r.tipo === 'imagen' ? (await this.imagenes.leer(r.recurso)).toString('base64') : null,
      })),
    );

    return {
      pregunta_id: pregunta.pregunta_id,
      tema_id: pregunta.tema_id,
      tema: pregunta.tema.nombre_tema,
      enunciado: pregunta.enunciado,
      explicacion: pregunta.explicacion,
      dificultad: pregunta.dificultad,
      requiere_procedimiento: pregunta.requiere_procedimiento,
      incisos: [...pregunta.incisos]
        .sort((a, b) => a.letra.localeCompare(b.letra))
        .map((i) => ({
          letra: i.letra,
          enunciado: i.enunciado_inciso,
          tipo_respuesta: i.tipo_respuesta,
          puntaje_max: i.puntaje_max,
          opciones: [...(i.opciones ?? [])]
            .sort((a, b) => a.nro_opcion - b.nro_opcion)
            .map((o) => ({ nro_opcion: o.nro_opcion, texto: o.texto_opcion })),
          opciones_correctas: (i.solucionesOpcion ?? []).map((s) => s.nro_opcion),
          respuestas_aceptadas: (i.solucionesTexto ?? []).map((s) => s.respuesta_aceptada),
          solucion: i.solucion
            ? {
                valor_correcto: i.solucion.valor_correcto,
                tolerancia: i.solucion.tolerancia,
                rubrica: i.solucion.rubrica,
              }
            : null,
          formulas: formulas
            .filter((f) => f.letra === i.letra)
            .map((f) => ({ formula_id: f.formula_id, expresion: f.formula.expresion })),
        })),
      recursos,
      modelos: modelos.map((m) => ({
        modelo_id: m.modelo_id,
        nombre: m.nombre,
        descripcion: m.descripcion,
        variables: m.variables,
        formulas: m.formulas.map((f) => ({
          formula_id: f.formula_id,
          expresion: f.formula.expresion,
        })),
      })),
    };
  }
}
