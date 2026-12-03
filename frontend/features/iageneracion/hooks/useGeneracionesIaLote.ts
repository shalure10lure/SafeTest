'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { mensajeErrorGeneracionIa } from '../errores';
import { iageneracionService } from '../services/iageneracion.service';
import type { CrearGeneracionIaDto, EstadoGeneracionIa } from '../types';

const INTERVALO_MS = 2_500;
const MAX_CONSULTAS = 120;

export type EstadoItemLote = 'enviando' | EstadoGeneracionIa | 'fallo_envio';

export interface ItemLote {
    clave: string;
    dto: CrearGeneracionIaDto;
    estado: EstadoItemLote;
    generacionId: number | null;
    error: string;
    /** Preguntas propuestas cuando la generación termina. */
    propuestas: number | null;
}

const ACTIVOS: EstadoItemLote[] = ['enviando', 'pendiente', 'procesando'];

/**
 * Crea una generación por cada bloque (tipo + cantidad + dificultad) y sigue
 * el avance de todas a la vez. Cada una se revisa por separado al terminar.
 */
export function useGeneracionesIaLote() {
    const [items, setItems] = useState<ItemLote[]>([]);
    const [enviando, setEnviando] = useState(false);
    const montado = useRef(true);
    const consultas = useRef(0);

    useEffect(() => {
        montado.current = true;
        return () => {
            montado.current = false;
        };
    }, []);

    const crearLote = useCallback(async (dtos: CrearGeneracionIaDto[]) => {
        setEnviando(true);
        consultas.current = 0;
        const iniciales: ItemLote[] = dtos.map((dto, i) => ({
            clave: `${Date.now()}-${i}`,
            dto,
            estado: 'enviando',
            generacionId: null,
            error: '',
            propuestas: null,
        }));
        setItems(iniciales);

        for (const item of iniciales) {
            try {
                const respuesta = await iageneracionService.crear(item.dto);
                if (!montado.current) return;
                setItems((prev) =>
                    prev.map((x) =>
                        x.clave === item.clave
                            ? { ...x, estado: 'pendiente', generacionId: respuesta.generacion_id }
                            : x,
                    ),
                );
            } catch (error) {
                if (!montado.current) return;
                setItems((prev) =>
                    prev.map((x) =>
                        x.clave === item.clave
                            ? {
                                  ...x,
                                  estado: 'fallo_envio',
                                  error: mensajeErrorGeneracionIa(
                                      error,
                                      'No se pudo enviar esta solicitud.',
                                  ),
                              }
                            : x,
                    ),
                );
            }
        }
        if (montado.current) setEnviando(false);
    }, []);

    const hayActivos = items.some((i) => ACTIVOS.includes(i.estado));

    // Seguimiento conjunto con un solo temporizador
    useEffect(() => {
        if (!hayActivos) return;
        let cancelado = false;

        const temporizador = setTimeout(async function consultar() {
            consultas.current += 1;
            const pendientes = items.filter(
                (i) => i.generacionId !== null && (i.estado === 'pendiente' || i.estado === 'procesando'),
            );
            const resultados = await Promise.allSettled(
                pendientes.map((i) => iageneracionService.obtener(i.generacionId as number)),
            );
            if (cancelado || !montado.current) return;

            setItems((prev) =>
                prev.map((x) => {
                    const indice = pendientes.findIndex((p) => p.clave === x.clave);
                    if (indice < 0) return x;
                    const r = resultados[indice];
                    if (r.status !== 'fulfilled') return x;
                    const datos = r.value;
                    return {
                        ...x,
                        estado: datos.estado,
                        error: datos.estado === 'error' ? 'La generación terminó con error.' : '',
                        propuestas: Array.isArray((datos as { propuestas?: unknown[] }).propuestas)
                            ? ((datos as { propuestas?: unknown[] }).propuestas as unknown[]).length
                            : x.propuestas,
                    };
                }),
            );
        }, INTERVALO_MS);

        return () => {
            cancelado = true;
            clearTimeout(temporizador);
        };
    }, [items, hayActivos]);

    const reiniciar = useCallback(() => setItems([]), []);

    return {
        items,
        enviando,
        siguiendo: hayActivos,
        limiteAlcanzado: consultas.current >= MAX_CONSULTAS,
        crearLote,
        reiniciar,
    };
}
