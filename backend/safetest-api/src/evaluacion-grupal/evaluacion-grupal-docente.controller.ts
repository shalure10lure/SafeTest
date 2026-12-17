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
  Query,
  UseFilters,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';

import { DocenteGuard } from '../auth/guards/docente.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CalificacionGrupalService } from './calificacion-grupal.service';
import {
  CalificarEquipoDto,
  CalificarIndividualDto,
  CalificarRespuestaDto,
} from './dto/calificacion-grupal.dto';
import {
  AgregarIntegranteDto,
  CrearEquipoDto,
  FormarEquiposDto,
  RenombrarEquipoDto,
} from './dto/equipos-grupales.dto';
import type { ArchivoSubido } from '../materialacademico/materialacademico.types';
import {
  ActualizarEvaluacionGrupalDto,
  CrearEvaluacionGrupalDto,
  DuplicarEvaluacionGrupalDto,
  GenerarPreguntasIaDto,
  GuardarPreguntasGrupalesDto,
  PublicarCalificacionesDto,
} from './dto/evaluacion-grupal.dto';
import { EntregaTamanoFilter } from './entrega-tamano.filter';
import { EquiposGrupalesService } from './equipos-grupales.service';
import { PropuestasPreguntasService } from './propuestas-preguntas.service';
import { EstudianteGrupalService } from './estudiante-grupal.service';
import { EvaluacionGrupalService } from './evaluacion-grupal.service';
import { GuardarSeleccionPresencialDto } from './dto/seleccion-presencial.dto';
import { SeleccionPresencialService } from './seleccion-presencial.service';
import {
  CalificarRespuestaPresencialDto,
  RevisarPropuestaPresencialDto,
  VersionPropuestaPresencialDto,
} from './dto/rendicion-presencial.dto';
import { RendicionPresencialService } from './rendicion-presencial.service';

type Usuario = { id: number; tipo: 'docente' | 'estudiante' };

/**
 * Evaluaciones grupales — vista del docente.
 * El docente_id sale siempre del JWT, nunca del cuerpo de la petición.
 */
@Controller('evaluaciones-grupales')
@UseGuards(JwtAuthGuard, DocenteGuard)
@UseFilters(EntregaTamanoFilter)
export class EvaluacionGrupalDocenteController {
  constructor(
    private readonly evaluaciones: EvaluacionGrupalService,
    private readonly equipos: EquiposGrupalesService,
    private readonly calificaciones: CalificacionGrupalService,
    private readonly estudiantes: EstudianteGrupalService,
    private readonly propuestas: PropuestasPreguntasService,
    private readonly presencial: SeleccionPresencialService,
    private readonly rendicionPresencial: RendicionPresencialService,
  ) {}

  private docenteId(req: Request): number {
    return (req.user as Usuario).id;
  }

  // ---- Evaluación -------------------------------------------------

  @Get()
  listar(@Req() req: Request) {
    return this.evaluaciones.listar(this.docenteId(req));
  }

  @Post()
  crear(@Body() dto: CrearEvaluacionGrupalDto, @Req() req: Request) {
    return this.evaluaciones.crear(this.docenteId(req), dto);
  }

  @Get(':id')
  obtener(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.evaluaciones.obtener(this.docenteId(req), id);
  }

  @Put(':id')
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ActualizarEvaluacionGrupalDto,
    @Req() req: Request,
  ) {
    return this.evaluaciones.actualizar(this.docenteId(req), id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async eliminar(@Param('id', ParseIntPipe) id: number, @Req() req: Request): Promise<void> {
    await this.evaluaciones.eliminar(this.docenteId(req), id);
  }

  @Post(':id/duplicar')
  @HttpCode(HttpStatus.CREATED)
  duplicar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DuplicarEvaluacionGrupalDto,
    @Req() req: Request,
  ) {
    return this.evaluaciones.duplicar(this.docenteId(req), id, dto);
  }

  @Post(':id/preguntas-ia')
  @HttpCode(HttpStatus.OK)
  generarPreguntas(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GenerarPreguntasIaDto,
    @Req() req: Request,
  ) {
    return this.propuestas.generar(this.docenteId(req), id, dto.cantidad);
  }

  @Get(':id/banco-preguntas')
  banco(@Param('id', ParseIntPipe) id: number, @Query('buscar') buscar: string | undefined, @Req() req: Request) {
    return this.propuestas.banco(this.docenteId(req), id, String(buscar ?? ''));
  }

  @Post(':id/guia')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('archivo'))
  subirGuia(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() archivo: ArchivoSubido | undefined,
    @Body('aviso_docente') avisoDocente: string | undefined,
    @Body('motivo_correccion') motivo: string | undefined,
    @Req() req: Request,
  ) {
    return this.evaluaciones.subirGuia(this.docenteId(req), id, archivo, avisoDocente, motivo);
  }

  @Delete(':id/guia')
  quitarGuia(
    @Param('id', ParseIntPipe) id: number,
    @Query('aviso_docente') avisoDocente: string | undefined,
    @Query('motivo_correccion') motivo: string | undefined,
    @Req() req: Request,
  ) {
    return this.evaluaciones.quitarGuia(this.docenteId(req), id, avisoDocente, motivo);
  }

  @Get(':id/guia/archivo')
  async descargarGuia(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const archivo = await this.evaluaciones.archivoGuia(this.docenteId(req), id);

    res.set({
      'Content-Type': archivo.mime,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`,
      'X-Content-Type-Options': 'nosniff',
    });

    return new StreamableFile(archivo.contenido);
  }

  @Put(':id/preguntas')
  guardarPreguntas(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GuardarPreguntasGrupalesDto,
    @Req() req: Request,
  ) {
    return this.evaluaciones.guardarPreguntas(this.docenteId(req), id, dto);
  }

  @Post(':id/publicar')
  @HttpCode(HttpStatus.OK)
  publicar(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.evaluaciones.publicar(this.docenteId(req), id);
  }

  @Post(':id/despublicar')
  @HttpCode(HttpStatus.OK)
  despublicar(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.evaluaciones.despublicar(this.docenteId(req), id);
  }

  // ---- Equipos ----------------------------------------------------

  // ---- Examen presencial ------------------------------------------

  @Get(':id/seleccion')
  obtenerSeleccion(@Req() req: Request, @Param('id', ParseIntPipe) id: number) {
    return this.presencial.obtener(this.docenteId(req), id);
  }

  @Put(':id/seleccion')
  guardarSeleccion(
    @Req() req: Request,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GuardarSeleccionPresencialDto,
  ) {
    return this.presencial.guardar(this.docenteId(req), id, dto);
  }

  @Get(':id/asignaciones')
  asignaciones(@Req() req: Request, @Param('id', ParseIntPipe) id: number) {
    return this.presencial.asignaciones(this.docenteId(req), id);
  }

  @Get(':id/presencial/seguimiento')
  seguimientoPresencial(@Req() req: Request, @Param('id', ParseIntPipe) id: number) {
    return this.rendicionPresencial.seguimientoDocente(this.docenteId(req), id);
  }

  @Get(':id/presencial/calificaciones')
  calificacionesPresencial(@Req() req: Request, @Param('id', ParseIntPipe) id: number) {
    return this.rendicionPresencial.tablaCalificacionesPresencial(this.docenteId(req), id);
  }

  @Post(':id/presencial/calificaciones/publicar')
  @HttpCode(HttpStatus.OK)
  publicarCalificacionesPresencial(
    @Req() req: Request,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.rendicionPresencial.publicarCalificacionesPresencial(this.docenteId(req), id);
  }

  @Post(':id/presencial/calificaciones/ocultar')
  @HttpCode(HttpStatus.OK)
  ocultarCalificacionesPresencial(
    @Req() req: Request,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.rendicionPresencial.ocultarCalificacionesPresencial(this.docenteId(req), id);
  }

  @Put(':id/presencial/respuestas/:respuestaId/calificacion')
  calificarRespuestaPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('respuestaId', ParseIntPipe) respuestaId: number,
    @Body() dto: CalificarRespuestaPresencialDto,
    @Req() req: Request,
  ) {
    return this.rendicionPresencial.calificarRespuestaDocente(
      this.docenteId(req),
      id,
      respuestaId,
      dto,
    );
  }

  @Post(':id/presencial/respuestas/:respuestaId/ia')
  @HttpCode(HttpStatus.ACCEPTED)
  solicitarCorreccionIaPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('respuestaId', ParseIntPipe) respuestaId: number,
    @Req() req: Request,
  ) {
    return this.rendicionPresencial.solicitarCorreccionIaPresencial(
      this.docenteId(req),
      id,
      respuestaId,
    );
  }

  @Put(':id/presencial/respuestas/:respuestaId/ia')
  editarPropuestaIaPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('respuestaId', ParseIntPipe) respuestaId: number,
    @Body() dto: RevisarPropuestaPresencialDto,
    @Req() req: Request,
  ) {
    return this.rendicionPresencial.editarPropuestaIaPresencial(
      this.docenteId(req),
      id,
      respuestaId,
      dto,
    );
  }

  @Post(':id/presencial/respuestas/:respuestaId/ia/aceptar')
  @HttpCode(HttpStatus.OK)
  aceptarPropuestaIaPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('respuestaId', ParseIntPipe) respuestaId: number,
    @Body() dto: RevisarPropuestaPresencialDto,
    @Req() req: Request,
  ) {
    return this.rendicionPresencial.aceptarPropuestaIaPresencial(
      this.docenteId(req),
      id,
      respuestaId,
      dto,
    );
  }

  @Post(':id/presencial/respuestas/:respuestaId/ia/descartar')
  @HttpCode(HttpStatus.OK)
  descartarPropuestaIaPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('respuestaId', ParseIntPipe) respuestaId: number,
    @Body() dto: VersionPropuestaPresencialDto,
    @Req() req: Request,
  ) {
    return this.rendicionPresencial.descartarPropuestaIaPresencial(
      this.docenteId(req),
      id,
      respuestaId,
      dto.version,
    );
  }

  @Get(':id/presencial/respuestas/:respuestaId/fotos/:imagenId/archivo')
  async descargarFotoPresencial(
    @Param('id', ParseIntPipe) id: number,
    @Param('respuestaId', ParseIntPipe) respuestaId: number,
    @Param('imagenId') imagenId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const archivo = await this.rendicionPresencial.obtenerFotoDocente(
      this.docenteId(req),
      id,
      respuestaId,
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

  @Get(':id/equipos')
  listarEquipos(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.equipos.listar(this.docenteId(req), id);
  }

  // Estas rutas literales van antes de ':equipoId' para que no se confundan.
  @Post(':id/equipos/automaticos')
  @HttpCode(HttpStatus.OK)
  formarEquipos(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FormarEquiposDto,
    @Req() req: Request,
  ) {
    return this.equipos.formarAutomaticamente(this.docenteId(req), id, dto);
  }

  @Post(':id/equipos')
  crearEquipo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CrearEquipoDto,
    @Req() req: Request,
  ) {
    return this.equipos.crear(this.docenteId(req), id, dto);
  }

  @Put(':id/equipos/:equipoId')
  renombrarEquipo(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Body() dto: RenombrarEquipoDto,
    @Req() req: Request,
  ) {
    return this.equipos.renombrar(this.docenteId(req), id, equipoId, dto.nombre);
  }

  @Delete(':id/equipos/:equipoId')
  eliminarEquipo(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Req() req: Request,
  ) {
    return this.equipos.eliminar(this.docenteId(req), id, equipoId);
  }

  @Post(':id/equipos/:equipoId/integrantes')
  @HttpCode(HttpStatus.OK)
  agregarIntegrante(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Body() dto: AgregarIntegranteDto,
    @Req() req: Request,
  ) {
    return this.equipos.agregarIntegrante(this.docenteId(req), id, equipoId, dto.estudiante_id);
  }

  @Delete(':id/equipos/:equipoId/integrantes/:estudianteId')
  quitarIntegrante(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Req() req: Request,
  ) {
    return this.equipos.quitarIntegrante(this.docenteId(req), id, equipoId, estudianteId);
  }

  // ---- Seguimiento y calificación ---------------------------------

  @Get(':id/equipos/:equipoId/seguimiento')
  seguimiento(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Req() req: Request,
  ) {
    return this.calificaciones.seguimientoEquipo(this.docenteId(req), id, equipoId);
  }

  @Put(':id/equipos/:equipoId/calificacion')
  calificarEquipo(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Body() dto: CalificarEquipoDto,
    @Req() req: Request,
  ) {
    return this.calificaciones.calificarEquipo(this.docenteId(req), id, equipoId, dto);
  }

  @Post(':id/estudiantes/:estudianteId/reabrir-individual')
  @HttpCode(HttpStatus.OK)
  reabrirIndividual(
    @Param('id', ParseIntPipe) id: number,
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Req() req: Request,
  ) {
    return this.calificaciones.reabrirEntregaIndividual(this.docenteId(req), id, estudianteId);
  }

  @Post(':id/equipos/:equipoId/reabrir')
  @HttpCode(HttpStatus.OK)
  reabrirEntrega(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Req() req: Request,
  ) {
    return this.calificaciones.reabrirEntrega(this.docenteId(req), id, equipoId);
  }

  @Post(':id/equipos/:equipoId/ia')
  @HttpCode(HttpStatus.ACCEPTED)
  solicitarIa(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Req() req: Request,
  ) {
    return this.calificaciones.solicitarIa(this.docenteId(req), id, equipoId);
  }

  @Post(':id/equipos/:equipoId/ia/aceptar')
  @HttpCode(HttpStatus.OK)
  aceptarIa(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Req() req: Request,
  ) {
    return this.calificaciones.aceptarIa(this.docenteId(req), id, equipoId);
  }

  @Post(':id/equipos/:equipoId/ia/descartar')
  @HttpCode(HttpStatus.OK)
  descartarIa(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Req() req: Request,
  ) {
    return this.calificaciones.descartarIa(this.docenteId(req), id, equipoId);
  }

  @Post(':id/estudiantes/:estudianteId/ia')
  @HttpCode(HttpStatus.OK)
  iaIndividual(
    @Param('id', ParseIntPipe) id: number,
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Req() req: Request,
  ) {
    return this.calificaciones.solicitarIaIndividual(this.docenteId(req), id, estudianteId);
  }

  @Post(':id/estudiantes/:estudianteId/ia/descartar')
  @HttpCode(HttpStatus.OK)
  descartarIaIndividual(
    @Param('id', ParseIntPipe) id: number,
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Req() req: Request,
  ) {
    return this.calificaciones.descartarIaIndividual(this.docenteId(req), id, estudianteId);
  }

  @Put(':id/estudiantes/:estudianteId/calificacion')
  calificarIndividual(
    @Param('id', ParseIntPipe) id: number,
    @Param('estudianteId', ParseIntPipe) estudianteId: number,
    @Body() dto: CalificarIndividualDto,
    @Req() req: Request,
  ) {
    return this.calificaciones.calificarIndividual(this.docenteId(req), id, estudianteId, dto);
  }

  @Put(':id/respuestas/:respuestaId/calificacion')
  calificarRespuesta(
    @Param('id', ParseIntPipe) id: number,
    @Param('respuestaId', ParseIntPipe) respuestaId: number,
    @Body() dto: CalificarRespuestaDto,
    @Req() req: Request,
  ) {
    return this.calificaciones.calificarRespuesta(this.docenteId(req), id, respuestaId, dto);
  }

  // ---- Notas finales ----------------------------------------------

  @Get(':id/calificaciones')
  tabla(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.calificaciones.tabla(this.docenteId(req), id);
  }

  @Post(':id/calificaciones/publicar')
  @HttpCode(HttpStatus.OK)
  publicarCalificaciones(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PublicarCalificacionesDto,
    @Req() req: Request,
  ) {
    return this.calificaciones.publicarCalificaciones(this.docenteId(req), id, dto.forzar === true);
  }

  @Post(':id/calificaciones/ocultar')
  @HttpCode(HttpStatus.OK)
  ocultarCalificaciones(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.calificaciones.ocultarCalificaciones(this.docenteId(req), id);
  }

  // ---- Documento entregado ----------------------------------------

  @Get(':id/equipos/:equipoId/entrega/archivo')
  async descargar(
    @Param('id', ParseIntPipe) id: number,
    @Param('equipoId', ParseIntPipe) equipoId: number,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const archivo = await this.estudiantes.archivoDeEntrega(req.user as Usuario, id, equipoId);

    res.set({
      'Content-Type': archivo.mime,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(archivo.nombre)}`,
      'X-Content-Type-Options': 'nosniff',
    });

    return new StreamableFile(archivo.contenido);
  }
}
