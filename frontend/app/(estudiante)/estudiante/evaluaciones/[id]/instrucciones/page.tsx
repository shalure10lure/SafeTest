import { notFound } from 'next/navigation';

import GuardaInstrucciones from '@/features/evaluaciones/components/GuardaInstrucciones';
import InstruccionesEvaluacion from '@/features/evaluaciones/components/InstruccionesEvaluacion';

export default async function InstruccionesEvaluacionPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const examenId = Number(id);

    if (!Number.isSafeInteger(examenId) || examenId <= 0) {
        notFound();
    }

    return (
        <GuardaInstrucciones examenId={examenId}>
            <InstruccionesEvaluacion examenId={examenId} />
        </GuardaInstrucciones>
    );
}
