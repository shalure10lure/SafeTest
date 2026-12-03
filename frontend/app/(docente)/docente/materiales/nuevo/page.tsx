'use client';

import BotonVolver from '@/components/ui/BotonVolver';

import { ROUTES } from '@/constants/routes';
import RoleGuard from '@/features/auth/components/RoleGuard';
import MaterialUploadForm from '@/features/materiales/components/MaterialUploadForm';

export default function NuevoMaterialPage() {
    return (
        <RoleGuard rolPermitido="docente">
            <main className="@container mx-auto w-full min-w-0 max-w-3xl space-y-5 p-3 sm:p-6">
                <BotonVolver href={ROUTES.docente.materiales}>Volver a materiales</BotonVolver>

                <div>
                    <h1 className="text-xl font-semibold text-foreground">
                        Subir material académico
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Carga un documento para que puedas consultarlo y, si lo
                        autorizas, usarlo en la generación de preguntas con IA.
                    </p>
                </div>

                <MaterialUploadForm />
            </main>
        </RoleGuard>
    );
}


