import {
  IsInt,
  IsObject,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class GuardarRespuestaPresencialDto {
  @IsInt()
  @Min(0)
  version: number;

  @IsObject()
  contenido: Record<string, unknown>;
}

export class EntregarPresencialDto {
  @IsIn(['compartida', 'individual'])
  alcance: 'compartida' | 'individual';
}

export class CalificarRespuestaPresencialDto {
  @IsInt()
  @Min(1)
  version: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  puntaje: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  retroalimentacion?: string | null;
}

export class RevisarPropuestaPresencialDto {
  @IsInt()
  @Min(1)
  version: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  puntaje: number;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  retroalimentacion?: string | null;
}

export class VersionPropuestaPresencialDto {
  @IsInt()
  @Min(1)
  version: number;
}
