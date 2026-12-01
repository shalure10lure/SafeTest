import {
  Controller,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { DocenteGuard } from '../auth/guards/docente.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SugerenciaTemasService } from './sugerencia-temas.service';

/** Sugerencia de temas con IA a partir de un material (no guarda nada). */
@Controller('materiales')
@UseGuards(JwtAuthGuard, DocenteGuard)
export class SugerenciaTemasController {
  constructor(private readonly servicio: SugerenciaTemasService) {}

  // POST /materiales/:id/sugerir-temas
  @Post(':id/sugerir-temas')
  sugerir(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.servicio.sugerir((req.user as { id: number }).id, id);
  }
}
