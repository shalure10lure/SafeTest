'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { evaluacionesService } from '@/features/evaluaciones/services/evaluaciones.service';
import { estudianteInvitacionesService } from '@/features/invitacion/services/estudiante-invitaciones.service';
import { resultadosEstudianteService } from '@/features/resultados-estudiante/resultados.service';

import { useAvisosLeidos } from '@/lib/useAvisosLeidos';

import {
    construirNotificaciones,
    type NotificacionEstudiante,
} from './notificaciones';

// Cada cuánto se vuelven a consultar los avisos (2 minutos).
const INTERVALO_MS = 120_000;

/** Avisos del estudiante: se arman con sus evaluaciones, resultados e invitaciones. */
export function useNotificacionesEstudiante(usuarioId: number | undefined) {
    const [avisos, setAvisos] = useState<NotificacionEstudiante[]>([]);
    const [cargando, setCargando] = useState(true);
    // Avisos ya leídos (se recuerdan en el navegador, por estudiante).
    const { leidas, marcarLeida, marcarTodas: marcarVarias } = useAvisosLeidos(
        usuarioId === undefined ? null : `safetest-notif-leidas:${usuarioId}`,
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

    const marcarTodas = useCallback(
        () => marcarVarias(avisos.map((aviso) => aviso.id)),
        [avisos, marcarVarias],
    );

    const noLeidas = useMemo(
        () => avisos.filter((aviso) => !leidas.includes(aviso.id)).length,
        [avisos, leidas],
    );

    return { avisos, leidas, noLeidas, cargando, recargar, marcarLeida, marcarTodas };
}


