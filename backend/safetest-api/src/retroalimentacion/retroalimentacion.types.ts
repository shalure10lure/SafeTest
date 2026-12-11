/** Contrato del módulo de retroalimentación personalizada del estudiante. */

export type NivelDesempeno = 'fortaleza' | 'en_proceso' | 'dificultad';

export type EstadoInciso =
  | 'correcto'
  | 'parcial'
  | 'incorrecto'
  | 'sin_respuesta';

export interface RespuestaCorrecta {
  opciones_correctas: { nro_opcion: number; texto_opcion: string }[];
  valor_correcto: string | null;
  tolerancia: string | null;
  solucion_referencia: string | null;
}

/** Pregunta ya valorada en la escala de la evaluación. */
export interface PreguntaCalculo {
  pregunta_id: number;
  orden: number;
  tema_id: number;
  nombre_tema: string;
  puntaje_max: number;
  puntaje_obtenido: number;
}

/**
 * Insumo de un inciso. `explicacion` y `respuesta_correcta` solo llegan con
 * contenido cuando el docente autorizó las respuestas correctas.
 */
export interface IncisoCalculo {
  pregunta_id: number;
  orden: number;
  letra: string;
  tema_id: number;
  nombre_tema: string;
  enunciado: string;
  enunciado_inciso: string;
  puntaje_max: number;
  puntaje_obtenido: number;
  estado: EstadoInciso;
  es_error: boolean;
  explicacion_error: string | null;
  explicacion: string | null;
  retroalimentacion: string | null;
  respuesta_estudiante: string | null;
  respuesta_correcta: RespuestaCorrecta | null;
}

export interface IncisoRetroalimentacion extends IncisoCalculo {
  porcentaje: number | null;
}

export interface TemaRetroalimentacion {
  tema_id: number;
  nombre_tema: string;
  preguntas: number;
  puntaje_max: number;
  puntaje_obtenido: number;
  porcentaje: number | null;
  nivel: NivelDesempeno | null;
  etiqueta: string;
  recomendacion: string;
}

export interface ResumenRetroalimentacion {
  porcentaje_general: number | null;
  temas_evaluados: number;
  fortalezas: number;
  en_proceso: number;
  dificultades: number;
  preguntas_totales: number;
  preguntas_con_puntaje_completo: number;
  incisos_totales: number;
  incisos_correctos: number;
  incisos_parciales: number;
  incisos_incorrectos: number;
  incisos_sin_respuesta: number;
}

export interface EntradaRetroalimentacion {
  preguntas: PreguntaCalculo[];
  incisos: IncisoCalculo[];
  nota_final: number | null;
  puntaje_total: number | null;
}

export interface RetroalimentacionCalculada {
  resumen: ResumenRetroalimentacion;
  temas: TemaRetroalimentacion[];
  fortalezas: TemaRetroalimentacion[];
  temas_a_reforzar: TemaRetroalimentacion[];
  temas_a_consolidar: TemaRetroalimentacion[];
  recomendaciones: string[];
  incisos: IncisoRetroalimentacion[];
}

/** Respuesta HTTP de `GET /estudiante/retroalimentacion/:examenId`. */
export interface RetroalimentacionEstudiante
  extends RetroalimentacionCalculada {
  examen_id: number;
  titulo: string | null;
  materia: string | null;
  docente: string | null;
  nota_final: string;
  puntaje_total: string | null;
  fecha_publicacion: Date;
  respuestas_correctas_disponibles: boolean;
}
