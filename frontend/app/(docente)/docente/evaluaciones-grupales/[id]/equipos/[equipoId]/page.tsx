'use client';

import { useParams } from 'next/navigation';

import Alerta from '@/components/ui/Alerta';
import MarcoEvaluacionGrupal from '@/features/evaluaciones-grupales/components/MarcoEvaluacionGrupal';
import SeguimientoEquipoView from '@/features/evaluaciones-grupales/components/SeguimientoEquipoView';

export default function SeguimientoEquipoPage() {
    const params = useParams<{ id: string; equipoId: string }>();
    const id = Number(params.id);
    const equipoId = Number(params.equipoId);
    const valido = Number.isInteger(id) && id > 0 && Number.isInteger(equipoId) && equipoId > 0;

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-5 p-3 sm:p-6">
            {valido ? (
                <MarcoEvaluacionGrupal id={id} actual="resultados">
                    {() => <SeguimientoEquipoView evaluacionId={id} equipoId={equipoId} />}
                </MarcoEvaluacionGrupal>
            ) : (
                <Alerta tono="error" titulo="El equipo no es válido" />
            )}
        </main>
    );
}
