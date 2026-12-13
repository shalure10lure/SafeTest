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
import { RetroalimentacionService } from './retroalimentacion.service';

/** El estudiante siempre se identifica con el JWT, nunca desde la URL. */
@Controller('estudiante/retroalimentacion')
@UseGuards(JwtAuthGuard, EstudianteGuard)
export class RetroalimentacionController {
  constructor(private readonly retroalimentacion: RetroalimentacionService) {}

  @Get(':examenId')
  obtener(
    @Param('examenId', ParseIntPipe) examenId: number,
    @Req() req: { user: { id: number } },
  ) {
    return this.retroalimentacion.obtenerParaEstudiante(
      examenId,
      req.user.id,
    );
  }
}
