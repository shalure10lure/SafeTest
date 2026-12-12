'use client';

import RecursosPregunta from '@/features/preguntas/components/RecursosPregunta';

import { useRecursosEnunciado } from '../hooks/useRecursosEnunciado';

/**
 * Fórmula, tabla o imagen que acompaña al enunciado. Es lo que el estudiante vio
 * en su examen ("la expresión mostrada"): sin esto, el docente corrige sin saber
 * de qué ejercicio se trata.
 */
export default function RecursosEnunciado({ preguntaId }: { preguntaId: number }) {
    const { recursos } = useRecursosEnunciado(preguntaId);

    if (recursos.length === 0) {
        return null;
    }

    return (
        <section
            aria-label="Contenido que vio el estudiante en el enunciado"
            className="mt-3 rounded-lg border border-blue-200 bg-blue-50/60 p-3 dark:border-blue-900 dark:bg-blue-950/30"
        >
            <p className="text-[10px] font-semibold uppercase tracking-widest text-blue-800 dark:text-blue-200">
                Lo que vio el estudiante
            </p>
            <RecursosPregunta preguntaId={preguntaId} guardados={recursos} />
        </section>
    );
}
