'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { BTN_EDITAR } from '@/components/ui/tabla-estilos';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/constants/routes';

import { ETIQUETAS_DIFICULTAD, etiquetaTipo } from '../etiquetas';
import { iageneracionService } from '../services/iageneracion.service';
import type { ResumenGeneracionIa } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Historial de generaciones con IA.
// A diferencia de «Mis generaciones» (solo lo pendiente, máximo 20), aquí está
// TODO lo que se generó: cuántas preguntas salieron, cuántas se guardaron en el
// banco, cuántas se descartaron y cuáles siguen por revisar.
// ─────────────────────────────────────────────────────────────────────────────

const POR_PAGINA = 10;

type FiltroEstado = 'todos' | 'completada' | 'en_proceso' | 'error';

const ESTADOS: Record<ResumenGeneracionIa['estado'], { texto: string; clase: string }> = {
    pendiente: { texto: 'En cola', clase: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' },
    procesando: { texto: 'Generando', clase: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200' },
    completada: { texto: 'Lista', clase: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200' },
    error: { texto: 'Con error', clase: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-200' },
};

const FILTROS: { valor: FiltroEstado; texto: string }[] = [
    { valor: 'todos', texto: 'Todas' },
    { valor: 'completada', texto: 'Listas' },
    { valor: 'en_proceso', texto: 'En proceso' },
    { valor: 'error', texto: 'Con error' },
];

function formatearFecha(iso: string): string {
    const fecha = new Date(iso);

    return Number.isNaN(fecha.getTime())
        ? ''
        : fecha.toLocaleString('es', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          });
}

function coincideEstado(generacion: ResumenGeneracionIa, filtro: FiltroEstado): boolean {
    if (filtro === 'todos') return true;
    if (filtro === 'en_proceso') return generacion.estado === 'pendiente' || generacion.estado === 'procesando';

    return generacion.estado === filtro;
}

/** Cifra con su rótulo, para los contadores de cada generación. */
function Cifra({ valor, texto, clase }: { valor: number; texto: string; clase?: string }) {
    return (
        <span className="inline-flex items-baseline gap-1 text-xs text-muted-foreground">
            <strong className={cn('text-sm font-semibold text-foreground', clase)}>{valor}</strong>
            {texto}
        </span>
    );
}

export default function HistorialGeneracionesIa() {
    const [filas, setFilas] = useState<ResumenGeneracionIa[] | null>(null);
    const [error, setError] = useState(false);
    const [busqueda, setBusqueda] = useState('');
    const [filtro, setFiltro] = useState<FiltroEstado>('todos');
    const [pagina, setPagina] = useState(1);

    useEffect(() => {
        let activo = true;

        iageneracionService
            .listar()
            .then((datos) => {
                if (activo) setFilas(datos);
            })
            .catch(() => {
                if (activo) setError(true);
            });

        return () => {
            activo = false;
        };
    }, []);

    const filtradas = useMemo(() => {
        const texto = busqueda.trim().toLowerCase();

        return (filas ?? []).filter((generacion) => {
            if (!coincideEstado(generacion, filtro)) return false;
            if (!texto) return true;

            const haystack = [generacion.materia, generacion.tema, etiquetaTipo(generacion.tipo_respuesta)]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();

            return haystack.includes(texto);
        });
    }, [filas, busqueda, filtro]);

    const totales = useMemo(() => {
        const lista = filas ?? [];

        return {
            generaciones: lista.length,
            generadas: lista.reduce((suma, g) => suma + (g.cantidad_generada ?? 0), 0),
            enBanco: lista.reduce((suma, g) => suma + (g.propuestas_insertadas ?? 0), 0),
            porRevisar: lista.reduce((suma, g) => suma + g.propuestas_pendientes, 0),
        };
    }, [filas]);

    const totalPaginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
    const paginaActual = Math.min(pagina, totalPaginas);
    const visibles = filtradas.slice((paginaActual - 1) * POR_PAGINA, paginaActual * POR_PAGINA);

    if (error) {
        return (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                No se pudo cargar el historial. Recarga la página para intentarlo de nuevo.
            </p>
        );
    }

    if (filas === null) {
        return <p role="status" className="text-sm text-muted-foreground">Cargando tu historial…</p>;
    }

    return (
        <div className="space-y-5">
            {/* Resumen general */}
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                    { titulo: 'Generaciones', valor: totales.generaciones },
                    { titulo: 'Preguntas generadas', valor: totales.generadas },
                    { titulo: 'Guardadas en el banco', valor: totales.enBanco },
                    { titulo: 'Por revisar', valor: totales.porRevisar },
                ].map((dato) => (
                    <div key={dato.titulo} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                        <dt className="text-xs font-medium text-muted-foreground">{dato.titulo}</dt>
                        <dd className="mt-1 text-2xl font-bold text-foreground">{dato.valor}</dd>
                    </div>
                ))}
            </dl>

            <section aria-label="Generaciones con IA" className="rounded-xl border border-border bg-card shadow-sm">
                {/* Búsqueda y filtros */}
                <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
                    <input
                        value={busqueda}
                        onChange={(evento) => {
                            setBusqueda(evento.target.value);
                            setPagina(1);
                        }}
                        placeholder="Buscar por materia, tema o tipo…"
                        aria-label="Buscar en el historial"
                        className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground lg:max-w-sm"
                    />
                    <div role="group" aria-label="Filtrar por estado" className="flex gap-2 overflow-x-auto">
                        {FILTROS.map((opcion) => (
                            <button
                                key={opcion.valor}
                                type="button"
                                aria-pressed={filtro === opcion.valor}
                                onClick={() => {
                                    setFiltro(opcion.valor);
                                    setPagina(1);
                                }}
                                className={cn(
                                    'min-h-9 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors',
                                    filtro === opcion.valor
                                        ? 'border-primary bg-primary text-primary-foreground'
                                        : 'border-border bg-card text-foreground hover:bg-muted',
                                )}
                            >
                                {opcion.texto}
                            </button>
                        ))}
                    </div>
                </div>

                {visibles.length === 0 ? (
                    <p className="p-8 text-center text-sm text-muted-foreground">
                        {filas.length === 0
                            ? 'Todavía no has generado preguntas con IA.'
                            : 'No hay generaciones que coincidan con la búsqueda.'}
                    </p>
                ) : (
                    <ul className="divide-y divide-border">
                        {visibles.map((generacion) => {
                            const estado = ESTADOS[generacion.estado];

                            return (
                                <li
                                    key={generacion.generacion_id}
                                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-semibold text-foreground">
                                                {generacion.cantidad_generada ?? generacion.cantidad ?? '?'} ×{' '}
                                                {etiquetaTipo(generacion.tipo_respuesta)}
                                                {generacion.dificultad
                                                    ? ` · ${ETIQUETAS_DIFICULTAD[generacion.dificultad]}`
                                                    : ''}
                                            </p>
                                            <span
                                                className={cn(
                                                    'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                                                    estado.clase,
                                                )}
                                            >
                                                {estado.texto}
                                            </span>
                                        </div>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {[generacion.materia, generacion.tema].filter(Boolean).join(' · ') ||
                                                'Sin materia'}{' '}
                                            · {formatearFecha(generacion.fecha)}
                                        </p>
                                        {generacion.estado === 'completada' ? (
                                            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                                                <Cifra valor={generacion.propuestas_pendientes} texto="por revisar" clase="text-amber-600 dark:text-amber-400" />
                                                <Cifra valor={generacion.propuestas_aceptadas} texto="aceptadas" />
                                                <Cifra valor={generacion.propuestas_insertadas ?? 0} texto="en el banco" clase="text-emerald-600 dark:text-emerald-400" />
                                                <Cifra valor={generacion.propuestas_descartadas ?? 0} texto="descartadas" />
                                            </div>
                                        ) : generacion.estado === 'error' && generacion.error_mensaje ? (
                                            <p className="text-xs text-red-600 dark:text-red-400">{generacion.error_mensaje}</p>
                                        ) : null}
                                    </div>

                                    {generacion.estado === 'completada' && (
                                        <Link
                                            href={ROUTES.docente.preguntaIAGeneracion(generacion.generacion_id)}
                                            className={cn(BTN_EDITAR, 'shrink-0 self-start sm:self-center')}
                                        >
                                            {generacion.propuestas_pendientes > 0 ? 'Revisar' : 'Ver'}
                                        </Link>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}

                {filtradas.length > POR_PAGINA && (
                    <nav
                        aria-label="Paginación del historial"
                        className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm"
                    >
                        <button
                            type="button"
                            onClick={() => setPagina(paginaActual - 1)}
                            disabled={paginaActual === 1}
                            className="min-h-9 rounded-lg border border-border px-3 text-foreground disabled:opacity-50"
                        >
                            Anterior
                        </button>
                        <span className="text-xs text-muted-foreground">
                            Página {paginaActual} de {totalPaginas} · {filtradas.length} generaciones
                        </span>
                        <button
                            type="button"
                            onClick={() => setPagina(paginaActual + 1)}
                            disabled={paginaActual === totalPaginas}
                            className="min-h-9 rounded-lg border border-border px-3 text-foreground disabled:opacity-50"
                        >
                            Siguiente
                        </button>
                    </nav>
                )}
            </section>
        </div>
    );
}
