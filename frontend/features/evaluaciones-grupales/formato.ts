import type { EstadoVentana, Modalidad, ModoRespuesta } from './types';

export const EXAMEN_GRUPAL_PRESENCIAL_VISIBLE = false;

const FECHA_HORA = new Intl.DateTimeFormat('es-BO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/La_Paz',
});

export function fechaHora(valor: string | null | undefined): string {
    if (!valor) return '—';
    const fecha = new Date(valor);
    return Number.isNaN(fecha.getTime()) ? '—' : FECHA_HORA.format(fecha);
}

export function nota(valor: number | null | undefined): string {
    if (valor === null || valor === undefined) return '—';
    return Number.isInteger(valor) ? String(valor) : valor.toFixed(2);
}

export function tamano(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const ETIQUETA_MODALIDAD: Record<Modalidad, string> = {
    documento: 'Documento o proyecto',
    preguntas: 'Preguntas',
    mixta: 'Preguntas y documento',
};

export const ETIQUETA_MODO: Record<ModoRespuesta, string> = {
    colaborativa: 'El equipo responde junto',
    individual: 'Cada integrante responde',
};

export const ETIQUETA_VENTANA: Record<EstadoVentana, string> = {
    borrador: 'Borrador',
    proxima: 'Próximamente',
    abierta: 'Abierta',
    cerrada: 'Cerrada',
};

/** Convierte un ISO de la API al valor de <input type="datetime-local"> (hora local). */
export function aInputFecha(valor: string | null | undefined): string {
    if (!valor) return '';
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return '';
    const desfase = fecha.getTimezoneOffset() * 60000;
    return new Date(fecha.getTime() - desfase).toISOString().slice(0, 16);
}

/** Convierte el valor de <input type="datetime-local"> a ISO (o null si está vacío). */
export function desdeInputFecha(valor: string): string | null {
    return valor ? new Date(valor).toISOString() : null;
}

/** Cómo el docente piensa la evaluación (en vez del dato técnico «modalidad»). */
export function tipoEvaluacion(modalidad: Modalidad): string {
    if (modalidad === 'documento') return 'Proyecto en casa';
    if (modalidad === 'mixta') return 'Proyecto con preguntas';
    return 'Examen grupal';
}

/** Nombre del paso 2 del asistente, según lo que se evalúa. */
export function nombrePasoActividad(modalidad: Modalidad): string {
    if (modalidad === 'documento') return 'Proyecto';
    if (modalidad === 'preguntas') return 'Preguntas';
    return 'Proyecto y preguntas';
}
