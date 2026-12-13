'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { History } from 'lucide-react';

import { ROUTES } from '@/constants/routes';
import { BTN_EDITAR } from '@/components/ui/tabla-estilos';

import { ETIQUETAS_DIFICULTAD, etiquetaTipo } from '../etiquetas';
import { iageneracionService } from '../services/iageneracion.service';
import type { ResumenGeneracionIa } from '../types';

const ESTADO: Record<ResumenGeneracionIa['estado'], string> = {
    pendiente: 'En cola',
    procesando: 'Generando',
    completada: 'Lista',
    error: 'Con error',
};

function formatearFecha(iso: string): string {
    const f = new Date(iso);
    return Number.isNaN(f.getTime())
        ? ''
        : f.toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/**
 * Historial de generaciones: permite volver a las propuestas que todavía no
 * aceptaste, aunque hayas cerrado la pantalla de revisión.
 */
export default function GeneracionesRecientesIa({ recargar }: { recargar: number }) {
    const [filas, setFilas] = useState<ResumenGeneracionIa[] | null>(null);
    const [error, setError] = useState(false);
    const [soloPendientes, setSoloPendientes] = useState(true);

    useEffect(() => {
        let activo = true;
        iageneracionService
            .listar()
            .then((datos) => {
                if (activo) {
                    setFilas(datos);
                    setError(false);
                }
            })
            .catch(() => {
                if (activo) setError(true);
            });
        return () => {
            activo = false;
        };
    }, [recargar]);

    const visibles = (filas ?? [])
        .filter((f) => (soloPendientes ? f.propuestas_pendientes > 0 || f.estado === 'pendiente' || f.estado === 'procesando' : true))
        .slice(0, 20);
    const totalPendientes = (filas ?? []).reduce((suma, f) => suma + f.propuestas_pendientes, 0);

    return (
        <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6" aria-labelledby="gen-recientes">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 id="gen-recientes" className="flex items-center gap-2 text-base font-semibold text-foreground">
                        <History className="size-4" aria-hidden="true" />
                        Mis generaciones con IA
                        {totalPendientes > 0 && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                                {totalPendientes} por revisar
                            </span>
                        )}
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        Aquí siguen tus propuestas hasta que las aceptes o las descartes.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-4">
                <Link href={ROUTES.docente.preguntaIAHistorial} className="text-sm font-medium text-primary hover:underline">
                    Ver historial completo
                </Link>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                    <input
                        type="checkbox"
                        checked={soloPendientes}
                        onChange={(e) => setSoloPendientes(e.target.checked)}
                        className="size-4 accent-[var(--primary)]"
                    />
                    Solo por revisar
                </label>
                </div>
            </div>

            {error ? (
                <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
                    No se pudo cargar el historial. Recarga la página para intentarlo de nuevo.
                </p>
            ) : filas === null ? (
                <p className="mt-4 text-sm text-muted-foreground">Cargando…</p>
            ) : visibles.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                    {soloPendientes
                        ? 'No tienes propuestas pendientes de revisar.'
                        : 'Todavía no has generado preguntas.'}
                </p>
            ) : (
                <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
                    {visibles.map((g) => (
                        <li key={g.generacion_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-foreground">
                                    {g.cantidad_generada ?? g.cantidad ?? '?'} × {etiquetaTipo(g.tipo_respuesta)}
                                    {g.dificultad ? ` · ${ETIQUETAS_DIFICULTAD[g.dificultad]}` : ''}
                                </p>
                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                    {[g.materia, g.tema].filter(Boolean).join(' · ')} · {formatearFecha(g.fecha)} ·{' '}
                                    {ESTADO[g.estado]}
                                    {g.estado === 'completada' &&
                                        ` · ${g.propuestas_pendientes} pendientes, ${g.propuestas_aceptadas} aceptadas`}
                                </p>
                            </div>
                            {g.estado === 'completada' && (
                                <Link href={ROUTES.docente.preguntaIAGeneracion(g.generacion_id)} className={BTN_EDITAR}>
                                    {g.propuestas_pendientes > 0 ? 'Revisar' : 'Ver'}
                                </Link>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}



