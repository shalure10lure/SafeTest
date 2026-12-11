import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';

import { Examen } from '../examen/entity/examen.entity';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import { EventoSeguridad } from '../eventoseguridad/entity/eventoseguridad.entity';
import { MonitoreoGateway } from '../monitoreo/monitoreo.gateway';
import { Estudiante } from '../estudiante/entity/estudiante.entity';
import { RendicionService } from '../rendicion/rendicion.service';

export type TipoEventoDetectable = 'pestana_oculta' | 'ventana_sin_foco';

/**
 * HU-43: seguridad orientada a eventos OBSERVABLES por el navegador.
 * El navegador reporta el evento; no es prueba de uso de una aplicación externa.
 * La autoridad para permitir continuar es PostgreSQL, no un estado de React.
 */
@Injectable()
export class SeguridadRendicionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly monitoreo: MonitoreoGateway,
    private readonly rendicionService: RendicionService,
  ) {}

  async registrarEvento(
    examenId: number,
    estudianteId: number,
    tipo: TipoEventoDetectable,
  ) {
    // Validación en tiempo de ejecución, incluso si faltara ValidationPipe global.
    if (tipo !== 'pestana_oculta' && tipo !== 'ventana_sin_foco') {
      throw new BadRequestException('Tipo de evento de seguridad no admitido.');
    }
    const resultado = await this.dataSource.transaction(async (manager) => {
      const examen = await manager.getRepository(Examen).findOne({
        where: { examen_id: examenId },
        select: { examen_id: true, bloquear_primer_cambio_pestana: true },
      });
      if (!examen) {
        throw new NotFoundException('La evaluación no existe.');
      }

      // Serializa el evento con el guardado/finalización de respuestas.
      const rendicion = await manager.getRepository(Rendicion).findOne({
        where: { examen_id: examenId, estudiante_id: estudianteId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!rendicion) {
        throw new NotFoundException('La rendición no está disponible.');
      }

      // Una entrega finalizada nunca vuelve a bloquearse; tampoco se
      // generan múltiples eventos de bloqueo durante una misma restricción.
      if (rendicion.estado !== 'en_curso' || rendicion.bloqueada_seguridad_en !== null) {
        return {
          examen_id: examenId,
          tipo,
          evento_registrado: false,
          bloqueada_seguridad: rendicion.bloqueada_seguridad_en !== null,
          bloqueada_seguridad_en: rendicion.bloqueada_seguridad_en,
        };
      }

      const fecha = new Date();
      await manager.getRepository(EventoSeguridad).insert({
        examen_id: examenId,
        estudiante_id: estudianteId,
        tipo,
        fecha_hora: fecha,
      });

      if (examen.bloquear_primer_cambio_pestana) {
        // El bloqueo y el evento se confirman en la MISMA transacción.
        rendicion.bloqueada_seguridad_en = fecha;
        await manager.getRepository(Rendicion).save(rendicion);
      }

      return {
        examen_id: examenId,
        tipo,
        evento_registrado: true,
        bloqueada_seguridad: rendicion.bloqueada_seguridad_en !== null,
        bloqueada_seguridad_en: rendicion.bloqueada_seguridad_en,
      };
    });

    // Notificar solo después de confirmar la transacción.
    if (resultado.evento_registrado) {
      this.monitoreo.notificarCambio(examenId, 'evento_seguridad');
    }
    return resultado;
  }

  /** Resumen de monitoreo: solo accesible por el docente propietario. */
  async obtenerRendiciones(examenId: number, docenteId: number) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      // Verificar propiedad antes de consultar datos de estudiantes.
      const examen = await manager.getRepository(Examen).findOne({
        where: { examen_id: examenId, docente_id: docenteId },
        select: {
          examen_id: true,
          titulo: true,
          modo_asignacion: true,
          bloquear_primer_cambio_pestana: true,
          duracion_min: true,
          disponible_hasta: true,
        },
      });
      if (!examen) throw new NotFoundException('La evaluación no existe.');

      // Replicar las reglas de asignación de ExamenAccesoService.
      // EXISTS evita duplicar estudiantes inscritos en varios paralelos.
      const consulta = manager.getRepository(Estudiante)
        .createQueryBuilder('estudiante')
        .select(['estudiante.estudiante_id', 'estudiante.nombre_completo'])
        .where('estudiante.activo = true');

      if (examen.modo_asignacion === 'estudiantes') {
        consulta.andWhere(`EXISTS (
          SELECT 1 FROM examen_estudiante ee
          WHERE ee.examen_id = :examenId
            AND ee.estudiante_id = estudiante.estudiante_id
        )`, { examenId });
      } else if (examen.modo_asignacion === 'paralelos') {
        consulta.andWhere(`EXISTS (
          SELECT 1 FROM inscripcion i
          INNER JOIN paralelo_examen pe
            ON pe.paralelo_id = i.paralelo_id
          WHERE pe.examen_id = :examenId
            AND i.estudiante_id = estudiante.estudiante_id
        )`, { examenId });
      } else {
        consulta.andWhere('1 = 0');
      }

      const asignados = await consulta
        .orderBy('estudiante.nombre_completo', 'ASC')
        .getMany();

      const rendiciones = await manager.getRepository(Rendicion).find({
        where: { examen_id: examenId },
        relations: { estudiante: true },
        order: { estudiante_id: 'ASC' },
      });
      const eventos = await manager.getRepository(EventoSeguridad).find({
        where: { examen_id: examenId },
        order: { fecha_hora: 'ASC', evento_id: 'ASC' },
      });

      const eventosPorEstudiante = new Map<number, EventoSeguridad[]>();
      for (const evento of eventos) {
        const lista = eventosPorEstudiante.get(evento.estudiante_id) ?? [];
        lista.push(evento);
        eventosPorEstudiante.set(evento.estudiante_id, lista);
      }

      const idsConRendicion = new Set(rendiciones.map(r => r.estudiante_id));
      const idsAsignados = new Set(asignados.map(e => e.estudiante_id));
      const estudiantesSinIniciar = asignados
        .filter(e => !idsConRendicion.has(e.estudiante_id))
        .map(e => ({
          estudiante_id: e.estudiante_id,
          nombre_completo: e.nombre_completo,
        }));

      // Calcular el avance con la misma lógica que usa el estudiante.
      // La lectura no aplica el bloqueo de acceso de una rendición activa.
      const filas = [];
      const ahora = new Date();
      for (const rendicion of rendiciones) {
        const progreso = await this.rendicionService.obtenerProgresoMonitoreo(
          manager,
          examenId,
          rendicion.estudiante_id,
        );

        const limites: number[] = [];
        if (rendicion.fecha_inicio && examen.duracion_min !== null) {
          limites.push(new Date(rendicion.fecha_inicio).getTime() + examen.duracion_min * 60_000);
        }
        if (examen.disponible_hasta !== null) {
          limites.push(new Date(examen.disponible_hasta).getTime());
        }
        const fechaLimite = limites.length > 0
          ? new Date(Math.min(...limites))
          : null;

        // Solo devolver metadatos y conteos, nunca las respuestas completas.
        filas.push({
          estudiante_id: rendicion.estudiante_id,
          nombre_completo: rendicion.estudiante?.nombre_completo ?? `Estudiante #${rendicion.estudiante_id}`,
          estado: rendicion.estado,
          bloqueada_seguridad_en: rendicion.bloqueada_seguridad_en,
          fecha_inicio: rendicion.fecha_inicio,
          fecha_envio: rendicion.fecha_envio,
          fecha_limite: fechaLimite,
          vencida: rendicion.estado === 'en_curso' && fechaLimite !== null && ahora.getTime() >= fechaLimite.getTime(),
          asignado_actualmente: idsAsignados.has(rendicion.estudiante_id),
          ...progreso,
          eventos: (eventosPorEstudiante.get(rendicion.estudiante_id) ?? []).map(evento => ({
            evento_id: evento.evento_id,
            tipo: evento.tipo,
            fecha_hora: evento.fecha_hora,
          })),
        });
      }

      return {
        examen_id: examenId,
        titulo: examen.titulo,
        bloquear_primer_cambio_pestana: examen.bloquear_primer_cambio_pestana,
        tiempo_servidor: ahora,
        total_asignados: asignados.length,
        estudiantes_sin_iniciar: estudiantesSinIniciar,
        rendiciones: filas,
      };
    });
  }

  async desbloquear(examenId: number, estudianteId: number, docenteId: number) {
    const resultado = await this.dataSource.transaction(async (manager) => {
      const examen = await manager.getRepository(Examen).findOne({
        where: { examen_id: examenId, docente_id: docenteId },
        select: {
          examen_id: true,
          disponible_hasta: true,
          duracion_min: true,
        },
      });
      if (!examen) throw new NotFoundException('La evaluación no existe.');

      const rendicion = await manager.getRepository(Rendicion).findOne({
        where: { examen_id: examenId, estudiante_id: estudianteId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!rendicion) throw new NotFoundException('La rendición no existe.');
      if (rendicion.estado !== 'en_curso') {
        throw new ConflictException('No se puede reabrir una rendición enviada o corregida.');
      }

      const ahora = Date.now();
      const limiteExamen = examen.disponible_hasta
        ? new Date(examen.disponible_hasta).getTime()
        : Infinity;
      const limiteRendicion = rendicion.fecha_inicio && examen.duracion_min !== null
        ? new Date(rendicion.fecha_inicio).getTime() + examen.duracion_min * 60_000
        : Infinity;
      if (ahora >= Math.min(limiteExamen, limiteRendicion)) {
        throw new BadRequestException('El plazo terminó; no es posible desbloquear esta rendición.');
      }
      if (rendicion.bloqueada_seguridad_en === null) {
        return { examen_id: examenId, estudiante_id: estudianteId, desbloqueada: false };
      }

      rendicion.bloqueada_seguridad_en = null;
      await manager.getRepository(Rendicion).save(rendicion);
      await manager.getRepository(EventoSeguridad).insert({
        examen_id: examenId,
        estudiante_id: estudianteId,
        tipo: 'desbloqueo_docente',
        fecha_hora: new Date(),
      });

      return { examen_id: examenId, estudiante_id: estudianteId, desbloqueada: true };
    });

    if (resultado.desbloqueada) {
      this.monitoreo.notificarCambio(examenId, 'desbloqueo_docente');
    }
    return resultado;
  }
}
