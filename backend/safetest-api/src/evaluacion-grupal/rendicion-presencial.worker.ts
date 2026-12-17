import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';

import { RendicionPresencialService } from './rendicion-presencial.service';

const INTERVALO_CIERRE_MS = 15_000;

@Injectable()
export class RendicionPresencialWorker
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(RendicionPresencialWorker.name);
  private intervalo: ReturnType<typeof setInterval> | null = null;
  private cicloEnCurso = false;

  constructor(private readonly servicio: RendicionPresencialService) {}

  onApplicationBootstrap(): void {
    void this.procesarVencidas();
    this.intervalo = setInterval(() => {
      void this.procesarVencidas();
    }, INTERVALO_CIERRE_MS);
    this.intervalo.unref?.();
  }

  onModuleDestroy(): void {
    if (this.intervalo) clearInterval(this.intervalo);
    this.intervalo = null;
  }

  async procesarVencidas(): Promise<void> {
    if (this.cicloEnCurso) return;
    this.cicloEnCurso = true;
    try {
      await this.servicio.cerrarVencidas();
      await this.servicio.procesarCorreccionesIaPendientes();
    } catch (error) {
      const motivo = error instanceof Error ? error.message : 'Error desconocido';
      this.logger.error(`No se pudieron cerrar rendiciones presenciales vencidas. ${motivo}`);
    } finally {
      this.cicloEnCurso = false;
    }
  }
}
