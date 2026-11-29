/**
 * Resumen del estado de la rendición de UNA evaluación para el estudiante
 * autenticado. Solo contiene lo necesario para pintar la tarjeta de
 * "Mis evaluaciones" (sin respuestas, notas ni preguntas).
 */
export class RendicionEstadoEstudianteDto {
  // Evaluación a la que pertenece la rendición.
  examen_id: number;
  // 'en_curso' | 'enviada' | 'corregida' (se deja como string por si el backend agrega más).
  estado: string;
  // true cuando el docente debe desbloquear la rendición (HU-43).
  bloqueada_seguridad: boolean;
  // Fecha en que el estudiante entregó (null mientras siga en curso).
  fecha_envio: Date | null;
}
