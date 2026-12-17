import { CuotaCodigoException } from '../programacion/cuota-codigo.service';
import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import type { ConfigService } from '@nestjs/config';
import type { DataSource } from 'typeorm';
import type { OnlineCompilerService, ResultadoConsolaCodigo, SolicitudCodigo } from '../programacion/onlinecompiler.service';
import { EntregaCodigo } from '../programacion/entity/entrega-codigo.entity';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import { Inciso } from '../inciso/entity/inciso.entity';
import { AsignacionPregunta } from '../asignacionpregunta/entity/asignacionpregunta.entity';
import { Examen } from './entity/examen.entity';
import type { RevisionCalificacionesService } from './revision-calificaciones.service';
import { CorreccionCodigoWorker } from './correccion-codigo.worker';

function preparar() {
  const entrega = Object.assign(new EntregaCodigo(), {
    examen_id: 1, estudiante_id: 2, pregunta_id: 3, letra: 'a',
    borrador: { lenguaje: 'python3', codigo: 'print(1)' },
    configuracion: { lenguajes_permitidos: ['python3'], codigo_inicial: {}, casos: [
      { entrada: '1', salida_esperada: '1', peso: 40, es_publico: true },
      { entrada: '2', salida_esperada: '2', peso: 60, es_publico: false },
    ] }, puntaje_max: '1.00', estado: 'pendiente', motivo: null, resultados: [], intentos: 0,
    siguiente_intento_en: new Date(0), lease_token: null, lease_hasta: null, porcentaje: null, calificado_en: null,
  }) as EntregaCodigo;
  const examen = { estado: 'publicado', calificaciones_revisadas_en: null as Date | null, resultados_publicados_en: null as Date | null };
  const rendicion = { estado: 'enviada' };
  const respuesta = { estado_correccion: 'pendiente', puntaje_obtenido: null as string | null, retroalimentacion: null as string | null };
  let enTransaccion = false, llamadas = 0, recalculos = 0, habilitado = true;
  let motor = async (_s: SolicitudCodigo): Promise<ResultadoConsolaCodigo> => ({ compilador: 'python-3.14', estado: 'success', salida: '1\n', errores: '', codigo_salida: 0, tiempo_segundos: null, memoria_kb: null, truncado: false });
  const repoEntrega = {
    createQueryBuilder: () => {
      let reserva = false;
      const qb = { addSelect: () => qb, where: (w: unknown) => { reserva = typeof w === 'string'; return qb; }, orderBy: () => qb, addOrderBy: () => qb, limit: () => qb, setLock: () => qb, setOnLocked: () => qb,
        getOne: async () => {
          strictEqual(enTransaccion, true);
          if (reserva && !(entrega.estado === 'pendiente' && entrega.siguiente_intento_en <= new Date() || entrega.estado === 'procesando' && entrega.lease_hasta && entrega.lease_hasta <= new Date())) return null;
          return { ...entrega };
        } };
      return qb;
    }, update: async (_clave: unknown, cambio: Partial<EntregaCodigo>) => { Object.assign(entrega, cambio); },
  };
  const repos = new Map<unknown, unknown>([
    [EntregaCodigo, repoEntrega], [Examen, { findOne: async () => examen }], [Rendicion, { findOne: async () => rendicion }],
    [RespuestaInciso, { findOne: async () => respuesta, update: async (_k: unknown, cambio: unknown) => Object.assign(respuesta, cambio) }],
    [Inciso, { findOneBy: async () => ({ tipo_respuesta: 'codigo', puntaje_max: '1.00' }) }], [AsignacionPregunta, { findOneBy: async () => ({ pregunta_id: 3 }) }],
  ]);
  const manager = { getRepository: (e: unknown) => { if (!repos.has(e)) throw new Error('Repositorio no simulado'); return repos.get(e); } };
  const ds = { transaction: async (fn: (m: typeof manager) => Promise<unknown>) => {
    strictEqual(enTransaccion, false); enTransaccion = true;
    try { return await fn(manager); } finally { enTransaccion = false; }
  } };
  const worker = new CorreccionCodigoWorker(ds as unknown as DataSource, { get: () => String(habilitado) } as unknown as ConfigService,
    { corregirCaso: async (_p: unknown, s: SolicitudCodigo) => { strictEqual(enTransaccion, false); llamadas++; return motor(s); } } as unknown as OnlineCompilerService,
    { recalcularRendicion: async () => { strictEqual(enTransaccion, true); recalculos++; } } as unknown as RevisionCalificacionesService);
  return { worker, entrega, examen, respuesta, setMotor: (fn: typeof motor) => { motor = fn; }, deshabilitar: () => { habilitado = false; }, llamadas: () => llamadas, recalculos: () => recalculos };
}

describe('Worker de corrección de programación', () => {
  it('persiste cada caso y solo califica al completar todos, fuera del lock de ejecución', async () => {
    const s = preparar();
    await s.worker.procesarCiclo();
    strictEqual(s.entrega.estado, 'pendiente'); deepStrictEqual(s.entrega.resultados, [{ orden: 1, estado: 'correcto' }]);
    strictEqual(s.respuesta.puntaje_obtenido, null); strictEqual(s.recalculos(), 0);
    await s.worker.procesarCiclo();
    strictEqual(s.entrega.estado, 'calificada'); strictEqual(s.entrega.porcentaje, 40);
    strictEqual(s.respuesta.puntaje_obtenido, '0.40'); strictEqual(s.respuesta.estado_correccion, 'automatica'); strictEqual(s.recalculos(), 1);
    await s.worker.procesarCiclo(); strictEqual(s.llamadas(), 2);
  });
  it('no gasta ejecuciones cuando no hay código', async () => {
    const s = preparar(); s.entrega.borrador = null;
    await s.worker.procesarCiclo(); strictEqual(s.llamadas(), 0); strictEqual(s.entrega.estado, 'calificada'); strictEqual(s.respuesta.puntaje_obtenido, '0.00');
  });
  it('reintenta fallos del proveedor sin otorgar cero y luego exige revisión', async () => {
    const s = preparar(); s.setMotor(async () => { throw new Error('motor caído'); });
    for (let i = 0; i < 3; i++) { s.entrega.siguiente_intento_en = new Date(0); await s.worker.procesarCiclo(); strictEqual(s.respuesta.puntaje_obtenido, null); }
    strictEqual(s.entrega.estado, 'requiere_revision'); strictEqual(s.entrega.motivo, 'motor_no_disponible'); strictEqual(s.recalculos(), 0);
  });
  it('aplaza una cuota agotada sin consumir intentos ni calificar', async () => {
    const s = preparar(); s.setMotor(async () => { throw new CuotaCodigoException(); });
    await s.worker.procesarCiclo();
    strictEqual(s.entrega.estado, 'pendiente'); strictEqual(s.entrega.intentos, 0);
    strictEqual(s.respuesta.puntaje_obtenido, null); strictEqual(s.entrega.resultados.length, 0);
    strictEqual(s.entrega.siguiente_intento_en > new Date(), true);
  });
  it('recupera una reserva vencida', async () => {
    const s = preparar(); Object.assign(s.entrega, { estado: 'procesando', lease_token: 'anterior', lease_hasta: new Date(0), intentos: 1 });
    await s.worker.procesarCiclo(); strictEqual(s.llamadas(), 1); strictEqual(s.entrega.estado, 'pendiente'); strictEqual(s.entrega.resultados.length, 1);
  });
  it('descarta el resultado de una reserva reemplazada', async () => {
    const s = preparar(); s.setMotor(async () => { s.entrega.lease_token = 'nueva-reserva'; return { compilador: 'python-3.14', estado: 'success', salida: '1', errores: '', codigo_salida: 0, tiempo_segundos: null, memoria_kb: null, truncado: false }; });
    await s.worker.procesarCiclo(); strictEqual(s.entrega.lease_token, 'nueva-reserva'); strictEqual(s.entrega.resultados.length, 0); strictEqual(s.respuesta.puntaje_obtenido, null);
  });
  it('no sobrescribe la valoración humana', async () => {
    const s = preparar(); s.respuesta.estado_correccion = 'manual'; s.respuesta.puntaje_obtenido = '0.75';
    await s.worker.procesarCiclo(); strictEqual(s.entrega.motivo, 'revision_manual'); strictEqual(s.respuesta.puntaje_obtenido, '0.75'); strictEqual(s.recalculos(), 0);
  });
  it('no modifica notas confirmadas', async () => {
    const s = preparar(); s.examen.calificaciones_revisadas_en = new Date();
    await s.worker.procesarCiclo(); strictEqual(s.entrega.motivo, 'rendicion_no_editable'); strictEqual(s.respuesta.puntaje_obtenido, null);
  });
  it('permanece deshabilitado sin habilitación explícita', async () => {
    const s = preparar(); s.deshabilitar(); await s.worker.procesarCiclo(); strictEqual(s.llamadas(), 0); strictEqual(s.entrega.intentos, 0);
  });
});
