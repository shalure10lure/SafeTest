import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const NOTA = { maxDecimalPlaces: 2 } as const;

export class CalificarEquipoDto {
  @IsNumber(NOTA, { message: 'La nota admite hasta 2 decimales' })
  @Min(0, { message: 'La nota no puede ser negativa' })
  @Max(100, { message: 'La nota máxima es 100' })
  nota_grupal: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  observaciones?: string | null;
}

export class CalificarIndividualDto {
  @IsNumber(NOTA, { message: 'La nota admite hasta 2 decimales' })
  @Min(0)
  @Max(100)
  nota_individual: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  observaciones?: string | null;
}

export class CalificarRespuestaDto {
  @IsNumber(NOTA)
  @Min(0)
  puntaje: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  retroalimentacion?: string | null;
}
