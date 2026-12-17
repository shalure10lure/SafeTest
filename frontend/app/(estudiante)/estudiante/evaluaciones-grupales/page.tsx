'use client';

import ListaEstudianteGrupal from '@/features/evaluaciones-grupales/components/ListaEstudianteGrupal';

export default function EvaluacionesGrupalesEstudiantePage() {
    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-5 p-3 sm:p-6">
            <ListaEstudianteGrupal />
        </main>
    );
}
