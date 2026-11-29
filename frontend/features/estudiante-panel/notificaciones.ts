import { calcularEstado } from '@/features/evaluaciones/estado-evaluacion-estudiante';
import type {
    EvaluacionAsignada,
    RendicionResumenEstudiante,
} from '@/features/evaluaciones/types';
import type { InvitacionEstudiante } from '@/features/invitacion/services/estudiante-invitaciones.service';
import type { ResultadoListadoEstudiante } from '@/features/resultados-estudiante/resultados.types';
import { ROUTES } from '@/constants/routes';

/** Tipos de aviso que ve el estudiante. */
export type TipoNotificacion = 'resultado' | 'invitacion' | 'evaluacion';

/** Un aviso de la campana: qué pasó, cuándo y a qué pantalla lleva. */
export interface NotificacionEstudiante {
    // Identificador estable (sirve para recordar si ya se leyó).
    id: string;
    tipo: TipoNotificacion;
    titulo: string;
    detalle: string;
    // Fecha en que ocurrió (ISO).
    fecha: string;
    // Pantalla a la que lleva al tocarla.
    href: string;
}

// Los resultados e invitaciones antiguos dejan de mostrarse pasado este tiempo.
const DIAS_VIGENCIA = 30;
// Máximo de avisos en la lista.
const MAXIMO = 15;

interface Entradas {
    evaluaciones: EvaluacionAsignada[];
    rendiciones: RendicionResumenEstudiante[];
    resultados: ResultadoListadoEstudiante[];
    invitaciones: InvitacionEstudiante[];
}

/**
 * Convierte los datos que ya existen en el sistema en avisos para la campana.
 * No se guarda nada nuevo: si el estado cambia (entrega, aceptación…),
 * el aviso correspondiente desaparece solo.
 */
export function construirNotificaciones(
    entradas: Entradas,
    ahora: number = Date.now(),
): NotificacionEstudiante[] {
    const limite = ahora - DIAS_VIGENCIA * 24 * 60 * 60 * 1000;
    const avisos: NotificacionEstudiante[] = [];

    // 1) Resultados publicados por el docente.
    for (const resultado of entradas.resultados) {
        if (resultado.estado !== 'publicado' || !resultado.resultados_publicados_en) {
            continue;
        }
        if (new Date(resultado.resultados_publicados_en).getTime() < limite) continue;

        avisos.push({
            id: `resultado:${resultado.examen_id}:${resultado.resultados_publicados_en}`,
            tipo: 'resultado',
            titulo: `Tu resultado de «${resultado.titulo ?? 'la evaluación'}» ya está disponible.`,
            detalle: [resultado.materia, resultado.docente].filter(Boolean).join(' · '),
            fecha: resultado.resultados_publicados_en,
            href: ROUTES.estudiante.resultadoDetalle(resultado.examen_id),
        });
    }

    // 2) Invitaciones a paralelos que aún no aceptó.
    for (const invitacion of entradas.invitaciones) {
        if (invitacion.estado !== 'pendiente') continue;
        if (new Date(invitacion.fecha_creacion).getTime() < limite) continue;

        avisos.push({
            id: `invitacion:${invitacion.invitacion_id}`,
            tipo: 'invitacion',
            titulo: `Has recibido una invitación al ${invitacion.paralelo.nombre}.`,
            detalle: [
                invitacion.paralelo.materia,
                invitacion.paralelo.periodo ? `Periodo ${invitacion.paralelo.periodo}` : null,
            ]
                .filter(Boolean)
                .join(' · '),
            fecha: invitacion.fecha_creacion,
            href: ROUTES.estudiante.invitaciones,
        });
    }

    // 3) Evaluaciones que puede rendir ahora (nuevas o con intento en curso).
    const rendicionPorExamen = new Map(
        entradas.rendiciones.map((fila) => [fila.examen_id, fila]),
    );
    for (const evaluacion of entradas.evaluaciones) {
        const { estado } = calcularEstado(
            evaluacion,
            rendicionPorExamen.get(evaluacion.examen_id),
        );
        if (estado !== 'disponible' && estado !== 'en_curso') continue;

        const enCurso = estado === 'en_curso';
        avisos.push({
            id: `evaluacion:${evaluacion.examen_id}:${estado}`,
            tipo: 'evaluacion',
            titulo: enCurso
                ? `Tienes «${evaluacion.titulo ?? 'una evaluación'}» en curso.`
                : `«${evaluacion.titulo ?? 'Una evaluación'}» ya está disponible.`,
            detalle: [evaluacion.materia, evaluacion.docente].filter(Boolean).join(' · '),
            fecha: evaluacion.disponible_desde ?? new Date(ahora).toISOString(),
            // En curso: directo a la rendición. Nueva: a sus instrucciones.
            href: enCurso
                ? ROUTES.estudiante.rendicionEvaluacion(evaluacion.examen_id)
                : ROUTES.estudiante.instruccionesEvaluacion(evaluacion.examen_id),
        });
    }

    // Más recientes primero.
    return avisos
        .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
        .slice(0, MAXIMO);
}

/** Texto corto tipo «Hace 10 min». */
export function haceTiempo(fechaIso: string, ahora: number = Date.now()): string {
    const minutos = Math.floor((ahora - new Date(fechaIso).getTime()) / 60000);

    if (!Number.isFinite(minutos) || minutos < 1) return 'Hace un momento';
    if (minutos < 60) return `Hace ${minutos} min`;

    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `Hace ${horas} h`;

    const dias = Math.floor(horas / 24);
    return dias === 1 ? 'Hace 1 día' : `Hace ${dias} días`;
}
