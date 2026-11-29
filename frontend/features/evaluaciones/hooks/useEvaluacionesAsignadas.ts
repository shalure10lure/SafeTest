'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { resultadosEstudianteService } from '@/features/resultados-estudiante/resultados.service';
import type { ResultadoListadoEstudiante } from '@/features/resultados-estudiante/resultados.types';

import { mensajeDeError } from '../mensaje-error';
import { evaluacionesService } from '../services/evaluaciones.service';
import type {
    EvaluacionAsignada,
    RendicionResumenEstudiante,
} from '../types';

export function useEvaluacionesAsignadas() {
    // Lista principal (siempre necesaria).
    const [evaluaciones, setEvaluaciones] = useState<EvaluacionAsignada[]>([]);
    // Estado de la rendición por evaluación: { [examen_id]: rendición }.
    const [rendiciones, setRendiciones] = useState<
        Record<number, RendicionResumenEstudiante>
    >({});
    // Resultados (publicados o en corrección) por evaluación.
    const [resultados, setResultados] = useState<
        Record<number, ResultadoListadoEstudiante>
    >({});
    const [cargando, setCargando] = useState(true);
    // true mientras llegan los estados extra (entregada, en curso, bloqueada).
    const [cargandoEstados, setCargandoEstados] = useState(false);
    // true si no se pudieron confirmar los estados extra.
    const [datosIncompletos, setDatosIncompletos] = useState(false);
    const [error, setError] = useState('');
    const montado = useRef(false);
    const solicitudEnCurso = useRef<Promise<void> | null>(null);

    // Carga los estados extra SIN bloquear la lista principal: si fallan,
    // el estudiante igual ve sus evaluaciones y recibe un aviso.
    const cargarEstados = useCallback(async () => {
        if (montado.current) setCargandoEstados(true);

        // Promise.resolve().then(...) convierte cualquier fallo en rechazo.
        const [rendicionesRespuesta, resultadosRespuesta] =
            await Promise.allSettled([
                Promise.resolve().then(() =>
                    evaluacionesService.getRendicionesEstudiante(),
                ),
                Promise.resolve().then(() =>
                    resultadosEstudianteService.listar(),
                ),
            ]);

        // Si la pantalla ya se cerró, no se actualiza nada.
        if (!montado.current) return;

        if (rendicionesRespuesta.status === 'fulfilled') {
            setRendiciones(
                Object.fromEntries(
                    rendicionesRespuesta.value.map((fila) => [
                        fila.examen_id,
                        fila,
                    ]),
                ),
            );
        }

        if (resultadosRespuesta.status === 'fulfilled') {
            setResultados(
                Object.fromEntries(
                    resultadosRespuesta.value.map((fila) => [
                        fila.examen_id,
                        fila,
                    ]),
                ),
            );
        }

        setDatosIncompletos(
            rendicionesRespuesta.status === 'rejected' ||
                resultadosRespuesta.status === 'rejected',
        );
        setCargandoEstados(false);
    }, []);

    const recargar = useCallback(() => {
        if (solicitudEnCurso.current) {
            return solicitudEnCurso.current;
        }

        const solicitud = Promise.resolve().then(async () => {
            if (montado.current) {
                setCargando(true);
                setError('');
            }

            try {
                const datos =
                    await evaluacionesService.getAsignadasEstudiante();

                if (montado.current) {
                    setEvaluaciones(datos);
                }

                // La lista ya está lista: los estados extra llegan después.
                void cargarEstados();
            } catch (errorConsulta) {
                if (montado.current) {
                    setError(
                        mensajeDeError(
                            errorConsulta,
                            'No se pudieron cargar las evaluaciones asignadas.',
                        ),
                    );
                }
            } finally {
                solicitudEnCurso.current = null;
                if (montado.current) {
                    setCargando(false);
                }
            }
        });

        solicitudEnCurso.current = solicitud;
        return solicitud;
    }, [cargarEstados]);

    useEffect(() => {
        montado.current = true;
        void recargar();

        return () => {
            montado.current = false;
        };
    }, [recargar]);

    return {
        evaluaciones,
        rendiciones,
        resultados,
        cargando,
        cargandoEstados,
        datosIncompletos,
        estaVacio: !cargando && !error && evaluaciones.length === 0,
        error,
        recargar,
    };
}
