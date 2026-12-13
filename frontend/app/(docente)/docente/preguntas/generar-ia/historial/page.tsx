'use client';

import BotonVolver from '@/components/ui/BotonVolver';
import { ROUTES } from '@/constants/routes';
import RoleGuard from '@/features/auth/components/RoleGuard';
import HistorialGeneracionesIa from '@/features/iageneracion/components/HistorialGeneracionesIa';

export default function HistorialGeneracionesIaPage() {
    return (
        <RoleGuard rolPermitido="docente">
            <main className="mx-auto w-full min-w-0 max-w-5xl space-y-5 p-3 sm:p-6">
                <header className="space-y-3">
                    <BotonVolver href={ROUTES.docente.preguntaIA}>Volver a generar con IA</BotonVolver>
                    <div>
                        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                            Historial de generaciones con IA
                        </h1>
                        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                            Todo lo que generaste: cuántas preguntas salieron, cuántas guardaste en el
                            banco y cuáles siguen por revisar.
                        </p>
                    </div>
                </header>
                <HistorialGeneracionesIa />
            </main>
        </RoleGuard>
    );
}
