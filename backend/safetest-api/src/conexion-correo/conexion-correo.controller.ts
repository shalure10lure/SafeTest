
import {
  Controller,
  ForbiddenException,
  Get,
  Logger,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';

import type { Request, Response } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Public } from '../auth/public.decorator';
import { ConexionCorreoService } from './conexion-correo.service';

@Controller('correo/google')
export class ConexionCorreoController {
  private readonly logger = new Logger(
    ConexionCorreoController.name,
  );

  constructor(
    private readonly conexionCorreoService:
      ConexionCorreoService,
  ) {}

  // INICIAR CONEXIÓN CON GMAIL

  @Post('iniciar')
  @UseGuards(JwtAuthGuard)
  async iniciar(@Req() request: Request) {
    const usuario = request.user as {
      id: number;
      tipo: 'docente' | 'estudiante';
    };

    if (usuario.tipo !== 'docente') {
      throw new ForbiddenException(
        'Solo los docentes pueden conectar Gmail.',
      );
    }

    // El servicio genera una solicitud OAuth
    // con el contexto protegido dentro del state.
    const resultado =
      await this.conexionCorreoService.iniciarConexion(
        usuario.id,
      );

    // Ya no necesitamos guardar cookies OAuth.
    return {
      url: resultado.url,
    };
  }

  // RECIBIR RESPUESTA DE GOOGLE

  @Get('callback')
  @Public()
  async callback(
    @Req() request: Request,
    @Res() response: Response,
  ) {
    const frontendUrl = (
      process.env.FRONTEND_URL ||
      'http://localhost:3000'
    ).replace(/\/+$/, '');

    const codigo = request.query.code;
    const estado = request.query.state;
    const errorGoogle = request.query.error;

    // Google canceló o rechazó la autorización.
    if (typeof errorGoogle === 'string') {
      this.logger.warn(
        'Google no completó la autorización de Gmail.',
      );

      const resultado =
        errorGoogle === 'access_denied'
          ? 'cancelado'
          : 'error';

      return response.redirect(
        `${frontendUrl}/docente?gmail=${resultado}`,
      );
    }

    // Google no devolvió datos suficientes.
    if (
      typeof codigo !== 'string' ||
      typeof estado !== 'string'
    ) {
      this.logger.warn(
        'Callback de Gmail sin código o state.',
      );

      return response.redirect(
        `${frontendUrl}/docente?gmail=error`,
      );
    }

    try {
      // El servicio descifra y valida el state,
      // identifica al docente y guarda la conexión.
      await this.conexionCorreoService
        .completarConexion(
          codigo,
          estado,
        );

      this.logger.log(
        'Conexión de Gmail completada correctamente.',
      );

      return response.redirect(
        `${frontendUrl}/docente?gmail=conectada`,
      );
    } catch (error: unknown) {
      // No imprimir códigos OAuth ni tokens.
      this.logger.error(
        'No se pudo completar la conexión Gmail: ' +
        (error instanceof Error
          ? error.name
          : 'Error desconocido'),
      );

      return response.redirect(
        `${frontendUrl}/docente?gmail=error`,
      );
    }
  }

  // CONSULTAR ESTADO DE GMAIL

  @Get('estado')
  @UseGuards(JwtAuthGuard)
  async estado(@Req() request: Request) {
    const usuario = request.user as {
      id: number;
      tipo: 'docente' | 'estudiante';
    };

    if (usuario.tipo !== 'docente') {
      throw new ForbiddenException(
        'Solo los docentes pueden consultar Gmail.',
      );
    }

    return this.conexionCorreoService
      .obtenerEstado(usuario.id);
  }
}
