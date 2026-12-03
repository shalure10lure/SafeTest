'use client';

import { useCallback, useState } from 'react';

// Lee del navegador los identificadores de avisos ya leídos.
function leer(clave: string): string[] {
    try {
        const crudo = window.localStorage.getItem(clave);
        const lista: unknown = crudo ? JSON.parse(crudo) : [];
        return Array.isArray(lista)
            ? lista.filter((x): x is string => typeof x === 'string')
            : [];
    } catch {
        return [];
    }
}

/**
 * Recuerda qué avisos de la campana ya se leyeron (por usuario y por rol).
 * `clave` debe ser distinta para cada usuario, ej. `safetest-notif-docente:7`.
 */
export function useAvisosLeidos(clave: string | null) {
    const [leidas, setLeidas] = useState<string[]>(() =>
        clave === null ? [] : leer(clave),
    );

    const guardar = useCallback(
        (ids: string[]) => {
            setLeidas(ids);
            if (clave === null) return;
            try {
                window.localStorage.setItem(clave, JSON.stringify(ids));
            } catch {
                // Sin almacenamiento: queda leído solo hasta recargar la página.
            }
        },
        [clave],
    );

    const marcarLeida = useCallback(
        (id: string) => {
            if (!leidas.includes(id)) guardar([...leidas, id]);
        },
        [leidas, guardar],
    );

    const marcarTodas = useCallback(
        (ids: string[]) => guardar([...new Set([...leidas, ...ids])]),
        [leidas, guardar],
    );

    return { leidas, marcarLeida, marcarTodas };
}
