'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';

import Alerta from '@/components/ui/Alerta';
import DetalleEvaluacionGrupalView from '@/features/evaluaciones-grupales/components/DetalleEvaluacionGrupalView';

export default function EvaluacionGrupalPage() {
    const params = useParams<{ id: string }>();
    const id = Number(params.id);
    const valido = Number.isInteger(id) && id > 0;

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-5 p-3 sm:p-6">
            {valido ? (
                <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
                    <DetalleEvaluacionGrupalView id={id} />
                </Suspense>
            ) : (
                <Alerta tono="error" titulo="La evaluación no es válida" />
            )}
        </main>
    );
}
