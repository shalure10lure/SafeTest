import { HttpException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';

export class CuotaCodigoException extends HttpException {
  constructor() { super('Demasiadas ejecuciones. Intenta de nuevo en unos segundos.', 429); }
}

export interface ConsumoCodigo {
  activas: number; activas_interactivas: number; activas_usuario: number;
  minuto: number; minuto_interactivo: number; cinco_segundos_usuario: number;
  dia: number; dia_interactivo: number; dia_usuario: number; treinta_dias: number;
}
export function cuotaDisponible(c: ConsumoCodigo, worker: boolean): boolean {
  return c.activas < 4 && c.activas_usuario < 1 && c.minuto < 20 &&
    c.cinco_segundos_usuario < 1 && c.dia < 2000 && c.treinta_dias < 60000 &&
    (worker || (c.activas_interactivas < 3 && c.minuto_interactivo < 16 &&
      c.dia_interactivo < 1500 && c.dia_usuario < 60));
}

@Injectable()
export class CuotaCodigoService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Todas las instancias de SafeTest comparten esta reserva. Sin HTTP bajo el lock. */
  async reservar(usuario: string): Promise<string> {
    if (!/^(docente|estudiante):[1-9][0-9]*$/.test(usuario) && usuario !== 'worker:programacion') {
      throw new Error('Identidad de ejecución inválida.');
    }
    return this.ds.transaction('READ COMMITTED', async manager => {
      // Una clave de advisory lock reservada exclusivamente para las cuotas de código.
      await manager.query('SELECT pg_advisory_xact_lock(1797000004, 1)');
      // Ventanas móviles, medidas con el reloj de PostgreSQL después de tomar el lock.
      await manager.query(`DELETE FROM cuota_programacion WHERE creado_en <= statement_timestamp() - interval '30 days'`);
      const [consumo] = await manager.query(`SELECT
        count(*) FILTER (WHERE reserva_hasta > statement_timestamp())::int AS activas,
        count(*) FILTER (WHERE reserva_hasta > statement_timestamp() AND usuario <> 'worker:programacion')::int AS activas_interactivas,
        count(*) FILTER (WHERE reserva_hasta > statement_timestamp() AND usuario = $1)::int AS activas_usuario,
        count(*) FILTER (WHERE creado_en > statement_timestamp() - interval '1 minute')::int AS minuto,
        count(*) FILTER (WHERE creado_en > statement_timestamp() - interval '1 minute' AND usuario <> 'worker:programacion')::int AS minuto_interactivo,
        count(*) FILTER (WHERE creado_en > statement_timestamp() - interval '5 seconds' AND usuario = $1)::int AS cinco_segundos_usuario,
        count(*) FILTER (WHERE creado_en > statement_timestamp() - interval '1 day')::int AS dia,
        count(*) FILTER (WHERE creado_en > statement_timestamp() - interval '1 day' AND usuario <> 'worker:programacion')::int AS dia_interactivo,
        count(*) FILTER (WHERE creado_en > statement_timestamp() - interval '1 day' AND usuario = $1)::int AS dia_usuario,
        count(*)::int AS treinta_dias
        FROM cuota_programacion`, [usuario]) as ConsumoCodigo[];
      if (!consumo || !cuotaDisponible(consumo, usuario === 'worker:programacion')) throw new CuotaCodigoException();
      const id = randomUUID();
      await manager.query(`INSERT INTO cuota_programacion (id, usuario, reserva_hasta) VALUES ($1, $2, statement_timestamp() + interval '90 seconds')`, [id, usuario]);
      return id;
    });
  }

  async liberar(id: string): Promise<void> {
    // Mantener la fila para contabilizar el consumo. Si falla, vence sola.
    await this.ds.query('UPDATE cuota_programacion SET reserva_hasta = NULL WHERE id = $1', [id]);
  }
}
