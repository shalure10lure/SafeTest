import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { DocenteGuard } from '../auth/guards/docente.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AmpliarTiempoDto } from './dto/ampliar-tiempo.dto';
import { ExamenGestionService } from './examen-gestion.service';

/** Acciones extra del docente sobre sus evaluaciones (ampliar tiempo y reutilizar). */
@Controller('examenes')
@UseGuards(JwtAuthGuard, DocenteGuard)
export class ExamenGestionController {
  constructor(private readonly servicio: ExamenGestionService) {}

  // PATCH /examenes/:id/tiempo
  @Patch(':id/tiempo')
  ampliarTiempo(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: AmpliarTiempoDto,
    @Req() request: { user: { id: number } },
  ) {
    return this.servicio.ampliarTiempo(id, body, request.user.id);
  }

  // POST /examenes/:id/duplicar
  @Post(':id/duplicar')
  duplicar(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: { user: { id: number } },
  ) {
    return this.servicio.duplicar(id, request.user.id);
  }
}
