'use client';

import PanelEstadisticasView from '@/features/estadisticas/components/PanelEstadisticasView';

/**
 * Estadísticas del docente.
 * El título y el breadcrumb ya los muestra el Topbar (ver NAV_DOCENTE) y la
 * protección por rol la hace el layout de /docente, por eso aquí solo va
 * el contenido.
 */
export default function EstadisticasPage() {
    return (
        <main className="@container mx-auto w-full min-w-0 max-w-7xl p-3 sm:p-6">
            <PanelEstadisticasView />
        </main>
    );
}
