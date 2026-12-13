
'use client';

import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '@/features/auth/hooks/useAuth';

function obtenerExpiracion(token: string): number | null {
  try {
    const contenido = token.split('.')[1];

    const payload = JSON.parse(
      atob(
        contenido
          .replace(/-/g, '+')
          .replace(/_/g, '/'),
      ),
    );

    return typeof payload.exp === 'number'
      ? payload.exp * 1000
      : null;
  } catch {
    return null;
  }
}

export function useMonitoreoEnVivo(
  examenId: number,
  recargar: (silenciosa?: boolean) => Promise<void>,
) {
  const { accessToken, refreshSession } = useAuth();
  const [conectado, setConectado] = useState(false);

  const refreshRef = useRef(refreshSession);

  useEffect(() => {
    refreshRef.current = refreshSession;
  }, [refreshSession]);

  useEffect(() => {
    if (
      !accessToken ||
      !Number.isSafeInteger(examenId) ||
      examenId <= 0
    ) {
      return;
    }

    const url = (
      process.env.NEXT_PUBLIC_API_URL ??
      'http://localhost:3001'
    ).replace(/\/+$/, '');

    const socket = io(`${url}/monitoreo`, {
      autoConnect: false,
      withCredentials: true,
      auth: {
        token: accessToken,
        examenId,
      },
    });

    let cerrado = false;
    let consultando = false;
    let pendiente = false;

    let temporizador:
      ReturnType<typeof setTimeout> | null = null;

    // Agrupar varias notificaciones cercanas.
    function solicitarActualizacion() {
      if (cerrado) return;

      pendiente = true;

      if (consultando || temporizador !== null) {
        return;
      }

      temporizador = setTimeout(async () => {
        temporizador = null;

        if (cerrado) return;

        pendiente = false;
        consultando = true;

        try {
          await recargar(true);
        } finally {
          consultando = false;

          if (pendiente && !cerrado) {
            solicitarActualizacion();
          }
        }
      }, 1000);
    }

    // El backend confirma que ingresamos a la sala.
    socket.on('monitoreo:listo', () => {
      setConectado(true);
      solicitarActualizacion();
    });

    // Algún estudiante cambió su estado.
    socket.on('monitoreo:actualizado', () => {
      solicitarActualizacion();
    });

    socket.on('disconnect', () => {
      setConectado(false);
    });

    socket.on('connect_error', () => {
      setConectado(false);
    });

    // Obtener la información inicial incluso si
    // todavía no se estableció el WebSocket.
    solicitarActualizacion();

    // Respaldo ante eventos perdidos o desconexiones.
    const respaldo = setInterval(
      solicitarActualizacion,
      30_000,
    );

    // Renovar el JWT antes de que expire.
    const expiracion = obtenerExpiracion(accessToken);

    const renovacion =
      expiracion !== null
        ? setTimeout(() => {
            void refreshRef.current(true)
              .catch(() => undefined);
          }, Math.max(0, expiracion - Date.now() - 60_000))
        : null;

    socket.connect();

    // Limpiar conexiones y temporizadores.
    return () => {
      cerrado = true;

      if (temporizador !== null) {
        clearTimeout(temporizador);
      }

      if (renovacion !== null) {
        clearTimeout(renovacion);
      }

      clearInterval(respaldo);

      socket.removeAllListeners();
      socket.disconnect();
      setConectado(false);
    };
  }, [examenId, accessToken, recargar]);

  return { conectado };
}
