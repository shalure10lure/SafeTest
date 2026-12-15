import { Type } from 'class-transformer';
import {
  Allow, IsIn, IsInt, IsNotEmpty, IsNumber, ValidateIf,
  IsPositive, IsString, MaxLength, Min,
} from 'class-validator';

/** DTO independiente: no amplía los tipos que consume la IA. */
export class CrearPreguntaCodigoDto {
  @IsIn(['codigo'])
  tipo_respuesta: 'codigo';

  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  enunciado: string;

  @IsInt()
  @Min(1)
  materia_id: number;

  @IsInt()
  @Min(1)
  tema_id: number;

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @IsIn(['facil', 'media', 'dificil'])
  dificultad?: string;

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @IsString()
  @MaxLength(2000)
  explicacion?: string;

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @IsPositive()
  puntaje_max?: number;

  // Se conserva el objeto original; el validador de dominio comprueba sus
  // campos y tipos estrictamente (sin convertir "false" en true, por ejemplo).
  @Allow()
  configuracion_codigo: unknown;
}

/** Reemplaza la configuración completa de un ejercicio existente. */
export class ActualizarPreguntaCodigoDto {
  @IsIn(['codigo'])
  tipo_respuesta: 'codigo';

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  enunciado?: string;

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @IsInt()
  @Min(1)
  materia_id?: number;

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @IsInt()
  @Min(1)
  tema_id?: number;

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @IsIn(['facil', 'media', 'dificil'])
  dificultad?: string;

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @IsString()
  @MaxLength(2000)
  explicacion?: string;

  @ValidateIf((_objeto, valor) => valor !== undefined)
  @Type(() => Number)
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @IsPositive()
  puntaje_max?: number;

  @Allow()
  configuracion_codigo: unknown;
}
