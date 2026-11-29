import type { Tono } from '@/components/ui/Card';
import type { ResultadoListadoEstudiante } from '@/features/resultados-estudiante/resultados.types';

import type {
    EvaluacionAsignada,
    RendicionResumenEstudiante,
} from './types';

/**
 * Estados que ve el estudiante en "Mis evaluaciones".
 * (Una evaluación NO asignada nunca llega aquí: el backend solo devuelve
 * las evaluaciones asignadas al estudiante, por eso no existe ese estado.)
 */
export type EstadoVisualEvaluacion =
    | 'proxima' // todavía no abre
    | 'disponible' // abierta y sin iniciar
    | 'en_curso' // la inició y puede continuar
    | 'entregada' // ya la envió
    | 'bloqueada' // no puede rendirla (ventana cerrada o bloqueo de seguridad)
    | 'sin_fecha'; // el docente aún no definió la ventana

/** Por qué está bloqueada (cambia el mensaje que se muestra). */
export type MotivoBloqueo = 'ventana_cerrada' | 'seguridad';

/** Resultado de calcular el estado de una tarjeta. */
export interface EstadoCalculado {
    estado: EstadoVisualEvaluacion;
    motivoBloqueo?: MotivoBloqueo;
    // true cuando el docente ya publicó la nota (solo aplica a entregadas).
    resultadoPublicado: boolean;
}

/** Texto y color de la insignia de cada estado. */
export const ETIQUETAS_ESTADO: Record<
    EstadoVisualEvaluacion,
    { etiqueta: string; tono: Tono }
> = {
    proxima: { etiqueta: 'Próxima', tono: 'slate' },
    disponible: { etiqueta: 'Disponible', tono: 'emerald' },
    en_curso: { etiqueta: 'En curso', tono: 'blue' },
    entregada: { etiqueta: 'Entregada', tono: 'violet' },
    bloqueada: { etiqueta: 'Bloqueada', tono: 'amber' },
    sin_fecha: { etiqueta: 'Fechas por confirmar', tono: 'slate' },
};

/** Pestañas del filtro de la pantalla. */
export type FiltroEvaluaciones =
    | 'todas'
    | 'proximas'
    | 'disponibles'
    | 'en_curso'
    | 'entregadas'
    | 'finalizadas'
    | 'bloqueadas';

export const FILTROS: { valor: FiltroEvaluaciones; etiqueta: string }[] = [
    { valor: 'todas', etiqueta: 'Todas' },
    { valor: 'proximas', etiqueta: 'Próximas' },
    { valor: 'disponibles', etiqueta: 'Disponibles' },
    { valor: 'en_curso', etiqueta: 'En curso' },
    { valor: 'entregadas', etiqueta: 'Entregadas' },
    { valor: 'finalizadas', etiqueta: 'Finalizadas' },
    { valor: 'bloqueadas', etiqueta: 'Bloqueadas' },
];

/**
 * Combina la disponibilidad (fechas), la rendición del estudiante y el
 * resultado publicado para decidir qué estado mostrar.
 * El orden de las reglas importa: lo que ya hizo el estudiante manda
 * sobre las fechas.
 */
export function calcularEstado(
    evaluacion: EvaluacionAsignada,
    rendicion?: RendicionResumenEstudiante,
    resultado?: ResultadoListadoEstudiante,
): EstadoCalculado {
    // 1) Si ya entregó, la evaluación está "Entregada" sin importar las fechas.
    if (
        rendicion &&
        (rendicion.estado === 'enviada' || rendicion.estado === 'corregida')
    ) {
        return {
            estado: 'entregada',
            resultadoPublicado: resultado?.estado === 'publicado',
        };
    }

    // 2) Rendición en curso pero bloqueada por el cambio de pestaña (HU-43).
    if (rendicion?.estado === 'en_curso' && rendicion.bloqueada_seguridad) {
        return {
            estado: 'bloqueada',
            motivoBloqueo: 'seguridad',
            resultadoPublicado: false,
        };
    }

    // 3) La ventana cerró y no registró entrega.
    if (evaluacion.estado_disponibilidad === 'finalizada') {
        return {
            estado: 'bloqueada',
            motivoBloqueo: 'ventana_cerrada',
            resultadoPublicado: false,
        };
    }

    // 4) Todavía no abre.
    if (evaluacion.estado_disponibilidad === 'proxima') {
        return { estado: 'proxima', resultadoPublicado: false };
    }

    // 5) Está abierta: puede ser nueva o un intento ya iniciado.
    if (evaluacion.estado_disponibilidad === 'disponible') {
        return {
            estado: rendicion?.estado === 'en_curso' ? 'en_curso' : 'disponible',
            resultadoPublicado: false,
        };
    }

    // 6) Sin ventana válida definida por el docente.
    return { estado: 'sin_fecha', resultadoPublicado: false };
}

/** ¿La evaluación pertenece a la pestaña elegida? */
export function coincideConFiltro(
    filtro: FiltroEvaluaciones,
    evaluacion: EvaluacionAsignada,
    calculado: EstadoCalculado,
): boolean {
    switch (filtro) {
        case 'todas':
            return true;
        case 'proximas':
            return calculado.estado === 'proxima';
        case 'disponibles':
            return calculado.estado === 'disponible';
        case 'en_curso':
            return calculado.estado === 'en_curso';
        case 'entregadas':
            return calculado.estado === 'entregada';
        case 'finalizadas':
            // "Finalizada" = la ventana ya cerró (la haya entregado o no).
            return evaluacion.estado_disponibilidad === 'finalizada';
        case 'bloqueadas':
            return calculado.estado === 'bloqueada';
    }
}
