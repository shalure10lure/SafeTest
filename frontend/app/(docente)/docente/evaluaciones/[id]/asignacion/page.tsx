'use client';

import { useParams } from 'next/navigation';

import AsignacionEvaluacion from '@/features/evaluaciones/components/AsignacionEvaluacion';
import PasosEvaluacion from '@/features/evaluaciones/components/PasosEvaluacion';

export default function AsignacionEvaluacionPage() {
    const params = useParams<{ id: string }>();
    const examenId = Number(params.id);
    const valido = Number.isInteger(examenId) && examenId > 0;

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-6 p-3 sm:p-6">
            <PasosEvaluacion pasoActual={4} examenId={valido ? examenId : undefined} />

            {valido ? (
                <AsignacionEvaluacion examenId={examenId} />
            ) : (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                    La evaluación no es válida.
                </p>
            )}
        </main>
    );
}

