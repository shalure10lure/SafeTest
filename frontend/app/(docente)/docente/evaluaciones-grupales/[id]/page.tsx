'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';

import Alerta from '@/components/ui/Alerta';
import { ROUTES } from '@/constants/routes';
import { evaluacionesGrupalesService } from '@/features/evaluaciones-grupales/services/evaluaciones-grupales.service';
import { describirError } from '@/lib/mensajes';

/**
 * Lleva al docente al lugar correcto: si es borrador, al primer paso que falta;
 * si ya está publicada, a Resultados (donde se revisa y se califica).
 */
export default function EvaluacionGrupalPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();
    const id = Number(params.id);
    const valido = Number.isInteger(id) && id > 0;
    const [error, setError] = useState('');

    useEffect(() => {
        if (!valido) return;
        evaluacionesGrupalesService
            .obtener(id)
            .then((evaluacion) => {
                if (evaluacion.estado === 'publicada') {
                    router.replace(ROUTES.docente.evaluacionGrupalSeccion(id, 'resultados'));
                    return;
                }
                const pendiente = evaluacion.preparacion.pasos.find((p) => p.clave !== 'publicar' && !p.hecho);
                router.replace(ROUTES.docente.evaluacionGrupalSeccion(id, pendiente ? pendiente.ruta : 'resumen'));
            })
            .catch((e) => setError(describirError(e, 'No se pudo abrir la evaluación').detalle));
    }, [id, valido, router]);

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-5 p-3 sm:p-6">
            {!valido || error ? (
                <Alerta tono="error" titulo="No se pudo abrir la evaluación">
                    {error || 'La evaluación no es válida.'}
                </Alerta>
            ) : (
                <p className="text-sm text-muted-foreground" aria-live="polite">Abriendo evaluación…</p>
            )}
        </main>
    );
}
