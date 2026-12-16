import { strictEqual, deepStrictEqual, rejects } from 'node:assert/strict';
import type { DataSource } from 'typeorm';
import { CuotaCodigoException, CuotaCodigoService, cuotaDisponible, type ConsumoCodigo } from './cuota-codigo.service';

function consumo(cambio: Partial<ConsumoCodigo> = {}): ConsumoCodigo {
  return { activas: 0, activas_interactivas: 0, activas_usuario: 0, minuto: 0,
    minuto_interactivo: 0, cinco_segundos_usuario: 0, dia: 0, dia_interactivo: 0,
    dia_usuario: 0, treinta_dias: 0, ...cambio };
}
function montar(c: ConsumoCodigo) {
  const llamadas: string[] = [];
  let transaccion = false;
  const manager = { query: async (sql: string, parametros?: unknown[]) => {
    strictEqual(transaccion, true);
    if (sql.includes('pg_advisory_xact_lock')) llamadas.push('lock');
    else if (sql.startsWith('DELETE')) llamadas.push('limpiar');
    else if (sql.startsWith('SELECT')) { llamadas.push('contar'); return [c]; }
    else if (sql.startsWith('INSERT')) { llamadas.push('reservar'); strictEqual(parametros?.[1], 'estudiante:7'); }
    else throw new Error('SQL inesperado');
    return [];
  } };
  const ds = { transaction: async (nivel: string, fn: (m: typeof manager) => Promise<unknown>) => {
    strictEqual(nivel, 'READ COMMITTED');
    transaccion = true;
    try { return await fn(manager); } finally { transaccion = false; }
  }, query: async (sql: string) => { strictEqual(transaccion, false); strictEqual(sql.includes('SET reserva_hasta = NULL'), true); llamadas.push('liberar'); } };
  return { servicio: new CuotaCodigoService(ds as unknown as DataSource), llamadas };
}

describe('Cuotas persistentes de programación', () => {
  it('autoriza consumo inicial', () => strictEqual(cuotaDisponible(consumo(), false), true));
  it('reserva capacidad para el worker ante carga interactiva', () => {
    const c = consumo({ activas: 3, activas_interactivas: 3, minuto: 16, minuto_interactivo: 16, dia: 1500, dia_interactivo: 1500 });
    strictEqual(cuotaDisponible(c, false), false); strictEqual(cuotaDisponible(c, true), true);
  });
  it('aplica límites globales también al worker', () => {
    for (const c of [consumo({ activas: 4 }), consumo({ minuto: 20 }), consumo({ dia: 2000 }), consumo({ treinta_dias: 60000 })]) {
      strictEqual(cuotaDisponible(c, true), false); strictEqual(cuotaDisponible(c, false), false);
    }
  });
  it('limita usuario, concurrencia y frecuencia', () => {
    for (const c of [consumo({ activas_usuario: 1 }), consumo({ cinco_segundos_usuario: 1 }), consumo({ dia_usuario: 60 })]) strictEqual(cuotaDisponible(c, false), false);
  });
  it('reserva bajo un lock compartido y libera después de la transacción', async () => {
    const { servicio, llamadas } = montar(consumo());
    const id = await servicio.reservar('estudiante:7');
    strictEqual(typeof id, 'string'); await servicio.liberar(id);
    deepStrictEqual(llamadas, ['lock','limpiar','contar','reservar','liberar']);
  });
  it('no inserta si se agotó la cuota', async () => {
    const { servicio, llamadas } = montar(consumo({ minuto: 20 }));
    await rejects(servicio.reservar('estudiante:7'), CuotaCodigoException);
    deepStrictEqual(llamadas, ['lock','limpiar','contar']);
  });
  it('rechaza una identidad no generada por el backend', async () => {
    const { servicio, llamadas } = montar(consumo());
    await rejects(servicio.reservar('usuario:7'));
    deepStrictEqual(llamadas, []);
  });
});
