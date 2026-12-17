import { Injectable, Logger, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

const PATRON_CLAVE = /^(entregas\/\d+\/\d+|guias\/\d+\/guia)-[0-9a-f-]{36}\.(pdf|docx|txt)$/;
const MAX_BYTES_POR_DEFECTO = 10 * 1024 * 1024;

/** Tamaño máximo de una entrega, en bytes (ENTREGA_MAX_BYTES, 10 MiB por defecto). */
export function maxBytesEntrega(env: NodeJS.ProcessEnv = process.env): number {
  const valor = Number(env.ENTREGA_MAX_BYTES);
  return Number.isInteger(valor) && valor > 0 ? valor : MAX_BYTES_POR_DEFECTO;
}

/**
 * Almacenamiento local de los documentos entregados.
 *
 * La carpeta queda fuera de src/dist y no se sirve por HTTP: los archivos solo
 * salen por el endpoint de descarga, que comprueba quién pregunta. El nombre
 * del archivo subido NUNCA se usa como ruta; la clave la genera el servidor.
 */
@Injectable()
export class AlmacenEntregas implements OnModuleInit {
  private readonly logger = new Logger(AlmacenEntregas.name);
  private readonly base = resolve(process.env.ENTREGA_STORAGE_DIR ?? 'storage/entregas');

  async onModuleInit(): Promise<void> {
    try {
      await mkdir(this.base, { recursive: true });
    } catch {
      this.logger.error('No se pudo preparar el directorio de entregas.');
    }
  }

  generarClave(evaluacionId: number, equipoId: number, extension: string): string {
    return `entregas/${evaluacionId}/${equipoId}-${randomUUID()}${extension}`;
  }

  /** Clave para la guía del docente (documento de apoyo de la evaluación). */
  generarClaveGuia(evaluacionId: number, extension: string): string {
    return `guias/${evaluacionId}/guia-${randomUUID()}${extension}`;
  }

  async guardar(clave: string, contenido: Buffer): Promise<void> {
    const ruta = this.resolverRuta(clave);

    try {
      await mkdir(dirname(ruta), { recursive: true });
      await writeFile(ruta, contenido, { mode: 0o600, flag: 'wx' });
    } catch {
      this.logger.error('No se pudo guardar una entrega en disco.');
      throw new ServiceUnavailableException('No se pudo guardar el archivo. Inténtalo de nuevo.');
    }
  }

  async leer(clave: string): Promise<Buffer> {
    try {
      return await readFile(this.resolverRuta(clave));
    } catch {
      throw new ServiceUnavailableException('No se pudo leer el archivo entregado.');
    }
  }

  /** Borra un archivo; si ya no existe, no es un error. */
  async eliminar(clave: string): Promise<void> {
    try {
      await unlink(this.resolverRuta(clave));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn('No se pudo borrar un archivo de entrega anterior.');
      }
    }
  }

  private resolverRuta(clave: string): string {
    if (!PATRON_CLAVE.test(clave)) {
      throw new ServiceUnavailableException('Clave de archivo no válida.');
    }

    const ruta = resolve(this.base, clave);
    if (!ruta.startsWith(this.base + sep)) {
      throw new ServiceUnavailableException('Clave de archivo no válida.');
    }

    return ruta;
  }
}
