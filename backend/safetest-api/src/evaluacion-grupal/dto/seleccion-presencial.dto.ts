import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CriterioGrupalDto {
  @IsIn(['compartida', 'individual'])
  alcance: 'compartida' | 'individual';

  @IsInt()
  @Min(1)
  tema_id: number;

  @IsOptional()
  @IsIn(['facil', 'media', 'dificil'])
  dificultad?: string | null;

  @IsInt()
  @Min(1)
  @Max(50)
  cantidad: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1000)
  puntaje?: number | null;
}

export class GuardarSeleccionPresencialDto {
  @IsIn(['compartida', 'individual', 'mixta'])
  distribucion: 'compartida' | 'individual' | 'mixta';

  @IsIn(['manual', 'aleatorio'])
  modo_seleccion: 'manual' | 'aleatorio';

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CriterioGrupalDto)
  criterios: CriterioGrupalDto[];

  /** Solo en selección manual. */
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  preguntas?: number[];
}
