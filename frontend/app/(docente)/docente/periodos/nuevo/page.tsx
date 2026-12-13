'use client';

import { useRouter } from 'next/navigation';

import PaginaFormulario, { PanelAyuda } from '@/components/layout/PaginaFormulario';
import RoleGuard from '@/features/auth/components/RoleGuard';
import { PeriodoForm } from '@/features/periodos/components/PeriodoForm';

export default function NuevoPeriodoPage() {
    const router = useRouter();

    return (
        <RoleGuard rolPermitido="docente">
            <PaginaFormulario
                titulo="Nuevo periodo"
                descripcion="Define la gestión, las fechas y las materias que se dictan en el periodo."
                volverHref="/docente/periodos"
                volverTexto="Volver a periodos"
                panelLateral={
                    <PanelAyuda
                        items={[
                            'La gestión identifica el periodo, por ejemplo 2026-II.',
                            'La fecha de fin no puede ser anterior a la de inicio.',
                            'Asociar materias es opcional.',
                        ]}
                    />
                }
            >
                <PeriodoForm
                    onGuardado={() => router.push('/docente/periodos')}
                    onCancelar={() => router.push('/docente/periodos')}
                />
            </PaginaFormulario>
        </RoleGuard>
    );
}
