'use client';

import { useEffect, useState } from 'react';

import { preguntasService } from '@/features/preguntas/services/preguntas.service';
import type { RecursoPregunta } from '@/features/preguntas/types';

// Una pregunta con varios incisos se dibuja varias veces en la corrección:
// se guarda la promesa para pedir sus recursos una sola vez.
const cache = new Map<number, Promise<RecursoPregunta[]>>();

function pedirRecursos(preguntaId: number): Promise<RecursoPregunta[]> {
    const guardada = cache.get(preguntaId);
    if (guardada) return guardada;

    const promesa = preguntasService.getRecursos(preguntaId).catch((error: unknown) => {
        // Si falla no se recuerda el error: la próxima vez se vuelve a intentar.
        cache.delete(preguntaId);
        throw error;
    });
    cache.set(preguntaId, promesa);

    return promesa;
}

/** Vacía la memoria de recursos (para las pruebas). */
export function reiniciarCacheRecursosEnunciado(): void {
    cache.clear();
}

/** Fórmulas, tablas e imágenes del enunciado de una pregunta, en solo lectura. */
export function useRecursosEnunciado(preguntaId: number) {
    const [recursos, setRecursos] = useState<RecursoPregunta[]>([]);
    const [cargando, setCargando] = useState(true);

    useEffect(() => {
        let vigente = true;

        pedirRecursos(preguntaId)
            .then((datos) => {
                if (vigente) setRecursos(datos);
            })
            .catch(() => {
                // El enunciado sigue siendo legible sin los recursos.
            })
            .finally(() => {
                if (vigente) setCargando(false);
            });

        return () => {
            vigente = false;
        };
    }, [preguntaId]);

    return { recursos, cargando };
}
