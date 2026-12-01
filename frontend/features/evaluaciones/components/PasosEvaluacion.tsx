import { Check } from 'lucide-react';
import Link from 'next/link';

import { cn } from '@/lib/utils';

export const PASOS_EVALUACION = [
    'Información',
    'Preguntas',
    'Configuración',
    'Asignación',
    'Resumen',
] as const;

// Dirección de cada paso del asistente (solo existen cuando la evaluación ya se creó).
function rutaDelPaso(examenId: number, paso: number): string {
    const base = `/docente/evaluaciones/${examenId}`;
    return [
        `${base}/editar`,
        `${base}/preguntas`,
        `${base}/configuracion`,
        `${base}/asignacion`,
        `${base}/resumen`,
    ][paso - 1];
}

export default function PasosEvaluacion({
    pasoActual,
    examenId,
}: {
    pasoActual: number;
    /** Si se indica, los pasos son enlaces para saltar de uno a otro sin volver atrás. */
    examenId?: number;
}) {
    return (
        <nav
            aria-label="Pasos para crear la evaluación"
            className="rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4"
        >
            <ol className="flex min-w-0 items-start">
                {PASOS_EVALUACION.map((nombre, indice) => {
                    const numero = indice + 1;
                    const completado = numero < pasoActual;
                    const actual = numero === pasoActual;
                    const esUltimo = numero === PASOS_EVALUACION.length;

                    return (
                        <li
                            key={nombre}
                            aria-current={actual ? 'step' : undefined}
                            className={cn('flex min-w-0 items-start', !esUltimo && 'flex-1')}
                        >
                            {(() => {
                                const contenido = (
                            <div className="flex min-w-0 flex-col items-center gap-1.5">
                                <span
                                    className={cn(
                                        'flex size-7 items-center justify-center rounded-full border text-xs font-semibold',
                                        completado && 'border-blue-600 bg-blue-600 text-white',
                                        actual &&
                                        'border-blue-600 bg-card text-blue-600 dark:text-blue-400 ring-4 ring-blue-100',
                                        !completado &&
                                        !actual &&
                                        'border-slate-200 dark:border-slate-800 bg-card text-slate-400',
                                    )}
                                >
                                    {completado ? (
                                        <Check className="size-3.5" aria-hidden="true" />
                                    ) : (
                                        numero
                                    )}
                                </span>

                                <span
                                    className={cn(
                                        'text-[11px] font-medium text-center break-words',
                                        actual && 'text-blue-700 dark:text-blue-300',
                                        completado && 'text-slate-800 dark:text-slate-100',
                                        !actual && !completado && 'text-slate-400',
                                        !actual && 'hidden @min-[560px]:block',
                                    )}
                                >
                                    {nombre}
                                    <span className="sr-only">
                                        {completado ? ' (completado)' : actual ? ' (paso actual)' : ''}
                                    </span>
                                </span>
                            </div>
                                );
                                return examenId ? (
                                    <Link
                                        href={rutaDelPaso(examenId, numero)}
                                        aria-label={`Ir al paso ${numero}: ${nombre}`}
                                        className="rounded-lg px-1 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                                    >
                                        {contenido}
                                    </Link>
                                ) : (
                                    contenido
                                );
                            })()}

                            {!esUltimo && (
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'mx-1 mt-3.5 sm:mx-2 h-0.5 flex-1 rounded-full',
                                        completado ? 'bg-blue-600' : 'bg-slate-200',
                                    )}
                                />
                            )}
                        </li>
                    );
                })}
            </ol>

            {examenId && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs">
                    <span className="text-muted-foreground">Ir a:</span>
                    <Link
                        href={`/docente/evaluaciones/${examenId}/seguridad`}
                        className="rounded-full border border-border px-3 py-1 font-medium text-foreground hover:bg-muted"
                    >
                        Seguridad
                    </Link>
                    <Link
                        href={`/docente/evaluaciones/${examenId}/calificaciones`}
                        className="rounded-full border border-border px-3 py-1 font-medium text-foreground hover:bg-muted"
                    >
                        Resultados
                    </Link>
                </div>
            )}
        </nav>
    );
}

