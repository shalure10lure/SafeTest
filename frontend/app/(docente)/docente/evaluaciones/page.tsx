'use client';

import { useState } from 'react';

import EvaluacionesTabla from '@/features/evaluaciones/components/EvaluacionesTabla';
import ResumenEvaluaciones from '@/features/evaluaciones/components/ResumenEvaluaciones';
import { useEvaluaciones } from '@/features/evaluaciones/hooks/useEvaluaciones';
import type { EstadoExamen } from '@/features/evaluaciones/types';
import { cn } from '@/lib/utils';

type Filtro = 'todas' | EstadoExamen;

const FILTROS: { valor: Filtro; label: string }[] = [
    { valor: 'todas', label: 'Todas' },
    { valor: 'publicado', label: 'Publicadas' },
    { valor: 'borrador', label: 'Borradores' },
];

export default function MisEvaluacionesPage() {
    const { evaluaciones, cargando, error, recargar } = useEvaluaciones();
    const [filtro, setFiltro] = useState<Filtro>('todas');

    const visibles =
        filtro === 'todas'
            ? evaluaciones
            : evaluaciones.filter((evaluacion) => evaluacion.estado === filtro);

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1600px] space-y-5 p-3 sm:p-6">
            {cargando && (
                <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
                    Cargando evaluaciones...
                </p>
            )}

            {error && (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                    {error}
                </p>
            )}

            {!cargando && !error && (
                <>
                    <ResumenEvaluaciones evaluaciones={evaluaciones} />

                    <div role="tablist" aria-label="Filtrar evaluaciones" className="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1">
                        {FILTROS.map((item) => (
                            <button
                                key={item.valor}
                                type="button"
                                role="tab"
                                aria-selected={filtro === item.valor}
                                onClick={() => setFiltro(item.valor)}
                                className={cn(
                                    'min-h-10 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-600',
                                    filtro === item.valor
                                        ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800',
                                )}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>

                    {visibles.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-card p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                            {evaluaciones.length === 0
                                ? 'Aún no tienes evaluaciones. Crea la primera para empezar.'
                                : 'No hay evaluaciones con este filtro.'}
                        </p>
                    ) : (
                        <EvaluacionesTabla evaluaciones={visibles} onCambio={() => void recargar()} />
                    )}

                    <p className="text-right text-xs text-slate-400">
                        {visibles.length}{' '}
                        {visibles.length === 1 ? 'evaluación' : 'evaluaciones'} en total
                    </p>
                </>
            )}
        </main>
    );
}

