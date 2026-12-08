import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';

import { Examen } from './entity/examen.entity';
import { Inciso } from '../inciso/entity/inciso.entity';
import { Pregunta } from '../pregunta/entity/pregunta.entity';
import {
  RECURSOS_CONFIG,
  type RecursosConfig,
} from '../pregunta/recursos/recursos.config';
import type { ArchivoSubido } from '../pregunta/recursos/recursos.types';
import { validarImagen } from '../pregunta/recursos/validar-recursos';
import { RendicionService } from '../rendicion/rendicion.service';
import { RespuestaImagen } from '../respuestaimagen/entity/respuestaimagen.entity';
import {
  AlmacenImagenesRespuesta,
  claveParaFotoProcedimiento,
  ErrorAlmacenRespuestas,
} from './almacen-imagenes-respuesta';

/** Fotos máximas por inciso: alcanza para una hoja con varios pasos. */
export const MAX_FOTOS_POR_INCISO = 3;

export interface FotoProcedimiento {
  imagen_id: string;
  mime_type: string;
  bytes: number;
  creada_en: Date;
}

function aFoto(fila: RespuestaImagen): FotoProcedimiento {
  return {
    imagen_id: fila.imagen_id,
    mime_type: fila.mime_type,
    bytes: fila.bytes,
    creada_en: fila.creada_en,
  };
}

/**
 * Fotos del procedimiento. El estudiante solo sube, ve y borra las suyas
 * mientras su rendición está en curso; el docente solo las ve en sus
 * evaluaciones. Ninguna foto tiene URL pública.
 */
@Injectable()
export class RespuestaImagenService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly rendicionService: RendicionService,
    private readonly almacen: AlmacenImagenesRespuesta,
    @Inject(RECURSOS_CONFIG) private readonly config: RecursosConfig,
  ) {}

  // ---------------------------------------------------------------- estudiante

  async listarDelEstudiante(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    letra: string,
  ): Promise<FotoProcedimiento[]> {
    await this.rendicionService.verificarPreguntaDeRendicionActiva(
      examenId,
      estudianteId,
      preguntaId,
    );
    return this.listar(examenId, estudianteId, preguntaId, letra);
  }

  async subir(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    letra: string,
    archivo: ArchivoSubido | undefined,
  ): Promise<FotoProcedimiento> {
    await this.rendicionService.verificarPreguntaDeRendicionActiva(
      examenId,
      estudianteId,
      preguntaId,
    );
    await this.exigirProcedimiento(preguntaId, letra);

    const detectada = validarImagen(archivo?.buffer, this.config.maxBytesImagen);

    const existentes = await this.dataSource.getRepository(RespuestaImagen).count({
      where: {
        examen_id: examenId,
        estudiante_id: estudianteId,
        pregunta_id: preguntaId,
        letra,
      },
    });
    if (existentes >= MAX_FOTOS_POR_INCISO) {
      throw new ConflictException(
        `Ya adjuntaste el máximo de ${MAX_FOTOS_POR_INCISO} fotos en este inciso. Elimina una para subir otra.`,
      );
    }

    const clave = claveParaFotoProcedimiento(estudianteId, detectada.extension);
    try {
      await this.almacen.guardar(clave, (archivo as ArchivoSubido).buffer);
    } catch (error) {
      if (error instanceof ErrorAlmacenRespuestas) {
        throw new InternalServerErrorException('No se pudo guardar la foto. Inténtalo de nuevo.');
      }
      throw error;
    }

    try {
      const fila = await this.dataSource.getRepository(RespuestaImagen).save({
        imagen_id: randomUUID(),
        estudiante_id: estudianteId,
        examen_id: examenId,
        pregunta_id: preguntaId,
        letra,
        clave,
        mime_type: detectada.mime,
        bytes: (archivo as ArchivoSubido).buffer.length,
      });
      return aFoto(fila as RespuestaImagen);
    } catch (error) {
      // Sin fila no debe quedar el archivo huérfano.
      await this.almacen.eliminar(clave).catch(() => undefined);
      throw error;
    }
  }

  async eliminar(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    imagenId: string,
  ): Promise<void> {
    await this.rendicionService.verificarPreguntaDeRendicionActiva(
      examenId,
      estudianteId,
      preguntaId,
    );

    const fila = await this.buscarPropia(examenId, estudianteId, preguntaId, imagenId);
    await this.dataSource.getRepository(RespuestaImagen).delete({ imagen_id: fila.imagen_id });
    await this.almacen.eliminar(fila.clave).catch(() => undefined);
  }

  async obtenerArchivoDelEstudiante(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    imagenId: string,
  ): Promise<{ contenido: Buffer; mime: string }> {
    await this.rendicionService.verificarPreguntaDeRendicionActiva(
      examenId,
      estudianteId,
      preguntaId,
    );
    const fila = await this.buscarPropia(examenId, estudianteId, preguntaId, imagenId);
    return this.leerArchivo(fila);
  }

  // -------------------------------------------------------------------- docente

  async listarParaDocente(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    letra: string,
    docenteId: number,
  ): Promise<FotoProcedimiento[]> {
    await this.exigirExamenDelDocente(examenId, docenteId);
    return this.listar(examenId, estudianteId, preguntaId, letra);
  }

  async obtenerArchivoParaDocente(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    imagenId: string,
    docenteId: number,
  ): Promise<{ contenido: Buffer; mime: string }> {
    await this.exigirExamenDelDocente(examenId, docenteId);
    const fila = await this.buscarPropia(examenId, estudianteId, preguntaId, imagenId);
    return this.leerArchivo(fila);
  }

  // ------------------------------------------------------------------- internos

  private async listar(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    letra: string,
  ): Promise<FotoProcedimiento[]> {
    const filas = await this.dataSource.getRepository(RespuestaImagen).find({
      where: {
        examen_id: examenId,
        estudiante_id: estudianteId,
        pregunta_id: preguntaId,
        letra,
      },
      order: { creada_en: 'ASC' },
    });
    return filas.map(aFoto);
  }

  private async exigirProcedimiento(preguntaId: number, letra: string): Promise<void> {
    const pregunta = await this.dataSource.getRepository(Pregunta).findOne({
      where: { pregunta_id: preguntaId },
      select: { pregunta_id: true, requiere_procedimiento: true },
    });
    if (!pregunta?.requiere_procedimiento) {
      throw new BadRequestException('Esta pregunta no pide foto del procedimiento.');
    }

    const inciso = await this.dataSource.getRepository(Inciso).findOne({
      where: { pregunta_id: preguntaId, letra },
      select: { pregunta_id: true },
    });
    if (!inciso) throw new NotFoundException('El inciso no existe.');
  }

  private async exigirExamenDelDocente(examenId: number, docenteId: number): Promise<void> {
    const examen = await this.dataSource.getRepository(Examen).findOne({
      where: { examen_id: examenId, docente_id: docenteId },
      select: { examen_id: true },
    });
    if (!examen) {
      throw new NotFoundException('La evaluación no existe o no pertenece al docente.');
    }
  }

  private async buscarPropia(
    examenId: number,
    estudianteId: number,
    preguntaId: number,
    imagenId: string,
  ): Promise<RespuestaImagen> {
    const fila = await this.dataSource.getRepository(RespuestaImagen).findOne({
      where: {
        imagen_id: imagenId,
        examen_id: examenId,
        estudiante_id: estudianteId,
        pregunta_id: preguntaId,
      },
    });
    if (!fila) throw new NotFoundException('La foto no existe.');
    return fila;
  }

  private async leerArchivo(fila: RespuestaImagen): Promise<{ contenido: Buffer; mime: string }> {
    try {
      return { contenido: await this.almacen.leer(fila.clave), mime: fila.mime_type };
    } catch (error) {
      if (error instanceof ErrorAlmacenRespuestas) {
        throw new NotFoundException('La foto no está disponible.');
      }
      throw error;
    }
  }
}
