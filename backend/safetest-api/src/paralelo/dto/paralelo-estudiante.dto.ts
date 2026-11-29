/** Paralelo en el que el estudiante está inscrito (tarjeta de "Mis paralelos"). */
export class ParaleloEstudianteDto {
  paralelo_id: number;
  nombre_paralelo: string;
  // Nombre de la materia (puede faltar si se eliminó).
  materia: string | null;
  // Periodo académico, por ejemplo "2026-II".
  periodo: string | null;
  docente: string | null;
}

/** Evaluación vinculada a un paralelo (solo datos de cabecera, sin preguntas). */
export class EvaluacionParaleloEstudianteDto {
  examen_id: number;
  titulo: string | null;
  disponible_desde: Date | null;
  disponible_hasta: Date | null;
}

/** Detalle de un paralelo del estudiante. */
export class DetalleParaleloEstudianteDto extends ParaleloEstudianteDto {
  docente_correo: string | null;
  evaluaciones: EvaluacionParaleloEstudianteDto[];
}

/** Fila del historial: solo evaluaciones con resultado ya publicado. */
export class HistorialEstudianteDto {
  examen_id: number;
  titulo: string | null;
  materia: string | null;
  periodo: string | null;
  nota_final: string;
  puntaje_total: string | null;
  fecha_envio: Date | null;
  // true si el docente dejó al menos un comentario en alguna respuesta.
  retroalimentacion_disponible: boolean;
}
