'use client';

import { useParams } from 'next/navigation';

import Alerta from '@/components/ui/Alerta';

import type { SeccionGrupal } from '../types';
import SeccionEvaluacionGrupal from './SeccionEvaluacionGrupal';

/** Contenedor común de las páginas /docente/evaluaciones-grupales/[id]/<sección>. */
export default function PaginaSeccionGrupal({ seccion }: { seccion: SeccionGrupal }) {
    const params = useParams<{ id: string }>();
    const id = Number(params.id);
    const valido = Number.isInteger(id) && id > 0;

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-5 p-3 sm:p-6">
            {valido ? <SeccionEvaluacionGrupal id={id} seccion={seccion} /> : <Alerta tono="error" titulo="La evaluación no es válida" />}
        </main>
    );
}
