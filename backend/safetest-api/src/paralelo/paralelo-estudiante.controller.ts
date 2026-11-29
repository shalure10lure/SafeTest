import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';

import { EstudianteGuard } from '../auth/guards/estudiante.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type {
  DetalleParaleloEstudianteDto,
  HistorialEstudianteDto,
  ParaleloEstudianteDto,
} from './dto/paralelo-estudiante.dto';
import { ParaleloEstudianteService } from './paralelo-estudiante.service';

/** Rutas del panel del estudiante: sus paralelos y su historial. */
@Controller('estudiante')
@UseGuards(JwtAuthGuard, EstudianteGuard)
export class ParaleloEstudianteController {
  constructor(private readonly servicio: ParaleloEstudianteService) {}

  // GET /estudiante/paralelos
  @Get('paralelos')
  listarParalelos(
    @Req() request: { user: { id: number } },
  ): Promise<ParaleloEstudianteDto[]> {
    return this.servicio.listarParalelos(request.user.id);
  }

  // GET /estudiante/paralelos/:id
  @Get('paralelos/:id')
  detalleParalelo(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: { user: { id: number } },
  ): Promise<DetalleParaleloEstudianteDto> {
    return this.servicio.detalleParalelo(id, request.user.id);
  }

  // GET /estudiante/historial
  @Get('historial')
  historial(
    @Req() request: { user: { id: number } },
  ): Promise<HistorialEstudianteDto[]> {
    return this.servicio.historial(request.user.id);
  }
}
