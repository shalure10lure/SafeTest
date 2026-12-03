'use client';

import { useParams } from 'next/navigation';

import PasosEvaluacion from '@/features/evaluaciones/components/PasosEvaluacion';
import ResumenPublicacion from '@/features/evaluaciones/components/ResumenPublicacion';

export default function ResumenPublicacionPage() {
    const params = useParams<{ id: string }>();
    const examenId = Number(params.id);
    const valido = Number.isInteger(examenId) && examenId > 0;

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-6 p-3 sm:p-6">
            <PasosEvaluacion pasoActual={5} examenId={valido ? examenId : undefined} />

            {valido ? (
                <ResumenPublicacion examenId={examenId} />
            ) : (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                    La evaluación no es válida.
                </p>
            )}
        </main>
    );
}


