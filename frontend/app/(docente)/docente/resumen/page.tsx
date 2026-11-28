'use client';

import ResumenAcademicoView from '@/features/docente/components/ResumenAcademicoView';

/** Gestión académica > Resumen. El título lo pone el Topbar (ver NAV_DOCENTE). */
export default function ResumenAcademicoPage() {
    return (
        <main className="mx-auto w-full min-w-0 max-w-7xl p-3 sm:p-6">
            <ResumenAcademicoView />
        </main>
    );
}
