'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
    mensajeErrorRetroalimentacion,
    retroalimentacionService,
} from './retroalimentacion.service';
import type { RetroalimentacionEstudiante } from './retroalimentacion.types';

const MENSAJE_ID_INVALIDO = 'El identificador de la evaluación es inválido.';

/** Carga la retroalimentación de un resultado ya publicado. */
export function useRetroalimentacion(examenId: number) {
    const idValido = Number.isSafeInteger(examenId) && examenId > 0;
    const [datos, setDatos] = useState<RetroalimentacionEstudiante | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const montado = useRef(false);

    // El estado se actualiza dentro de callbacks asíncronos, nunca de forma
    // síncrona durante el montaje del efecto.
    useEffect(() => {
        montado.current = true;

        if (idValido) {
            retroalimentacionService
                .obtener(examenId)
                .then((respuesta) => {
                    if (montado.current) setDatos(respuesta);
                })
                .catch((fallo: unknown) => {
                    if (montado.current) {
                        setError(mensajeErrorRetroalimentacion(fallo));
                    }
                })
                .finally(() => {
                    if (montado.current) setCargando(false);
                });
        }

        return () => {
            montado.current = false;
        };
    }, [examenId, idValido]);

    const recargar = useCallback(async () => {
        if (!idValido) return;

        setCargando(true);
        setError('');

        try {
            const respuesta = await retroalimentacionService.obtener(examenId);
            if (montado.current) setDatos(respuesta);
        } catch (fallo) {
            if (montado.current) {
                setError(mensajeErrorRetroalimentacion(fallo));
            }
        } finally {
            if (montado.current) setCargando(false);
        }
    }, [examenId, idValido]);

    return {
        datos,
        cargando: idValido ? cargando : false,
        error: idValido ? error : MENSAJE_ID_INVALIDO,
        recargar,
    };
}
