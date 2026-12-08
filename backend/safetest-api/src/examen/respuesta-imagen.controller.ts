import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';

import { DocenteGuard } from '../auth/guards/docente.guard';
import { EstudianteGuard } from '../auth/guards/estudiante.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RecursosTamanoFilter } from '../pregunta/recursos/recursos-tamano.filter';
import type { ArchivoSubido } from '../pregunta/recursos/recursos.types';
import { RespuestaImagenService } from './respuesta-imagen.service';

type PeticionConUsuario = { user: { id: number } };

function cabecerasImagen(res: Response, mime: string): void {
  res.set({
    'Content-Type': mime,
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, no-store',
  });
}

/**
 * Fotos del procedimiento desde la rendición. La identidad sale del JWT:
 * un estudiante nunca puede ver ni tocar fotos de otro.
 */
@Controller('examenes')
@UseGuards(JwtAuthGuard, EstudianteGuard)
export class RespuestaImagenEstudianteController {
  constructor(private readonly servicio: RespuestaImagenService) {}

  @Get(':id/estudiante/rendicion/preguntas/:preguntaId/incisos/:letra/fotos')
  listar(
    @Param('id', ParseIntPipe) id: number,
    @Param('preguntaId', ParseIntPipe) preguntaId: number,
    @Param('letra') letra: string,
    @Req() request: PeticionConUsuario,
  ) {
    return this.servicio.listarDelEstudiante(id, request.user.id, preguntaId, letra);
  }

  @Post(':id/estudiante/rendicion/preguntas/:preguntaId/incisos/:letra/fotos')
  @UseFilters(RecursosTamanoFilter)
  @UseInterceptors(FileInterceptor('archivo'))
  subir(
    @Param('id', ParseIntPipe) id: number,
    @Param('preguntaId', ParseIntPipe) preguntaId: number,
    @Param('letra') letra: string,
    @UploadedFile() archivo: ArchivoSubido | undefined,
    @Req() request: PeticionConUsuario,
  ) {
    return this.servicio.subir(id, request.user.id, preguntaId, letra, archivo);
  }

  @Get(':id/estudiante/rendicion/preguntas/:preguntaId/fotos/:imagenId/archivo')
  async archivo(
    @Param('id', ParseIntPipe) id: number,
    @Param('preguntaId', ParseIntPipe) preguntaId: number,
    @Param('imagenId', ParseUUIDPipe) imagenId: string,
    @Req() request: PeticionConUsuario,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { contenido, mime } = await this.servicio.obtenerArchivoDelEstudiante(
      id,
      request.user.id,
      preguntaId,
      imagenId,
    );
    cabecerasImagen(res, mime);
    return new StreamableFile(contenido);
  }

  @Delete(':id/estudiante/rendicion/preguntas/:preguntaId/fotos/:imagenId')
  @HttpCode(204)
  async eliminar(
    @Param('id', ParseIntPipe) id: number,
    @Param('preguntaId', ParseIntPipe) preguntaId: number,
    @Param('imagenId', ParseUUIDPipe) imagenId: string,
    @Req() request: PeticionConUsuario,
  ): Promise<void> {
    await this.servicio.eliminar(id, request.user.id, preguntaId, imagenId);
  }
}

/** Fotos del procedimiento al revisar calificaciones (solo el docente dueño). */
@Controller('examenes')
@UseGuards(JwtAuthGuard, DocenteGuard)
export class RespuestaImagenDocenteController {
  constructor(private readonly servicio: RespuestaImagenService) {}

  @Get(':id/calificaciones/estudiantes/:estudianteId/preguntas/:preguntaId/incisos/:letra/fotos')
  listar(
    @Param('id', ParseIntPipe) id: number,
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Param('preguntaId', ParseIntPipe) preguntaId: number,
    @Param('letra') letra: string,
    @Req() request: PeticionConUsuario,
  ) {
    return this.servicio.listarParaDocente(
      id,
      estudianteId,
      preguntaId,
      letra,
      request.user.id,
    );
  }

  @Get(':id/calificaciones/estudiantes/:estudianteId/preguntas/:preguntaId/fotos/:imagenId/archivo')
  async archivo(
    @Param('id', ParseIntPipe) id: number,
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Param('preguntaId', ParseIntPipe) preguntaId: number,
    @Param('imagenId', ParseUUIDPipe) imagenId: string,
    @Req() request: PeticionConUsuario,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { contenido, mime } = await this.servicio.obtenerArchivoParaDocente(
      id,
      estudianteId,
      preguntaId,
      imagenId,
      request.user.id,
    );
    cabecerasImagen(res, mime);
    return new StreamableFile(contenido);
  }
}
