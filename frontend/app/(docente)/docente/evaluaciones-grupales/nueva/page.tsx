'use client';

import BotonVolver from '@/components/ui/BotonVolver';
import { ROUTES } from '@/constants/routes';
import AsistenteNuevaGrupal from '@/features/evaluaciones-grupales/components/AsistenteNuevaGrupal';

export default function NuevaEvaluacionGrupalPage() {
    // El título ya lo muestra el encabezado del panel: aquí no se repite.
    return (
        <main className="mx-auto w-full min-w-0 max-w-7xl space-y-5 p-3 sm:p-6">
            <BotonVolver href={ROUTES.docente.evaluacionesGrupales}>Volver a evaluaciones grupales</BotonVolver>
            <AsistenteNuevaGrupal />
        </main>
    );
}
