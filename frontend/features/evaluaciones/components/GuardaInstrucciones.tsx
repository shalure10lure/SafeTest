'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { useToast } from '@/components/ui/ToastProvider';
import { ROUTES } from '@/constants/routes';

import { evaluacionesService } from '../services/evaluaciones.service';

/**
 * Protege la pantalla de instrucciones:
 *  - Si el estudiante ya entregó la evaluación, lo devuelve a «Mis evaluaciones».
 *  - Si ya tiene un intento en curso, lo lleva directo a la rendición
 *    (el tiempo ya está corriendo, no tiene sentido releer instrucciones).
 *  - En cualquier otro caso (o si la consulta falla) muestra las instrucciones.
 */
export default function GuardaInstrucciones({
    examenId,
    children,
}: {
    examenId: number;
    children: ReactNode;
}) {
    const router = useRouter();
    const toast = useToast();
    // true mientras se consulta si ya existe un intento.
    const [verificando, setVerificando] = useState(true);

    useEffect(() => {
        let activo = true;

        Promise.resolve()
            .then(() => evaluacionesService.getRendicionesEstudiante())
            .then((rendiciones) => {
                if (!activo) return;

                const actual = rendiciones.find(
                    (rendicion) => rendicion.examen_id === examenId,
                );

                if (
                    actual?.estado === 'enviada' ||
                    actual?.estado === 'corregida'
                ) {
                    toast.aviso(
                        'Ya entregaste esta evaluación',
                        'No puedes volver a rendirla. Consulta tu nota en «Resultados» cuando el docente la publique.',
                    );
                    router.replace(ROUTES.estudiante.evaluaciones);
                    return;
                }

                if (actual?.estado === 'en_curso') {
                    router.replace(
                        ROUTES.estudiante.rendicionEvaluacion(examenId),
                    );
                    return;
                }

                setVerificando(false);
            })
            .catch(() => {
                // Si no se pudo consultar, se muestran las instrucciones igual:
                // el backend sigue validando cada acción.
                if (activo) setVerificando(false);
            });

        return () => {
            activo = false;
        };
    }, [examenId, router, toast]);

    if (verificando) {
        return (
            <main
                aria-busy="true"
                className="mx-auto w-full min-w-0 max-w-5xl p-3 sm:p-6"
            >
                <p role="status" className="text-sm text-muted-foreground">
                    Verificando tu evaluación...
                </p>
            </main>
        );
    }

    return <>{children}</>;
}
