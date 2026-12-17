import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  MaxLength,
} from 'class-validator';

export class CrearEquipoDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  nombre?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  @Type(() => Number)
  estudiante_ids?: number[];
}

export class RenombrarEquipoDto {
  @IsString()
  @IsNotEmpty({ message: 'El nombre del equipo es obligatorio' })
  @MaxLength(100)
  nombre: string;
}

export class AgregarIntegranteDto {
  @IsInt()
  @Min(1)
  estudiante_id: number;
}

export class FormarEquiposDto {
  /**
   * false (por defecto): completa los equipos existentes y crea nuevos solo
   * para quienes siguen sin equipo.
   * true: borra los equipos actuales y los arma de nuevo (solo si todavía no
   * tienen trabajo registrado).
   */
  @IsOptional()
  @IsBoolean()
  rehacer?: boolean;
}
