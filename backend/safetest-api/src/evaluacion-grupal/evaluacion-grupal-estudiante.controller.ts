import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';

import { EstudianteGuard } from '../auth/guards/estudiante.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { ArchivoSubido } from '../materialacademico/materialacademico.types';
import {
  ActualizarTareaDto,
  CrearTareaDto,
  GuardarRespuestaGrupalDto,
  GuardarValoracionesDto,
} from './dto/estudiante-grupal.dto';
import {
  EntregarPresencialDto,
  GuardarRespuestaPresencialDto,
} from './dto/rendicion-presencial.dto';
import { EntregaTamanoFilter } from './entrega-tamano.filter';
import { EstudianteGrupalService } from './estudiante-grupal.service';
import { RendicionPresencialService } from './rendicion-presencial.service';

type Usuario = { id: number; tipo: 'docente' | 'estudiante' };

/** Evaluaciones grupales — vista del estudiante. */
@Controller('estudiante/evaluaciones-grupales')
@UseGuards(JwtAuthGuard, EstudianteGuard)
@UseFilters(EntregaTamanoFilter)
export class EvaluacionGrupalEstudianteController {
  constructor(
    private readonly servicio: EstudianteGrupalService,
    private readonly presencial: RendicionPresencialService,
  ) {}

  private estudianteId(req: Request): number {
    return (req.user as Usuario).id;
  }

  @Get()
  listar(@Req() req: Request) {
    return this.servicio.listar(this.estudianteId(req));
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.servicio.obtener(this.estudianteId(req), id);
  }

  @Get(':id/presencial')
  obtenerRendicionPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    return this.presencial.obtener(this.estudianteId(req), id);
  }

  @Put(':id/presencial/asignaciones/:asignacionId/respuesta')
  guardarRespuestaPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('asignacionId', ParseIntPipe) asignacionId: number,
    @Body() dto: GuardarRespuestaPresencialDto,
    @Req() req: Request,
  ) {
    return this.presencial.guardarRespuesta(
      this.estudianteId(req),
      id,
      asignacionId,
      dto,
    );
  }

  @Post(':id/presencial/entregar')
  @HttpCode(HttpStatus.OK)
  entregarPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EntregarPresencialDto,
    @Req() req: Request,
  ) {
    return this.presencial.entregar(this.estudianteId(req), id, dto);
  }

  @Post(':id/presencial/asignaciones/:asignacionId/incisos/:letra/fotos')
  @UseInterceptors(FileInterceptor('archivo'))
  subirFotoPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('asignacionId', ParseIntPipe) asignacionId: number,
    @Param('letra') letra: string,
    @UploadedFile() archivo: ArchivoSubido | undefined,
    @Req() req: Request,
  ) {
    return this.presencial.subirFoto(
      this.estudianteId(req),
      id,
      asignacionId,
      letra,
      archivo,
    );
  }

  @Delete(':id/presencial/asignaciones/:asignacionId/fotos/:imagenId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async eliminarFotoPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('asignacionId', ParseIntPipe) asignacionId: number,
    @Param('imagenId') imagenId: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.presencial.eliminarFoto(
      this.estudianteId(req),
      id,
      asignacionId,
      imagenId,
    );
  }

  @Get(':id/presencial/asignaciones/:asignacionId/fotos/:imagenId/archivo')
  async descargarFotoPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('asignacionId', ParseIntPipe) asignacionId: number,
    @Param('imagenId') imagenId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const archivo = await this.presencial.obtenerArchivoFoto(
      this.estudianteId(req),
      id,
      asignacionId,
      imagenId,
    );
    res.set({
      'Content-Type': archivo.mime,
      'Content-Disposition': 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    return new StreamableFile(archivo.contenido);
  }

  @Post(':id/tareas')
  crearTarea(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CrearTareaDto,
    @Req() req: Request,
  ) {
    return this.servicio.crearTarea(this.estudianteId(req), id, dto);
  }

  @Put(':id/tareas/:tareaId')
  actualizarTarea(
    @Param('id', ParseIntPipe) id: number,
    @Param('tareaId', ParseIntPipe) tareaId: number,
    @Body() dto: ActualizarTareaDto,
    @Req() req: Request,
  ) {
    return this.servicio.actualizarTarea(this.estudianteId(req), id, tareaId, dto);
  }

  @Delete(':id/tareas/:tareaId')
  eliminarTarea(
    @Param('id', ParseIntPipe) id: number,
    @Param('tareaId', ParseIntPipe) tareaId: number,
    @Req() req: Request,
  ) {
    return this.servicio.eliminarTarea(this.estudianteId(req), id, tareaId);
  }

  @Put(':id/preguntas/:preguntaId/respuesta')
  guardarRespuesta(
    @Param('id', ParseIntPipe) id: number,
    @Param('preguntaId', ParseIntPipe) preguntaId: number,
    @Body() dto: GuardarRespuestaGrupalDto,
    @Req() req: Request,
  ) {
    return this.servicio.guardarRespuesta(this.estudianteId(req), id, preguntaId, dto);
  }

  @Post(':id/entrega')
  @UseInterceptors(FileInterceptor('archivo'))
  subirEntrega(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() archivo: ArchivoSubido | undefined,
    @Req() req: Request,
  ) {
    return this.servicio.subirEntrega(this.estudianteId(req), id, archivo);
  }

  @Get(':id/equipo/:equipoId/entrega/archivo')
  async descargar(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const archivo = await this.servicio.archivoDeEntrega(req.user as Usuario, id, equipoId);

    res.set({
      'Content-Type': archivo.mime,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`,
      'X-Content-Type-Options': 'nosniff',
    });

    return new StreamableFile(archivo.contenido);
  }

  @Post(':id/entregar')
  @HttpCode(HttpStatus.OK)
  entregarTrabajo(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.servicio.entregarTrabajo(this.estudianteId(req), id);
  }

  @Post(':id/entregar-individual')
  @HttpCode(HttpStatus.OK)
  entregarIndividual(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.servicio.entregarParteIndividual(this.estudianteId(req), id);
  }

  @Get(':id/guia/archivo')
  async descargarGuia(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const archivo = await this.servicio.archivoGuia(this.estudianteId(req), id);

    res.set({
      'Content-Type': archivo.mime,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`,
      'X-Content-Type-Options': 'nosniff',
    });

    return new StreamableFile(archivo.contenido);
  }

  @Put(':id/valoraciones')
  guardarValoraciones(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GuardarValoracionesDto,
    @Req() req: Request,
  ) {
    return this.servicio.guardarValoraciones(this.estudianteId(req), id, dto);
  }
}
