'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { evaluacionesService } from '@/features/evaluaciones/services/evaluaciones.service';
import { estudianteInvitacionesService } from '@/features/invitacion/services/estudiante-invitaciones.service';
import { resultadosEstudianteService } from '@/features/resultados-estudiante/resultados.service';

import {
    construirNotificaciones,
    type NotificacionEstudiante,
} from './notificaciones';

// Cada cuánto se vuelven a consultar los avisos (2 minutos).
const INTERVALO_MS = 120_000;

// Clave donde se recuerdan los avisos ya leídos (por estudiante).
const claveLeidas = (usuarioId: number) => `safetest-notif-leidas:${usuarioId}`;

// Lee del navegador los identificadores ya leídos.
function leerLeidas(usuarioId: number): string[] {
    try {
        const crudo = window.localStorage.getItem(claveLeidas(usuarioId));
        const lista: unknown = crudo ? JSON.parse(crudo) : [];
        return Array.isArray(lista)
            ? lista.filter((x): x is string => typeof x === 'string')
            : [];
    } catch {
        return [];
    }
}

/** Avisos del estudiante: se arman con sus evaluaciones, resultados e invitaciones. */
export function useNotificacionesEstudiante(usuarioId: number | undefined) {
    const [avisos, setAvisos] = useState<NotificacionEstudiante[]>([]);
    const [cargando, setCargando] = useState(true);
    // Identificadores ya leídos.
    const [leidas, setLeidas] = useState<string[]>(() =>
        usuarioId === undefined ? [] : leerLeidas(usuarioId),
    );
    const montado = useRef(false);

    const recargar = useCallback(async () => {
        // Cada fuente falla por separado: si una cae, las demás siguen funcionando.
        const [evaluaciones, rendiciones, resultados, invitaciones] =
            await Promise.allSettled([
                Promise.resolve().then(() => evaluacionesService.getAsignadasEstudiante()),
                Promise.resolve().then(() => evaluacionesService.getRendicionesEstudiante()),
                Promise.resolve().then(() => resultadosEstudianteService.listar()),
                Promise.resolve().then(() => estudianteInvitacionesService.listar()),
            ]);

        if (!montado.current) return;

        setAvisos(
            construirNotificaciones({
                evaluaciones: evaluaciones.status === 'fulfilled' ? evaluaciones.value : [],
                rendiciones: rendiciones.status === 'fulfilled' ? rendiciones.value : [],
                resultados: resultados.status === 'fulfilled' ? resultados.value : [],
                invitaciones: invitaciones.status === 'fulfilled' ? invitaciones.value : [],
            }),
        );
        setCargando(false);
    }, []);

    // Carga inicial y actualización periódica.
    useEffect(() => {
        montado.current = true;
        void recargar();
        const temporizador = setInterval(() => void recargar(), INTERVALO_MS);

        return () => {
            montado.current = false;
            clearInterval(temporizador);
        };
    }, [recargar]);

    // Guarda en el navegador lo que ya se leyó.
    const guardarLeidas = useCallback(
        (ids: string[]) => {
            setLeidas(ids);
            if (usuarioId === undefined) return;
            try {
                window.localStorage.setItem(claveLeidas(usuarioId), JSON.stringify(ids));
            } catch {
                // Sin almacenamiento: queda leído solo hasta recargar la página.
            }
        },
        [usuarioId],
    );

    const marcarLeida = useCallback(
        (id: string) => {
            if (!leidas.includes(id)) guardarLeidas([...leidas, id]);
        },
        [leidas, guardarLeidas],
    );

    const marcarTodas = useCallback(() => {
        guardarLeidas([...new Set([...leidas, ...avisos.map((aviso) => aviso.id)])]);
    }, [avisos, leidas, guardarLeidas]);

    const noLeidas = useMemo(
        () => avisos.filter((aviso) => !leidas.includes(aviso.id)).length,
        [avisos, leidas],
    );

    return { avisos, leidas, noLeidas, cargando, recargar, marcarLeida, marcarTodas };
}
