/** Proyección pública posterior a la publicación de calificaciones. */
export interface ResultadoCodigoEstudiante {
    lenguaje: 'python3' | 'cpp' | null;
    codigo: string | null;
    porcentaje_motor: number | null;
    casos_publicos: {
        orden: number;
        estado: 'correcto' | 'incorrecto' | 'sin_respuesta' | 'tiempo_excedido' | 'error_ejecucion' | 'limite_recursos';
    }[];
}
