import type { EspacioTrabajo } from './types';

/**
 * Qué partes tiene realmente una evaluación grupal según su modalidad y su
 * configuración. Los textos para el estudiante salen de aquí para no prometer
 * cosas que no existen (respuestas individuales, valoración entre compañeros…).
 */
export interface PartesEvaluacion {
    /** Hay preguntas de respuesta individual. */
    individuales: boolean;
    /** Hay preguntas que el equipo responde junto. */
    colaborativas: boolean;
    /** El docente habilitó autoevaluación y valoración entre compañeros. */
    valoracion: boolean;
    /** Existe una entrega individual aparte de la del equipo. */
    entregaIndividual: boolean;
    /** La nota final incluye una parte individual. */
    notaIndividual: boolean;
}

export function partesEvaluacion(espacio: EspacioTrabajo): PartesEvaluacion {
    const { modalidad, ponderacion_grupal } = espacio.evaluacion;
    const preguntas = modalidad === 'documento' ? [] : (espacio.preguntas ?? []);
    const individuales = preguntas.some((p) => p.modo_respuesta === 'individual');
    const colaborativas = preguntas.some((p) => p.modo_respuesta !== 'individual');
    const valoracion = modalidad !== 'documento' && (espacio.valoraciones?.habilitada ?? false);
    return {
        individuales,
        colaborativas,
        valoracion,
        entregaIndividual: individuales || valoracion,
        notaIndividual: modalidad !== 'documento' && ponderacion_grupal < 100,
    };
}

/** Lo que se entrega aparte de la entrega final del equipo, en una frase; null si no hay nada aparte. */
export function descripcionPartesAparte(partes: PartesEvaluacion): string | null {
    if (partes.individuales && partes.valoracion) return 'Tus respuestas individuales y tu valoración del equipo se entregan aparte.';
    if (partes.individuales) return 'Tus respuestas individuales se entregan aparte.';
    if (partes.valoracion) return 'Tu valoración del equipo se entrega aparte.';
    return null;
}

/** Texto de la entrega final del equipo, ajustado a lo que la evaluación realmente tiene. */
export function descripcionEntregaFinal(partes: PartesEvaluacion): string {
    const base = 'Cuando el trabajo del equipo esté listo, cualquier integrante lo entrega por todos. Es una sola vez.';
    const aparte = descripcionPartesAparte(partes);
    return aparte ? `${base} ${aparte}` : base;
}

/** Cómo se calcula la nota final, según la ponderación y la modalidad. */
export function descripcionCalificacion(modalidad: EspacioTrabajo['evaluacion']['modalidad'], ponderacionGrupal: number): string {
    if (modalidad === 'documento' || ponderacionGrupal >= 100) return 'Todos los integrantes reciben la misma calificación del equipo.';
    if (ponderacionGrupal <= 0) return 'Tu nota final será tu nota individual.';
    return `Tu nota final será ${ponderacionGrupal}% la nota del equipo y ${100 - ponderacionGrupal}% tu nota individual.`;
}

/** Descripción de la tarjeta de preguntas, sin mencionar lo que no existe. */
export function descripcionPreguntas(partes: PartesEvaluacion): string {
    if (partes.colaborativas && partes.individuales) {
        return 'En las preguntas del equipo, lo que guarde un integrante lo ve todo el equipo. En las individuales, solo tú y tu docente ven tu respuesta.';
    }
    if (partes.individuales) return 'Cada integrante responde por su cuenta: solo tú y tu docente ven tu respuesta.';
    return 'Estas preguntas las responde el equipo: lo que guarde un integrante lo ve todo el equipo.';
}
