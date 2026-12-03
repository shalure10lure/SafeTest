
import { BaseService } from "@/services/api/base.service";

export type EstadoInvitacion =
  | "pendiente"
  | "aceptada"
  | "error";

export interface Invitacion {
  invitacion_id: number;
  paralelo_id: number;
  correo_institucional: string;
  estado: EstadoInvitacion;
  fecha_creacion: string;
  fecha_envio: string | null;
  fecha_expiracion: string;
}

export interface CrearInvitacionDto {
  correo_institucional: string;
}

export interface CrearInvitacionResponse {
  invitacion_id: number;
  correo_institucional: string;
  estado: EstadoInvitacion;
  fecha_creacion: string;
  fecha_envio: string | null;
  message: string;
}

export interface CrearInvitacionesLoteResponse {
  total: number;
  enviadas: string[];
  omitidas: { correo: string; motivo: string }[];
  message: string;
}

class InvitacionService extends BaseService {
  constructor() {
    super("/paralelos");
  }

  // GET /paralelos/:id/invitaciones
  listar(paraleloId: number): Promise<Invitacion[]> {
    return this.get<Invitacion[]>(
      `/${paraleloId}/invitaciones`,
    );
  }

  // POST /paralelos/:id/invitaciones
  crear(
    paraleloId: number,
    datos: CrearInvitacionDto,
  ): Promise<CrearInvitacionResponse> {
    return this.post<
      CrearInvitacionResponse,
      CrearInvitacionDto
    >(`/${paraleloId}/invitaciones`, datos);
  }

  // POST /paralelos/:id/invitaciones/lote
  crearLote(
    paraleloId: number,
    correos: string[],
  ): Promise<CrearInvitacionesLoteResponse> {
    return this.post<CrearInvitacionesLoteResponse, { correos: string[] }>(
      `/${paraleloId}/invitaciones/lote`,
      { correos },
    );
  }
}

export const invitacionService =
  new InvitacionService();


