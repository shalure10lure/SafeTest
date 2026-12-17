import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import {
  MODALIDADES_GRUPALES,
  MODOS_RESPUESTA,
  type ModalidadGrupal,
  type ModoRespuesta,
} from '../entity/evaluacion-grupal.entity';

export class CrearEvaluacionGrupalDto {
  @IsInt({ message: 'Selecciona un paralelo' })
  @Min(1)
  paralelo_id: number;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El título es obligatorio' })
  @MaxLength(200, { message: 'El título no puede superar los 200 caracteres' })
  titulo: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  instrucciones?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  rubrica?: string | null;

  @IsIn(MODALIDADES_GRUPALES, {
    message: 'La modalidad debe ser documento, preguntas o mixta',
  })
  modalidad: ModalidadGrupal;

  @IsOptional()
  @IsIn(MODOS_RESPUESTA, {
    message: 'El modo de respuesta debe ser colaborativa o individual',
  })
  modo_respuesta?: ModoRespuesta;

  @IsOptional()
  @IsInt()
  @Min(2, { message: 'Un equipo necesita al menos 2 integrantes' })
  @Max(10, { message: 'Un equipo puede tener como máximo 10 integrantes' })
  integrantes_por_equipo?: number;

  @IsOptional()
  @IsBoolean()
  ver_otros_equipos?: boolean;

  @IsOptional()
  @IsBoolean()
  evaluacion_pares?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  ponderacion_grupal?: number;

  @IsOptional()
  @IsDateString({}, { message: 'La fecha de inicio no es válida' })
  disponible_desde?: string | null;

  @IsOptional()
  @IsDateString({}, { message: 'La fecha límite no es válida' })
  disponible_hasta?: string | null;
}

/** El paralelo no se cambia después de crear (los equipos dependen de él). */
export class ActualizarEvaluacionGrupalDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El título no puede estar vacío' })
  @MaxLength(200)
  titulo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descripcion?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  instrucciones?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  rubrica?: string | null;

  @IsOptional()
  @IsIn(MODALIDADES_GRUPALES)
  modalidad?: ModalidadGrupal;

  @IsOptional()
  @IsIn(MODOS_RESPUESTA)
  modo_respuesta?: ModoRespuesta;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(10)
  integrantes_por_equipo?: number;

  @IsOptional()
  @IsBoolean()
  ver_otros_equipos?: boolean;

  @IsOptional()
  @IsBoolean()
  equipos_bloqueados?: boolean;

  @IsOptional()
  @IsBoolean()
  evaluacion_pares?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  ponderacion_grupal?: number;

  @IsOptional()
  @IsDateString()
  disponible_desde?: string | null;

  @IsOptional()
  @IsDateString()
  disponible_hasta?: string | null;

  /** Nota opcional del docente que se muestra a los estudiantes si la evaluación ya está publicada. */
  @IsOptional()
  @IsString()
  @MaxLength(400)
  aviso_docente?: string;

  /** Obligatorio al corregir una evaluación publicada: queda registrado y los estudiantes lo ven. */
  @IsOptional()
  @IsString()
  @MaxLength(400)
  motivo_correccion?: string;
}

export class PreguntaGrupalDto {
  /** Si viene, se conserva la pregunta (y sus respuestas); si no, se crea. */
  @IsOptional()
  @IsInt()
  @Min(1)
  id?: number;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El enunciado no puede estar vacío' })
  @MaxLength(4000)
  enunciado: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'El puntaje admite hasta 2 decimales' })
  @Min(0.01, { message: 'El puntaje debe ser mayor que 0' })
  @Max(1000)
  puntaje: number;

  /** Quién responde esta pregunta: el equipo (una respuesta) o cada integrante. */
  @IsOptional()
  @IsIn(MODOS_RESPUESTA, { message: 'El modo de respuesta debe ser colaborativa o individual' })
  modo_respuesta?: ModoRespuesta;
}

export class GuardarPreguntasGrupalesDto {
  @IsArray()
  @ArrayMaxSize(50, { message: 'Máximo 50 preguntas por evaluación' })
  @ValidateNested({ each: true })
  @Type(() => PreguntaGrupalDto)
  preguntas: PreguntaGrupalDto[];

  /** Nota opcional del docente que se muestra a los estudiantes si la evaluación ya está publicada. */
  @IsOptional()
  @IsString()
  @MaxLength(400)
  aviso_docente?: string;

  /** Obligatorio al corregir una evaluación publicada: queda registrado y los estudiantes lo ven. */
  @IsOptional()
  @IsString()
  @MaxLength(400)
  motivo_correccion?: string;
}

export class GenerarPreguntasIaDto {
  @IsInt()
  @Min(1, { message: 'Genera al menos una pregunta' })
  @Max(5, { message: 'Puedes generar como máximo 5 preguntas a la vez' })
  cantidad: number;
}

export class DuplicarEvaluacionGrupalDto {
  /** Paralelo de la copia. Si no viene, queda en el mismo paralelo. */
  @IsOptional()
  @IsInt()
  @Min(1)
  paralelo_id?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  titulo?: string;
}

export class PublicarCalificacionesDto {
  /** Publica aunque queden estudiantes sin nota final. */
  @IsOptional()
  @IsBoolean()
  forzar?: boolean;
}
