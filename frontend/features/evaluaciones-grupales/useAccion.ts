'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';

import { ROUTES } from '@/constants/routes';
import { useToast } from '@/components/ui/ToastProvider';
import { describirError } from '@/lib/mensajes';

import { evaluacionesGrupalesService as servicio } from './services/evaluaciones-grupales.service';
import type { DatosDuplicacionGrupal } from './types';

/**
 * Ejecuta una acción de la pantalla con estado «ocupado» y avisos uniformes:
 * éxito opcional y, si falla, el mensaje del servidor traducido. Devuelve null
 * cuando falla, para que quien llama sepa que no hay resultado.
 */
export function useAccion() {
    const toast = useToast();
    const [ocupado, setOcupado] = useState(false);

    const ejecutar = useCallback(
        async <T,>(
            accion: () => Promise<T>,
            contexto: string,
            exito?: string,
        ): Promise<T | null> => {
            setOcupado(true);
            try {
                const resultado = await accion();
                if (exito) toast.exito(exito);
                return resultado;
            } catch (error) {
                const { titulo, detalle } = describirError(error, contexto);
                toast.error(titulo, detalle);
                return null;
            } finally {
                setOcupado(false);
            }
        },
        [toast],
    );

    return { ocupado, ejecutar };
}

type EjecutarAccion = ReturnType<typeof useAccion>['ejecutar'];

/** Comparte ejecución, avisos y navegación para reutilizar una evaluación grupal. */
export function useDuplicarEvaluacionGrupal(ejecutar: EjecutarAccion) {
    const router = useRouter();

    return useCallback(
        async (id: number, datos: DatosDuplicacionGrupal) => {
            const copia = await ejecutar(
                () => servicio.duplicar(id, datos),
                'No se pudo duplicar la evaluación',
                'Copia creada como borrador.',
            );
            if (copia) {
                router.push(ROUTES.docente.evaluacionGrupalSeccion(copia.evaluacion_grupal_id, 'actividad'));
            }
            return copia;
        },
        [ejecutar, router],
    );
}
