'use client';

import { useRouter } from 'next/navigation';

import RoleGuard from '@/features/auth/components/RoleGuard';
import { PeriodoForm } from '@/features/periodos/components/PeriodoForm';

export default function NuevoPeriodoPage() {
    const router = useRouter();

    return (
        <RoleGuard rolPermitido="docente">
            <main className="mx-auto w-full min-w-0 max-w-[1400px] p-3 sm:p-6">
                <h1 className="mb-4 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Nuevo periodo</h1>
                <PeriodoForm
                    onGuardado={() => router.push('/docente/periodos')}
                    onCancelar={() => router.push('/docente/periodos')}
                />
            </main>
        </RoleGuard>
    );
}

