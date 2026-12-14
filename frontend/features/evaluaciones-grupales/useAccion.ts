'use client';

import { useCallback, useState } from 'react';

import { useToast } from '@/components/ui/ToastProvider';
import { describirError } from '@/lib/mensajes';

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
