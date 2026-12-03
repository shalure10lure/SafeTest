import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsString,
  MaxLength,
} from 'class-validator';

/** Cuerpo de POST /paralelos/:id/invitaciones/lote */
export class CreateInvitacionesLoteDto {
  @IsArray({ message: 'Envía una lista de correos.' })
  @ArrayNotEmpty({ message: 'Agrega al menos un correo.' })
  @ArrayMaxSize(100, {
    message: 'Puedes invitar hasta 100 estudiantes por envío.',
  })
  @IsString({ each: true })
  @MaxLength(150, {
    each: true,
    message: 'Hay un correo demasiado largo.',
  })
  correos: string[];
}
