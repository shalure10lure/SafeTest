'use client';

import { useParams } from 'next/navigation';

import Alerta from '@/components/ui/Alerta';
import BotonVolver from '@/components/ui/BotonVolver';
import { ROUTES } from '@/constants/routes';
import RendicionPresencialView from '@/features/evaluaciones-grupales/components/RendicionPresencialView';
import { EXAMEN_GRUPAL_PRESENCIAL_VISIBLE } from '@/features/evaluaciones-grupales/formato';

export default function RendicionPresencialPage() {
    const params = useParams<{ id: string }>();
    const id = Number(params.id);
    const valido = Number.isInteger(id) && id > 0;

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1000px] space-y-5 p-3 sm:p-6">
            {!EXAMEN_GRUPAL_PRESENCIAL_VISIBLE ? (
                <>
                    <BotonVolver href={ROUTES.estudiante.evaluacionesGrupales}>Volver a mis evaluaciones grupales</BotonVolver>
                    <Alerta tono="info" titulo="Esta evaluación no está disponible">
                        El acceso a esta evaluación está oculto en la interfaz.
                    </Alerta>
                </>
            ) : valido ? (
                <RendicionPresencialView id={id} />
            ) : (
                <Alerta tono="error" titulo="El examen no es válido" />
            )}
        </main>
    );
}
