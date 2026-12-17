'use client';

import { useParams } from 'next/navigation';

import Alerta from '@/components/ui/Alerta';
import RendicionPresencialView from '@/features/evaluaciones-grupales/components/RendicionPresencialView';

export default function RendicionPresencialPage() {
    const params = useParams<{ id: string }>();
    const id = Number(params.id);
    const valido = Number.isInteger(id) && id > 0;

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1000px] space-y-5 p-3 sm:p-6">
            {valido ? <RendicionPresencialView id={id} /> : <Alerta tono="error" titulo="El examen no es válido" />}
        </main>
    );
}
