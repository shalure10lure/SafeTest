import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { ESTADOS_TAREA, type EstadoTarea } from '../entity/tarea-equipo.entity';

export class CrearTareaDto {
  @IsString()
  @IsNotEmpty({ message: 'Escribe qué hay que hacer' })
  @MaxLength(200)
  titulo: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'La descripción es demasiado larga' })
  descripcion?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  asignada_a_id?: number | null;
}

export class ActualizarTareaDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  titulo?: string;

  /** null o vacío borra la descripción. */
  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'La descripción es demasiado larga' })
  descripcion?: string | null;

  @IsOptional()
  @IsIn(ESTADOS_TAREA, { message: 'Estado de tarea no válido' })
  estado?: EstadoTarea;

  /** null deja la tarea sin responsable. */
  @IsOptional()
  @IsInt()
  @Min(1)
  asignada_a_id?: number | null;
}

export class GuardarRespuestaGrupalDto {
  @IsString()
  @MaxLength(20000, { message: 'La respuesta es demasiado larga' })
  texto: string;

  /** Versión que el estudiante tenía en pantalla (control de edición simultánea). */
  @IsOptional()
  @IsInt()
  @Min(0)
  version?: number;
}

export class ValoracionDto {
  @IsInt()
  @Min(1)
  evaluado_id: number;

  @IsInt()
  @Min(1, { message: 'La valoración va de 1 a 5' })
  @Max(5, { message: 'La valoración va de 1 a 5' })
  puntaje: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comentario?: string | null;
}

export class GuardarValoracionesDto {
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ValoracionDto)
  valoraciones: ValoracionDto[];
}
