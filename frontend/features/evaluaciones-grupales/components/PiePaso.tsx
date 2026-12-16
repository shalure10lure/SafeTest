import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';

import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';

import type { SeccionGrupal } from '../types';

/** Anterior / Siguiente del asistente (solo mientras la evaluación es borrador). */
export default function PiePaso({ id, anterior, siguiente }: { id: number; anterior?: SeccionGrupal; siguiente?: SeccionGrupal }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            {anterior ? (
                <Link href={ROUTES.docente.evaluacionGrupalSeccion(id, anterior)} className={FORM_SECONDARY}>
                    <ArrowLeft className="size-4" aria-hidden="true" /> Paso anterior
                </Link>
            ) : (
                <span />
            )}
            {siguiente && (
                <Link href={ROUTES.docente.evaluacionGrupalSeccion(id, siguiente)} className={FORM_PRIMARY}>
                    Siguiente paso <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
            )}
        </div>
    );
}
