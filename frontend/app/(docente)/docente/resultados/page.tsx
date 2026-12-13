'use client';

import ResultadosDocente from '@/features/evaluaciones/components/ResultadosDocente';

// El título «Revisión general de resultados» lo dibuja AppShell desde routes.ts.
export default function ResultadosDocentePage() {
    return (
        <main className="@container mx-auto w-full min-w-0 max-w-7xl space-y-5 p-3 sm:p-6">
            <ResultadosDocente />
        </main>
    );
}
