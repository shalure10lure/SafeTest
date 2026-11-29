'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
    mensajeErrorResultado,
    resultadosEstudianteService,
} from './resultados.service';
import type { ResultadoListadoEstudiante } from './resultados.types';

/** Carga la lista de resultados del estudiante (publicados y en corrección). */
export function useResultadosEstudiante() {
    // Lista que devuelve el backend (ya viene sin notas ocultas).
    const [resultados, setResultados] = useState<ResultadoListadoEstudiante[]>(
        [],
    );
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    // Evita actualizar el estado si la pantalla ya se cerró.
    const montado = useRef(false);

    const recargar = useCallback(async () => {
        setCargando(true);
        setError('');

        try {
            const datos = await resultadosEstudianteService.listar();
            if (montado.current) setResultados(datos);
        } catch (fallo) {
            if (montado.current) setError(mensajeErrorResultado(fallo));
        } finally {
            if (montado.current) setCargando(false);
        }
    }, []);

    useEffect(() => {
        montado.current = true;
        void recargar();

        return () => {
            montado.current = false;
        };
    }, [recargar]);

    return { resultados, cargando, error, recargar };
}
