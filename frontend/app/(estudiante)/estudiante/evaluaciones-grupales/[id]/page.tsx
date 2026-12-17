'use client';

import { useParams } from 'next/navigation';

import Alerta from '@/components/ui/Alerta';
import EspacioTrabajoView from '@/features/evaluaciones-grupales/components/EspacioTrabajoView';

export default function EspacioTrabajoPage() {
    const params = useParams<{ id: string }>();
    const id = Number(params.id);
    const valido = Number.isInteger(id) && id > 0;

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1000px] space-y-5 p-3 sm:p-6">
            {valido ? <EspacioTrabajoView id={id} /> : <Alerta tono="error" titulo="La evaluación no es válida" />}
        </main>
    );
}
