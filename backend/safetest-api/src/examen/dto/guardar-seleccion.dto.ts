import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    ArrayMinSize,
    ArrayUnique,
    IsArray,
    IsIn,
    IsInt,
    IsNumber,
    IsOptional,
    IsPositive,
    IsString,
    Length,
    Min,
    ValidateIf,
    ValidateNested,
} from 'class-validator';

export class CriterioTemaDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    tema_id: number;

    @IsIn(['facil', 'media', 'dificil'], {
        message: 'La dificultad debe ser facil, media o dificil',
    })
    dificultad: 'facil' | 'media' | 'dificil';

    @Type(() => Number)
    @IsInt()
    @Min(1)
    cantidad: number;
}

/**
 * Puntaje propio de un inciso dentro de la evaluación. La suma de los incisos
 * de una pregunta debe coincidir con el puntaje de la pregunta.
 */
export class PuntajeIncisoDto {
    @IsString({ message: 'La letra del inciso debe ser texto' })
    @Length(1, 10, {
        message: 'La letra del inciso debe tener entre 1 y 10 caracteres',
    })
    letra: string;

    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        {
            message:
                'El puntaje del inciso debe ser un número con un máximo de 2 decimales',
        },
    )
    @IsPositive({ message: 'El puntaje del inciso debe ser mayor que cero' })
    puntaje: number;
}

/**
 * Puntaje propio de una pregunta dentro de la evaluación. Es independiente del
 * puntaje del banco: al agregar la pregunta se propone la suma de sus incisos,
 * pero el docente puede ajustarlo.
 */
export class PuntajePreguntaDto {
    @Type(() => Number)
    @IsInt({ message: 'El identificador de la pregunta debe ser un número entero' })
    @Min(1, { message: 'El identificador de la pregunta debe ser mayor que cero' })
    pregunta_id: number;

    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 2 },
        {
            message:
                'El puntaje de la pregunta debe ser un número con un máximo de 2 decimales',
        },
    )
    @IsPositive({ message: 'El puntaje de la pregunta debe ser mayor que cero' })
    puntaje: number;

    // Pesos opcionales de los incisos. Solo se envían para preguntas con más
    // de un inciso; si faltan se conserva el reparto proporcional del banco.
    @IsOptional()
    @IsArray()
    @ArrayMinSize(1, {
        message: 'Si se indican incisos, debe enviarse al menos uno',
    })
    @ArrayMaxSize(50)
    @ArrayUnique((item: PuntajeIncisoDto) => item.letra, {
        message: 'No se puede repetir la letra de un inciso',
    })
    @ValidateNested({ each: true })
    @Type(() => PuntajeIncisoDto)
    incisos?: PuntajeIncisoDto[];
}

export class GuardarSeleccionDto {
    @IsIn(['manual', 'aleatorio'], {
        message: 'El modo de selección debe ser manual o aleatorio',
    })
    modo_seleccion: 'manual' | 'aleatorio';

    // Solo se exige en modo manual.
    @ValidateIf((dto: GuardarSeleccionDto) => dto.modo_seleccion === 'manual')
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(200)
    @ArrayUnique()
    @Type(() => Number)
    @IsInt({ each: true })
    @Min(1, { each: true })
    pregunta_ids?: number[];

    // Puntajes propios de las preguntas. Si se omite una pregunta, se usa el
    // puntaje del banco (suma de los `puntaje_max` de sus incisos).
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(200)
    @ArrayUnique((item: PuntajePreguntaDto) => item.pregunta_id)
    @ValidateNested({ each: true })
    @Type(() => PuntajePreguntaDto)
    puntajes?: PuntajePreguntaDto[];

    // Solo se exige en modo aleatorio.
    @ValidateIf((dto: GuardarSeleccionDto) => dto.modo_seleccion === 'aleatorio')
    @IsArray()
    @ArrayMinSize(1)
    @ArrayMaxSize(50)
    @ValidateNested({ each: true })
    @Type(() => CriterioTemaDto)
    criterios?: CriterioTemaDto[];
}
