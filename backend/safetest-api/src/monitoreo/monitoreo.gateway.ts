
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';

import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { Namespace, Socket } from 'socket.io';

import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { Examen } from '../examen/entity/examen.entity';

export type MotivoActualizacion =
  | 'evento_seguridad'
  | 'desbloqueo_docente'
  | 'inicio_rendicion'
  | 'respuesta_guardada'
  | 'rendicion_finalizada';

function origenPermitido(): string {
  return process.env.FRONTEND_URL ?? 'http://localhost:3000';
}

@WebSocketGateway({
  namespace: '/monitoreo',
  cors: {
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, permitido?: boolean) => void,
    ) => {
      callback(null, !origin || origin === origenPermitido());
    },
    credentials: true,
  },
})
export class MonitoreoGateway
  implements OnGatewayInit, OnGatewayConnection
{
  @WebSocketServer()
  private server?: Namespace;

  constructor(
    private readonly jwtService: JwtService,
    private readonly jwtStrategy: JwtStrategy,
    private readonly dataSource: DataSource,
  ) {}

  afterInit(server: Namespace): void {
    server.use((client, next) => {
      this.autorizarConexion(client)
        .then(() => next())
        .catch(() => {
          next(new Error('Conexión de monitoreo no autorizada'));
        });
    });
  }

  private async autorizarConexion(client: Socket): Promise<void> {
    const origin = client.handshake.headers.origin;

    if (origin && origin !== origenPermitido()) {
      throw new Error('Origen no autorizado');
    }

    const token = client.handshake.auth?.token;
    const examenId = client.handshake.auth?.examenId;

    if (
      typeof token !== 'string' ||
      !Number.isSafeInteger(examenId) ||
      examenId <= 0
    ) {
      throw new Error('Datos de conexión inválidos');
    }

    // Verificamos la firma y expiración del JWT.
    const payload = await this.jwtService.verifyAsync<{
      exp?: number;
    }>(token);

    // Reutilizamos nuestra validación de usuarios activos.
    const usuario = await this.jwtStrategy.validate(payload);

    if (usuario.tipo !== 'docente') {
      throw new Error('Solo los docentes pueden monitorear');
    }

    // Comprobamos que el examen pertenezca al docente.
    const examen = await this.dataSource
      .getRepository(Examen)
      .findOne({
        where: {
          examen_id: examenId,
          docente_id: usuario.id,
        },
        select: {
          examen_id: true,
        },
      });

    if (!examen) {
      throw new Error('Evaluación no autorizada');
    }

    if (
      typeof payload.exp !== 'number' ||
      !Number.isFinite(payload.exp) ||
      payload.exp * 1000 <= Date.now()
    ) {
      throw new Error('Token expirado');
    }

    // Estos datos fueron verificados por el servidor.
    client.data.examenId = examenId;
    client.data.docenteId = usuario.id;
    client.data.expiraEn = payload.exp * 1000;
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const examenId: number = client.data.examenId;
      const expiraEn: number = client.data.expiraEn;

      if (expiraEn <= Date.now()) {
        client.disconnect();
        return;
      }

      await client.join(this.nombreSala(examenId));

      if (!client.connected) return;

      // Evitamos mantener sesiones con tokens expirados.
      const temporizador = setTimeout(() => {
        client.disconnect();
      }, Math.max(0, expiraEn - Date.now()));

      client.once('disconnect', () => {
        clearTimeout(temporizador);
      });

      client.emit('monitoreo:listo', {
        examen_id: examenId,
      });
    } catch {
      client.disconnect();
    }
  }

  notificarCambio(
    examenId: number,
    motivo: MotivoActualizacion,
  ): void {
    this.server?.to(this.nombreSala(examenId)).emit(
      'monitoreo:actualizado',
      {
        examen_id: examenId,
        motivo,
      },
    );
  }

  private nombreSala(examenId: number): string {
    return `examen:${examenId}`;
  }
}