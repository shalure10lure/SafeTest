'use client';

import type { ReactNode } from 'react';

import AppShell from '@/components/layout/AppShell';
import ToggleTema, { useTema } from '@/components/ui/ToggleTema';
import RoleGuard from '@/features/auth/components/RoleGuard';
import NotificacionesDocente from '@/features/docente/components/NotificacionesDocente';
import {
    ResumenDocenteProvider,
    useResumenDocente,
} from '@/features/docente/hooks/useResumenDocente';
import {
    NAV_DOCENTE,
    ROUTES,
} from '@/constants/routes';

function DocenteShell({ children }: { children: ReactNode }) {
    const { resumen } = useResumenDocente();
    // Modo claro/oscuro del panel docente.
    const { oscuro, alternar } = useTema();

    return (
        <AppShell
            navegacion={NAV_DOCENTE}
            etiquetaRol="DOC"
            nombreRol="Docente"
            inicioHref={ROUTES.docente.inicio}
            herramientas={<ToggleTema oscuro={oscuro} onAlternar={alternar} />}
            campana={<NotificacionesDocente />}
            badges={{
                evaluaciones: resumen?.examenesActivos,
                correccion: resumen?.evaluacionesPorCorregir,
            }}
        >
            {children}
        </AppShell>
    );
}

/**
 * Todas las páginas bajo /docente/* heredan Sidebar + Topbar desde aquí.
 * No hay que volver a montarlos en cada página.
 */
export default function DocenteLayout({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <RoleGuard rolPermitido="docente">
            <ResumenDocenteProvider>
                <DocenteShell>{children}</DocenteShell>
            </ResumenDocenteProvider>
        </RoleGuard>
    );
}
