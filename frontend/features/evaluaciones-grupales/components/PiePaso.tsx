'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';

import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { cn } from '@/lib/utils';

import type { SeccionGrupal } from '../types';

interface Props {
    id: number;
    anterior?: SeccionGrupal;
    siguiente: SeccionGrupal;
    /** Guarda el paso actual. Si devuelve false, no se avanza. */
    guardar?: () => Promise<boolean>;
}

/** Anterior / Siguiente del asistente (solo mientras la evaluación es borrador). */
export default function PiePaso({ id, anterior, siguiente, guardar }: Props) {
    const router = useRouter();
    // La referencia bloquea el doble clic al instante; el estado actualiza la vista.
    const enCurso = useRef(false);
    const [guardando, setGuardando] = useState(false);

    const avanzar = async () => {
        if (enCurso.current) return;
        enCurso.current = true;
        setGuardando(true);

        if (!guardar || (await guardar())) {
            // Sigue bloqueado mientras carga la página siguiente.
            router.push(ROUTES.docente.evaluacionGrupalSeccion(id, siguiente));
            return;
        }
        enCurso.current = false;
        setGuardando(false);
    };

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            {anterior ? (
                <Link
                    href={ROUTES.docente.evaluacionGrupalSeccion(id, anterior)}
                    className={cn(FORM_SECONDARY, guardando && 'pointer-events-none opacity-60')}
                >
                    <ArrowLeft className="size-4" aria-hidden="true" /> Paso anterior
                </Link>
            ) : (
                <span />
            )}
            <button type="button" className={FORM_PRIMARY} disabled={guardando} onClick={() => void avanzar()}>
                {guardando ? 'Guardando…' : 'Siguiente'} <ArrowRight className="size-4" aria-hidden="true" />
            </button>
        </div>
    );
}
