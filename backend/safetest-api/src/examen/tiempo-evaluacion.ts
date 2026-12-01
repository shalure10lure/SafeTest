import { BadRequestException } from '@nestjs/common';

/** Datos mínimos de una evaluación para validar una ampliación de tiempo. */
export interface TiempoActual {
  estado: string;
  duracion_min: number | null;
  disponible_desde: Date | null;
  disponible_hasta: Date | null;
}

/** Cambios que pide el docente (al menos uno). */
export interface AmpliacionSolicitada {
  duracion_min?: number;
  disponible_hasta?: Date;
}

/**
 * Valida que el cambio solo AMPLÍE el tiempo de una evaluación publicada que
 * todavía no terminó. Así nadie pierde tiempo ni se reinicia un intento.
 */
export function validarAmpliacionTiempo(
  actual: TiempoActual,
  pedido: AmpliacionSolicitada,
  ahora: Date,
): { duracion_min: number; disponible_hasta: Date } {
  if (actual.estado !== 'publicado') {
    throw new BadRequestException(
      'Solo se puede ampliar el tiempo de una evaluación publicada. Si está en borrador, cámbialo en el paso Configuración.',
    );
  }

  if (
    actual.duracion_min === null ||
    actual.disponible_desde === null ||
    actual.disponible_hasta === null
  ) {
    throw new BadRequestException(
      'La evaluación no tiene configurados su duración y su ventana de disponibilidad.',
    );
  }

  if (actual.disponible_hasta.getTime() <= ahora.getTime()) {
    throw new BadRequestException(
      'La evaluación ya finalizó; no se puede ampliar su tiempo.',
    );
  }

  if (
    pedido.duracion_min === undefined &&
    pedido.disponible_hasta === undefined
  ) {
    throw new BadRequestException(
      'Indica la nueva duración o la nueva fecha de cierre.',
    );
  }

  const duracion = pedido.duracion_min ?? actual.duracion_min;
  const hasta = pedido.disponible_hasta ?? actual.disponible_hasta;

  if (duracion < actual.duracion_min) {
    throw new BadRequestException(
      `La nueva duración no puede ser menor que la actual (${actual.duracion_min} min).`,
    );
  }

  if (hasta.getTime() < actual.disponible_hasta.getTime()) {
    throw new BadRequestException(
      'La nueva fecha de cierre no puede ser anterior a la actual.',
    );
  }

  if (
    duracion === actual.duracion_min &&
    hasta.getTime() === actual.disponible_hasta.getTime()
  ) {
    throw new BadRequestException(
      'Los valores indicados no amplían el tiempo actual.',
    );
  }

  const ventanaMin = (hasta.getTime() - actual.disponible_desde.getTime()) / 60000;
  if (ventanaMin < duracion) {
    throw new BadRequestException(
      `La ventana de disponibilidad (${Math.floor(ventanaMin)} min) no puede ser menor que la duración (${duracion} min).`,
    );
  }

  return { duracion_min: duracion, disponible_hasta: hasta };
}
