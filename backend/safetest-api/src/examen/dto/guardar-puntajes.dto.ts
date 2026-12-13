import { Type } from 'class-transformer';
import {
    ArrayMaxSize,
    ArrayMinSize,
    ArrayUnique,
    IsArray,
    IsInt,
    IsNumber,
    IsOptional,
    IsPositive,
    Min,
    ValidateNested,
} from 'class-validator';

import { PuntajePreguntaDto } from './guardar-seleccion.dto';

/** Puntaje uniforme de cada pregunta de un tema en una evaluación aleatoria. */
export class PuntajeTemaDto {
    @Type(() => Number)
    @IsInt({ message: 'El identificador del tema debe ser un número entero' })
    @Min(1, { message: 'El identificador del tema debe ser mayor que cero' })
    tema_id: number;

    @Type(() => Number)
    @IsNumber(
        { maxDecimalPlaces: 6 },
        {
            message:
                'El puntaje por pregunta del tema debe ser un número con un máximo de 6 decimales',
        },
    )
    @IsPositive({
        message: 'El puntaje por pregunta del tema debe ser mayor que cero',
    })
    puntaje: number;
}

/**
 * Puntajes propios de las preguntas ya seleccionadas en una evaluación.
 *
 * En modo manual se envía `puntajes` (lista parcial permitida). En modo
 * aleatorio se envía `puntajes_temas` con el valor uniforme de cada tema.
 */
export class GuardarPuntajesDto {
    @IsOptional()
    @IsArray({ message: 'Los puntajes deben enviarse como una lista' })
    @ArrayMinSize(1, { message: 'Debe indicar al menos un puntaje' })
    @ArrayMaxSize(200, { message: 'No se pueden guardar más de 200 puntajes' })
    @ArrayUnique((item: PuntajePreguntaDto) => item.pregunta_id, {
        message: 'No se puede repetir una pregunta en los puntajes',
    })
    @ValidateNested({ each: true })
    @Type(() => PuntajePreguntaDto)
    puntajes?: PuntajePreguntaDto[];

    @IsOptional()
    @IsArray({ message: 'Los puntajes por tema deben enviarse como una lista' })
    @ArrayMinSize(1, { message: 'Debe indicar al menos un tema' })
    @ArrayMaxSize(50, { message: 'No se pueden guardar más de 50 temas' })
    @ArrayUnique((item: PuntajeTemaDto) => item.tema_id, {
        message: 'No se puede repetir un tema en los puntajes',
    })
    @ValidateNested({ each: true })
    @Type(() => PuntajeTemaDto)
    puntajes_temas?: PuntajeTemaDto[];
}
