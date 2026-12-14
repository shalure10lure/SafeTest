import {
  Catch,
  PayloadTooLargeException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';

import { maxBytesEntrega } from './almacen-entregas';

/** Traduce el error de tamaño de multer a un mensaje claro en español. */
@Catch(PayloadTooLargeException)
export class EntregaTamanoFilter implements ExceptionFilter {
  catch(_excepcion: PayloadTooLargeException, host: ArgumentsHost): void {
    const respuesta = host.switchToHttp().getResponse<Response>();
    const limiteMb = Math.floor(maxBytesEntrega() / 1024 / 1024);

    respuesta.status(413).json({
      statusCode: 413,
      error: 'Payload Too Large',
      message: `El archivo supera el tamaño máximo de ${limiteMb} MB.`,
    });
  }
}
