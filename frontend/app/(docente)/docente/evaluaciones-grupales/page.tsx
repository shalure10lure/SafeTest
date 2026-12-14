'use client';

import ListaEvaluacionesGrupales from '@/features/evaluaciones-grupales/components/ListaEvaluacionesGrupales';

export default function EvaluacionesGrupalesPage() {
    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1600px] space-y-5 p-3 sm:p-6">
            <ListaEvaluacionesGrupales />
        </main>
    );
}
