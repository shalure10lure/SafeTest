import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Max, Min } from 'class-validator';

/** Ampliación de tiempo de una evaluación ya publicada (solo puede aumentar). */
export class AmpliarTiempoDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La duración debe ser un número entero de minutos' })
  @Min(5, { message: 'La duración mínima es de 5 minutos' })
  @Max(720, { message: 'La duración máxima es de 12 horas' })
  duracion_min?: number;

  @IsOptional()
  @IsDateString({}, { message: 'La nueva fecha de cierre no es válida' })
  disponible_hasta?: string;
}
