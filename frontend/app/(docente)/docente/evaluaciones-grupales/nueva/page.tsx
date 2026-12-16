'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';

import PaginaFormulario from '@/components/layout/PaginaFormulario';
import { ROUTES } from '@/constants/routes';
import AsistenteNuevaGrupal from '@/features/evaluaciones-grupales/components/AsistenteNuevaGrupal';

function Contenido() {
    const reutilizar = useSearchParams().get('modo') === 'reutilizar';
    return <AsistenteNuevaGrupal iniciarEnReutilizar={reutilizar} />;
}

export default function NuevaEvaluacionGrupalPage() {
    return (
        <PaginaFormulario
            titulo="Nueva evaluación grupal"
            descripcion="Primero eliges qué tipo de evaluación quieres. Después te guiamos paso a paso hasta publicarla."
            volverHref={ROUTES.docente.evaluacionesGrupales}
            volverTexto="Volver a evaluaciones grupales"
        >
            <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando…</p>}>
                <Contenido />
            </Suspense>
        </PaginaFormulario>
    );
}
