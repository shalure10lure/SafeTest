import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

import {
  RECURSOS_CONFIG,
  type RecursosConfig,
} from '../pregunta/recursos/recursos.config';
import type { ExtensionImagen } from '../pregunta/recursos/validar-recursos';

/** Clave generada por el servidor: estudiante, UUID y extensión. */
const PATRON_CLAVE = /^respuestas\/\d+\/[A-Za-z0-9][A-Za-z0-9._-]*$/;

export class ErrorAlmacenRespuestas extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'ErrorAlmacenRespuestas';
  }
}

/** El nombre enviado por el cliente nunca se usa para guardar. */
export function claveParaFotoProcedimiento(
  estudianteId: number,
  extension: ExtensionImagen,
): string {
  return `respuestas/${estudianteId}/${randomUUID()}.${extension}`;
}

/**
 * Almacén privado de las fotos de procedimiento de los estudiantes.
 * Usa el mismo directorio base que las imágenes de pregunta, en una carpeta
 * propia; nada se sirve por HTTP salvo mediante endpoints autenticados.
 */
@Injectable()
export class AlmacenImagenesRespuesta implements OnModuleInit {
  private readonly logger = new Logger(AlmacenImagenesRespuesta.name);
  private readonly base: string;

  constructor(@Inject(RECURSOS_CONFIG) config: RecursosConfig) {
    this.base = resolve(config.directorioAlmacen);
  }

  async onModuleInit(): Promise<void> {
    try {
      await mkdir(this.base, { recursive: true });
    } catch {
      this.logger.error('No se pudo preparar el directorio de fotos de respuestas.');
    }
  }

  async guardar(clave: string, contenido: Buffer): Promise<void> {
    const ruta = this.resolverRuta(clave);

    try {
      await mkdir(dirname(ruta), { recursive: true });
      await writeFile(ruta, contenido, { mode: 0o600, flag: 'wx' });
    } catch (error) {
      this.logger.error(`No se pudo guardar una foto de respuesta (${codigo(error)}).`);
      throw new ErrorAlmacenRespuestas('No se pudo guardar la foto.');
    }
  }

  async leer(clave: string): Promise<Buffer> {
    const ruta = this.resolverRuta(clave);

    try {
      return await readFile(ruta);
    } catch (error) {
      if (codigo(error) === 'ENOENT') throw new ErrorAlmacenRespuestas('La foto no existe.');
      this.logger.error(`No se pudo leer una foto de respuesta (${codigo(error)}).`);
      throw new ErrorAlmacenRespuestas('No se pudo leer la foto.');
    }
  }

  /** Si ya no existe, la operación es exitosa. */
  async eliminar(clave: string): Promise<void> {
    const ruta = this.resolverRuta(clave);

    try {
      await unlink(ruta);
    } catch (error) {
      if (codigo(error) === 'ENOENT') return;
      this.logger.error(`No se pudo eliminar una foto de respuesta (${codigo(error)}).`);
      throw new ErrorAlmacenRespuestas('No se pudo eliminar la foto.');
    }
  }

  private resolverRuta(clave: string): string {
    if (!PATRON_CLAVE.test(clave)) {
      throw new ErrorAlmacenRespuestas('Clave de almacenamiento inválida.');
    }
    const ruta = resolve(this.base, clave);
    if (!ruta.startsWith(`${this.base}${sep}`)) {
      throw new ErrorAlmacenRespuestas('Clave de almacenamiento inválida.');
    }
    return ruta;
  }
}

function codigo(error: unknown): string {
  return (error as NodeJS.ErrnoException)?.code ?? 'desconocido';
}
