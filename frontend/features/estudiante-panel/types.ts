/** Paralelo en el que el estudiante está inscrito. */
export interface ParaleloEstudiante {
    paralelo_id: number;
    nombre_paralelo: string;
    materia: string | null;
    // Periodo académico, ej. "2026-II".
    periodo: string | null;
    docente: string | null;
}

/** Evaluación vinculada a un paralelo (el estado lo calcula la pantalla). */
export interface EvaluacionParalelo {
    examen_id: number;
    titulo: string | null;
    disponible_desde: string | null;
    disponible_hasta: string | null;
}

/** Detalle de un paralelo. */
export interface DetalleParalelo extends ParaleloEstudiante {
    docente_correo: string | null;
    evaluaciones: EvaluacionParalelo[];
}

/** Fila del historial (solo resultados publicados). */
export interface FilaHistorial {
    examen_id: number;
    titulo: string | null;
    materia: string | null;
    periodo: string | null;
    nota_final: string;
    puntaje_total: string | null;
    fecha_envio: string | null;
    retroalimentacion_disponible: boolean;
}
