'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { describirError } from '@/lib/mensajes';

/**
 * Carga un dato del panel del estudiante y expone cargando / error / reintentar.
 * `clave` fuerza una nueva carga cuando cambia (por ejemplo, el id de la ruta).
 */
export function useCargaPanel<T>(
    cargar: () => Promise<T>,
    contexto: string,
    clave: string | number = '',
) {
    const [datos, setDatos] = useState<T | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    // Estado 404/403 para pantallas que muestran "no encontrado".
    const [estado, setEstado] = useState<number | null>(null);
    const montado = useRef(false);
    // Guardamos la función en una ref: así no hace falta memorizarla afuera.
    const cargarRef = useRef(cargar);

    // Mantiene la ref al día sin escribirla durante el render.
    useEffect(() => {
        cargarRef.current = cargar;
    }, [cargar]);

    const recargar = useCallback(async () => {
        setCargando(true);
        setError('');
        setEstado(null);

        try {
            const resultado = await cargarRef.current();
            if (montado.current) setDatos(resultado);
        } catch (fallo) {
            if (montado.current) {
                const { detalle, estado: codigo } = describirError(fallo, contexto);
                setError(detalle);
                setEstado(codigo ?? null);
            }
        } finally {
            if (montado.current) setCargando(false);
        }
    }, [contexto]);

    useEffect(() => {
        montado.current = true;
        void recargar();

        return () => {
            montado.current = false;
        };
        // `clave` es la dependencia que reinicia la carga.
    }, [recargar, clave]);

    return { datos, cargando, error, estado, recargar };
}
