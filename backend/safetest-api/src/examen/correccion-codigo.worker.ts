import { CuotaCodigoException } from '../programacion/cuota-codigo.service';
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { EntregaCodigo } from '../programacion/entity/entrega-codigo.entity';
import { OnlineCompilerService } from '../programacion/onlinecompiler.service';
import { clasificarResultadoNativo, porcentajeCodigo, prepararCorreccionCodigo, type CasoCorregidoCodigo, type MotivoWorkerCodigo } from '../programacion/correccion-codigo';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import { Inciso } from '../inciso/entity/inciso.entity';
import { AsignacionPregunta } from '../asignacionpregunta/entity/asignacionpregunta.entity';
import { formatearPuntaje } from '../reglacorreccion/correccion-puntaje';
import { Examen } from './entity/examen.entity';
import { RevisionCalificacionesService } from './revision-calificaciones.service';

const MAX_INTENTOS = 3;
const INTERVALO = 10_000;
const LEASE_MS = 90_000;
function clave(e: EntregaCodigo) {
  return { examen_id: e.examen_id, estudiante_id: e.estudiante_id, pregunta_id: e.pregunta_id, letra: e.letra };
}
const LIBERAR = { lease_token: null, lease_hasta: null };

/** Un caso por ciclo. Las llamadas al proveedor nunca ocurren con locks de BD. */
@Injectable()
export class CorreccionCodigoWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CorreccionCodigoWorker.name);
  private intervalo: ReturnType<typeof setInterval> | null = null;
  private ejecutando = false;
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    private readonly motor: OnlineCompilerService,
    private readonly revision: RevisionCalificacionesService,
  ) {}
  onModuleInit(): void {
    if (this.config.get<string>('PROGRAMACION_CORRECCION_AUTOMATICA') !== 'true') return;
    this.intervalo = setInterval(() => void this.procesarCiclo(), INTERVALO);
    void this.procesarCiclo();
  }
  onModuleDestroy(): void {
    if (this.intervalo !== null) clearInterval(this.intervalo);
    this.intervalo = null;
  }
  async procesarCiclo(): Promise<void> {
    if (this.ejecutando || this.config.get<string>('PROGRAMACION_CORRECCION_AUTOMATICA') !== 'true') return;
    this.ejecutando = true;
    try {
      const entrega = await this.reservar();
      if (entrega) await this.procesar(entrega);
    } catch {
      // No registrar código, datos de prueba, errores crudos del proveedor ni SQL con parámetros.
      this.logger.error('No se pudo completar el ciclo de corrección de programación. La reserva vencida podrá recuperarse.');
    } finally {
      this.ejecutando = false;
    }
  }
  private async reservar(): Promise<EntregaCodigo | null> {
    return this.dataSource.transaction(async manager => {
      const repo = manager.getRepository(EntregaCodigo);
      const entrega = await repo.createQueryBuilder('e')
        .addSelect(['e.borrador', 'e.configuracion', 'e.resultados', 'e.lease_token'])
        .where(`(e.estado = 'pendiente' AND e.siguiente_intento_en <= CURRENT_TIMESTAMP) OR (e.estado = 'procesando' AND e.lease_hasta <= CURRENT_TIMESTAMP)`)
        .orderBy('e.siguiente_intento_en', 'ASC').addOrderBy('e.entregado_en', 'ASC')
        .limit(1).setLock('pessimistic_write').setOnLocked('skip_locked').getOne();
      if (!entrega) return null;
      if (entrega.intentos >= MAX_INTENTOS) {
        await repo.update(clave(entrega), { estado: 'requiere_revision', motivo: 'motor_no_disponible', ...LIBERAR });
        return null;
      }
      const reserva = { estado: 'procesando' as const, lease_token: randomUUID(),
        lease_hasta: new Date(Date.now() + LEASE_MS), intentos: entrega.intentos + 1 };
      await repo.update(clave(entrega), reserva);
      Object.assign(entrega, reserva);
      return entrega;
    });
  }
  private async procesar(entrega: EntregaCodigo): Promise<void> {
    let datos: ReturnType<typeof prepararCorreccionCodigo>;
    try {
      datos = prepararCorreccionCodigo(entrega.configuracion, entrega.borrador, entrega.puntaje_max, entrega.resultados);
    } catch {
      await this.persistir(entrega, null, 'datos_invalidos');
      return;
    }
    if (!datos.borrador || !datos.borrador.codigo.trim()) {
      const resultados = datos.configuracion.casos.map((_, i): CasoCorregidoCodigo => ({ orden: i + 1, estado: 'sin_respuesta' }));
      await this.persistir(entrega, resultados);
      return;
    }
    const resultados = datos.resultados;
    const caso = datos.configuracion.casos[resultados.length];
    if (!caso) { await this.persistir(entrega, resultados); return; }
    let estado: CasoCorregidoCodigo['estado'] | null = null;
    try {
      const resultado = await this.motor.corregirCaso(datos.configuracion.lenguajes_permitidos, { ...datos.borrador, entrada: caso.entrada });
      estado = clasificarResultadoNativo(caso, resultado);
    } catch (error) {
      if (error instanceof CuotaCodigoException) {
        await this.persistir(entrega, null, undefined, true);
        return;
      }
      // HTTP 429, timeout de transporte, respuesta inválida, API caída: no son notas.
    }
    if (estado === null) { await this.persistir(entrega, null); return; }
    await this.persistir(entrega, [...resultados, { orden: resultados.length + 1, estado }]);
  }
  private async persistir(entrega: EntregaCodigo, resultados: CasoCorregidoCodigo[] | null, motivo?: MotivoWorkerCodigo, aplazarPorCuota = false): Promise<void> {
    await this.dataSource.transaction(async manager => {
      // Mismo orden que la revisión docente: examen -> rendición -> entrega -> respuesta.
      const examen = await manager.getRepository(Examen).findOne({ where: { examen_id: entrega.examen_id }, lock: { mode: 'pessimistic_write' } });
      const rendicion = await manager.getRepository(Rendicion).findOne({ where: { examen_id: entrega.examen_id, estudiante_id: entrega.estudiante_id }, lock: { mode: 'pessimistic_write' } });
      const repo = manager.getRepository(EntregaCodigo);
      const actual = await repo.createQueryBuilder('e').addSelect('e.lease_token').where(clave(entrega)).setLock('pessimistic_write').getOne();
      // Fencing token: una ejecución antigua no puede escribir tras una nueva reserva.
      if (!actual || actual.estado !== 'procesando' || actual.lease_token !== entrega.lease_token) return;
      const revisar = async (razon: MotivoWorkerCodigo) => {
        await repo.update(clave(entrega), { estado: 'requiere_revision', motivo: razon, ...LIBERAR });
      };
      if (!examen || examen.estado !== 'publicado' || examen.calificaciones_revisadas_en !== null || examen.resultados_publicados_en !== null || !rendicion || !['enviada','corregida'].includes(rendicion.estado)) {
        await revisar('rendicion_no_editable'); return;
      }
      const respuesta = await manager.getRepository(RespuestaInciso).findOne({ where: clave(entrega), lock: { mode: 'pessimistic_write' } });
      if (!respuesta || respuesta.estado_correccion !== 'pendiente' || respuesta.puntaje_obtenido !== null) { await revisar('revision_manual'); return; }
      if (motivo) { await revisar(motivo); return; }
      if (aplazarPorCuota) {
        // No hubo ejecución externa: no consumir uno de los intentos de corrección.
        await repo.update(clave(entrega), { estado: 'pendiente', ...LIBERAR,
          intentos: Math.max(0, actual.intentos - 1), siguiente_intento_en: new Date(Date.now() + 60_000) });
        return;
      }
      if (resultados === null) {
        if (actual.intentos >= MAX_INTENTOS) { await revisar('motor_no_disponible'); return; }
        await repo.update(clave(entrega), { estado: 'pendiente', ...LIBERAR, siguiente_intento_en: new Date(Date.now() + 30_000 * actual.intentos) });
        return;
      }
      const datos = prepararCorreccionCodigo(entrega.configuracion, entrega.borrador, entrega.puntaje_max, resultados);
      const porcentaje = porcentajeCodigo(datos.configuracion, datos.resultados);
      if (porcentaje === null) {
        await repo.update(clave(entrega), { estado: 'pendiente', ...LIBERAR, resultados: datos.resultados, intentos: 0, siguiente_intento_en: new Date() });
        return;
      }
      // Confirmar que la referencia del banco no cambió. La nota usa el snapshot congelado.
      const inciso = await manager.getRepository(Inciso).findOneBy({ pregunta_id: entrega.pregunta_id, letra: entrega.letra });
      const asignacion = await manager.getRepository(AsignacionPregunta).findOneBy({ examen_id: entrega.examen_id, estudiante_id: entrega.estudiante_id, pregunta_id: entrega.pregunta_id });
      if (!asignacion || !inciso || inciso.tipo_respuesta !== 'codigo' || Number(inciso.puntaje_max) !== datos.maximo) { await revisar('datos_invalidos'); return; }
      await this.calificar(manager, entrega, rendicion, datos.maximo, porcentaje);
      await repo.update(clave(entrega), { estado: 'calificada', ...LIBERAR, resultados: datos.resultados, intentos: 0, porcentaje, calificado_en: new Date() });
    });
  }
  private async calificar(manager: EntityManager, entrega: EntregaCodigo, rendicion: Rendicion, maximo: number, porcentaje: number): Promise<void> {
    await manager.getRepository(RespuestaInciso).update(clave(entrega), {
      estado_correccion: 'automatica', puntaje_obtenido: formatearPuntaje(maximo * porcentaje / 100),
      retroalimentacion: 'Corrección automática de programación.',
    });
    // No invocar el corrector inicial: volvería a congelar entregas y borrar revisiones.
    await this.revision.recalcularRendicion(manager, rendicion);
  }
}
